import * as THREE from 'three';

// Das 4-m-Raster speichert nur die Abweichung vom bisherigen Gelände.
// Geländedaten und unter der Vegetation gemessener Boden bleiben getrennt.
async function binary(name,pack=false){
  const res=await fetch(name);
  if(!res.ok)throw Error('Kartendaten fehlen · '+name);
  if(!pack)return res.arrayBuffer();
  const stream=res.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}

export async function loadTerrain(){
  const [base,delta,plants]=await Promise.all([
    binary('terrain.bin'),binary('relief.dat',true),binary('bewuchs.bin')
  ]);
  const coarse=new Int16Array(base), extra=new Int8Array(delta);
  const width=2461,rows=3625, data=new Int16Array(width*rows);
  if(coarse.length!==1231*1813 || extra.length!==data.length || plants.byteLength%6)
    throw Error('Unvollständige Geländedaten');
  for(let j=0,k=0;j<rows;j++)for(let i=0;i<width;i++,k++){
    const a=(j>>1)*1231+(i>>1), b=a+(i&1), d=(j&1)*1231;
    data[k]=Math.round((coarse[a]+coarse[b]+coarse[a+d]+coarse[b+d])*.25)+2*extra[k];
  }
  function height(x,z){
    const u=Math.min(width-1.001,Math.max(0,(x+3880)/4));
    const v=Math.min(rows-1.001,Math.max(0,(z+7000)/4));
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=i+j*width;
    return ((1-b)*((1-a)*data[k]+a*data[k+1])+b*((1-a)*data[k+width]+a*data[k+width+1]))*.01;
  }
  height.underpasses=cuts=>{for(const [i,cm] of cuts)data[i]-=cm};
  height.plants=new Uint16Array(plants);
  return height;
}

// Ein unsichtbares Bodennetz sperrt die Sicht hinter Kuppen. Vor dem
// Einzeichnen der Straßen liegt es knapp unter dem sichtbaren Boden,
// damit Markierungen und Radwege weiterhin in Malreihenfolge erscheinen.
export function terrainDepth(scene,height,mobile){
  const count=mobile?52:78, n=2*count;
  const geo=new THREE.PlaneGeometry(1,1,n,n),p=geo.attributes.position;
  const mat=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide});
  const mesh=new THREE.Mesh(geo,mat);
  mesh.userData.grounded=true;
  mesh.frustumCulled=false;
  mesh.renderOrder=-11;
  scene.add(mesh);
  const offsets=[];
  for(let i=-count;i<=count;i++){
    const a=Math.abs(i),split=mobile?32:52;
    offsets.push(Math.sign(i)*(a*4+Math.max(a-split,0)**2));
  }
  let lastX,lastZ;
  return (x,z)=>{
    const cx=Math.round(x/16)*16,cz=Math.round(z/16)*16;
    if(lastX===cx&&lastZ===cz)return;
    lastX=cx;lastZ=cz;
    let k=0;
    for(const dz of offsets)for(const dx of offsets){
      const offset=.18+Math.max(0,Math.abs(dx)-160,Math.abs(dz)-160)*.0018;
      p.setXYZ(k++,cx+dx,height(cx+dx,cz+dz)-offset,cz+dz);
    }
    p.needsUpdate=true;
  };
}

// Statische Sammelgeometrie liegt schon in Weltkoordinaten. Für die Textur
// der Fassade bleibt die Höhe relativ zum Sockel verfügbar.
export function liftGeometry(geo,height,bases=null) {
  if(geo.userData.raised)return geo;
  geo.userData.raised=true;
  const p=geo.attributes.position;
  const local=geo.attributes.aK && new Float32Array(p.count);
  let building=0;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(local)local[i]=y;
    if(bases){
      while(i>=bases[building].end)building++;
      const base=bases[building].base;
      p.setY(i,base+y);
    }else p.setY(i,y+height(p.getX(i),p.getZ(i)));
  }
  if(local)geo.setAttribute('aLocalY',new THREE.BufferAttribute(local,1));
  if(!local && geo.attributes.normal && (geo.type==='PlaneGeometry'||geo.attributes.aG))
    geo.computeVertexNormals();
  geo.boundingSphere=null;
  return geo;
}

export function foothold(c,height){
  const u=Math.sin(c.yaw),v=Math.cos(c.yaw),a=c.S.l*.31,b=c.S.w*.43;
  const slope=(x,z,r)=>(height(c.x+x*r,c.z+z*r)-height(c.x-x*r,c.z-z*r))/(2*r);
  c.grade=slope(u,v,a);
  c.bank=slope(v,-u,b);
}

// Missionen, Partikel und Figuren rechnen lokal über Grund. Nur für die
// Projektion auf die Karte bekommen sie ihre absolute Geländehöhe.
const moved=[];
export function renderTerrain(renderer,scene,camera,sky,height,player){
  const h=height(player.x,player.z),y=camera.position.y;
  camera.position.y+=h;
  sky.position.copy(camera.position);
  for(const o of scene.children){
    if(!o.visible || o.userData.grounded || o===sky || o.isHemisphereLight)continue;
    const p=o.position;
    moved.push(p,p.y);
    p.y+=height(p.x,p.z);
  }
  try{renderer.render(scene,camera);}
  finally{
    for(let i=0;i<moved.length;i+=2)moved[i].y=moved[i+1];
    moved.length=0;
    camera.position.y=y;
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
  }
}

// Texturen bleiben nur in Sichtweite im GPU-Speicher. Die vier Eckpunkte
// übernehmen Maßstab und Drehung zwischen Spielkoordinaten und UTM.
export function landTiles(scene,tiles,base,height){
  const loader=new THREE.TextureLoader();
  const list=tiles.map(([file,x0,z0,x1,z1,x2,z2,x3,z3])=>{
    const meshGeo=new THREE.PlaneGeometry(1,1,50,50).rotateX(-Math.PI/2);
    const p=meshGeo.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)+.5,v=p.getZ(i)+.5;
      const x=(1-v)*(x0*(1-u)+x1*u)+v*(x2*(1-u)+x3*u);
      const z=(1-v)*(z0*(1-u)+z1*u)+v*(z2*(1-u)+z3*u);
      p.setXYZ(i,x,height(x,z),z);
    }
    meshGeo.computeVertexNormals();
    const mat=base.clone();
    mat.defaultAttributeValues=base.defaultAttributeValues;
    mat.vertexColors=false;mat.color.setHex(0xc5cbbb);
    mat.onBeforeCompile=base.onBeforeCompile;
    const mesh=new THREE.Mesh(meshGeo,mat);
    mesh.userData.grounded=true;
    mesh.visible=false;mesh.renderOrder=-12.5;mesh.receiveShadow=true;
    scene.add(mesh);
    return {file,x:(x0+x3)*.5,z:(z0+z3)*.5,mesh};
  });
  return (x,z,far)=>{
    for(const entry of list){
      const {mesh,file}=entry, m=mesh.material;
      const dist=Math.hypot(x-entry.x,z-entry.z);
      if(dist<far+720 && !m.map){
        const tex=loader.load('ground/'+file,()=>{if(m.map===tex)mesh.visible=true;});
        tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
        m.map=tex;m.needsUpdate=true;
      }
      if(dist>far+1070 && m.map){
        mesh.visible=false;m.map.dispose();m.map=null;
      }
    }
  };
}
