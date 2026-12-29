import * as THREE from 'three';

// Raster aus tools/terrain.py. Weltkoordinaten in Metern, Höhen in cm.
export async function loadTerrain(){
  const response=await fetch('terrain.bin');
  if(!response.ok) throw Error('Geländedaten fehlen');
  const data=new Int16Array(await response.arrayBuffer()), width=1231, rows=1813;
  if(data.length!==width*rows) throw Error('Unvollständiges Geländeraster');
  return (x,z)=>{
    const u=Math.min(width-1.001,Math.max(0,(x+3880)/8));
    const v=Math.min(rows-1.001,Math.max(0,(z+7000)/8));
    const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=i+j*width;
    return ((1-b)*((1-a)*data[k]+a*data[k+1])+b*((1-a)*data[k+width]+a*data[k+width+1]))*.01;
  };
}

// Statische Sammelgeometrie liegt schon in Weltkoordinaten. Für die Textur
// der Fassade bleibt die Höhe relativ zum Sockel verfügbar.
export function liftGeometry(geo,height) {
  if(geo.userData.raised)return geo;
  geo.userData.raised=true;
  const p=geo.attributes.position;
  const local=geo.attributes.aK && new Float32Array(p.count);
  for(let i=0;i<p.count;i++){
    const y=p.getY(i);
    if(local)local[i]=y;
    p.setY(i,y+height(p.getX(i),p.getZ(i)));
  }
  if(local)geo.setAttribute('aLocalY',new THREE.BufferAttribute(local,1));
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
