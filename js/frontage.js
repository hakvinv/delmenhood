import {hedges,shadeMaterial} from './foliage.js';
import * as THREE from 'three';

// Kleine Bauteile nur um die Kamera instanzieren. Die Fensterraster stimmen
// mit den UV-Koordinaten des Fassadenatlas überein. Details sind Näherungen.
export function frontage(W,scene,mobile){
  const temp=new THREE.Object3D(),color=new THREE.Color();
  const stone=0xbeb9ac, iron=0x50565a;
  function batch(geometry,n,material=new THREE.MeshLambertMaterial()){
    const m=new THREE.InstancedMesh(geometry,material,n);
    m.count=0;m.frustumCulled=false;m.castShadow=!mobile;m.receiveShadow=true;
    m.userData.grounded=true;scene.add(m);
    return m;
  }
  const boxes=batch(new THREE.BoxGeometry(),mobile?2300:6500);
  const leaves=hedges(mobile);
  const bushes=batch(leaves.geo,mobile?480:1250,leaves.mat);
  const shade=batch(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),mobile?380:900,shadeMaterial());
  shade.castShadow=false;shade.receiveShadow=false;
  const groups=[boxes,bushes,shade];
  const cells=new Map();
  function record(a,d,nx,nz,l,lo,style,entry,kind,shop){
    if(l<2.8 || lo<2.1 || kind===3 || l>85)return;
    const x=(a[0]+d[0])/2,z=(a[1]+d[1])/2;
    const road=W.road(x+nx*3,z+nz*3);
    if(!road || road.d>19)return;
    const edge=W.road(x,z);
    if(edge && road.d>=edge.d-.45)return;
    const key=Math.floor(x/80)+','+Math.floor(z/80);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push({x,z,ux:(d[0]-a[0])/l,uz:(d[1]-a[1])/l,nx,nz,l,lo,
      style,entry,shop,kind,pitch:d[2]-a[2],gap:edge?.d||0,street:road.s.n,road:road.s.c});
  }
  function draw(face){
    const {x,z,ux,uz,nx,nz,l,lo,style,entry,shop,kind,gap,street,road}=face;
    // Aus der Entfernung bleibt die Silhouette, aus der Nähe die Ausstattung.
    const near=face.dist<(mobile?36:55)**2, mid=face.dist<(mobile?58:92)**2;
    const yaw=-Math.atan2(uz,ux);
    const seed=Math.abs(Math.floor(x*403+z*167));
    const cols=Math.max(1,Math.round(l/3)), rows=Math.max(1,Math.round(lo/3));
    const bay=l/cols, floor=lo/rows, door=(Math.floor(cols/2)+.5)*bay-l/2;
    const trim=seed%4?stone:iron;
    function put(u,v,h,w,H,D,c,m=boxes){
      if(m.count>=m.instanceMatrix.count)return;
      const X=x+ux*u+nx*v,Z=z+uz*u+nz*v;
      temp.position.set(X,W.height(X,Z)+h,Z);
      temp.rotation.set(0,m===bushes?u*4:yaw,0);
      temp.scale.set(w,H,D);temp.updateMatrix();
      m.setMatrixAt(m.count,temp.matrix);m.setColorAt(m.count++,color.set(c));
    }
    put(0,.15,.045,l*1.52,1,3.8,0xffffff,shade);
    const eave=Math.abs(face.pitch||0)<.1;
    if(eave){
      put(0,.085,lo-.11,l+.13,.16,.29,iron);
      put(0,.08,lo-.26,l,.11,.21,trim);
      put(l*.5-.24,.085,lo*.49,.092,lo*.98,.092,iron);
    }
    if(!shop)put(0,.025,.165,l,.33,.10,seed%2?0x756960:0x5d5a55);
    if(shop && rows>1)put(0,.18,floor,l,.16,.46,stone);
    if(mid && style<=2){
      const fractions=[.243,.258,.288];
      for(let j=shop?1:0;j<Math.min(rows,6);j++){
        for(let i=0;i<cols;i++){
          const u=(i+.5)*bay-l/2;
          if(!j && entry && i===Math.floor(cols/2))continue;
          const y=(j+fractions[style])*floor, w=bay*[.448,.49,.645][style];
          put(u,.066,y,w,.085,.19,trim);
          if(near && !mobile && style!==2)put(u,.04,(j+.83)*floor,w+.07,.105,.115,seed%3?trim:0x794134);
          if(near && kind===0 && !shop && rows<=2 && j===0 && (seed+i)%3===0){
            put(u,.195,y+.12,w*.88,.19,.26,seed%2?0x974930:0x393e3d);
            put(u,.19,y+.25,w*.86,.11,.24,0x405829);
            for(const side of [-1,0,1])put(u+side*w*.29,.22,y+.32,.16,.09,.16,
              [0xffe6bc,0xc34045,0xa376ba][(seed+side+3)%3]);
          }
          if(j && entry && rows>=3 && rows<=8 && kind===0 && cols>=3 && i%4===1 && gap>3){
            put(u,.58,j*floor+.03,bay*.94,.18,1.35,stone);
            put(u,1.18,j*floor+.54,bay*.94,.89,.075,seed%2?0x797875:0xbcb7aa);
            put(u,1.18,j*floor+1.02,bay*.96,.05,.09,iron);
            for(const sign of [-1,1])put(u+sign*.46*bay,.6,j*floor+.54,.07,.9,1.19,iron);
          }
        }
      }
    }
    if(!entry || shop || kind!==0 || gap<1.6)return;
    const canopy=Math.min(2.42,floor*.9);
    put(door,.5,canopy,1.88,.115,1.12,iron);
    put(door,.38,.095,1.66,.19,.81,stone);
    put(door+.8,.13,1.2,.23,.29,.15,iron);
    if(near){
      put(door+.8,.22,1.26,.17,.032,.035,0x181b1c);
      put(door-.68,.18,2.01,.18,.23,.18,0xf6e3bc);
      put(door-.68,.18,2.15,.24,.055,.23,iron);
    }
    if(road>3 || gap<4.2 || gap>17 || l>30)return;
    const setback=road<2?4.8:3.1;
    const depth=gap-setback;
    if(depth<1.6)return;
    put(door,depth/2,.025,1.3,.05,depth,0xa69d91);
    const fence=street==='Oldenburger Straße'||seed%4===0;
    for(const dir of [-1,1]){
      const len=l/2-dir*door-1.1;
      if(len<.7)continue;
      const u=door+dir*(1.02+len/2);
      const safe=W.road(x+ux*u+nx*depth,z+uz*u+nz*depth);
      if(!safe||safe.d<setback-.3||W.inWater(x+ux*u+nx*depth,z+uz*u+nz*depth))continue;
      put(u,depth,.065,len*1.32,1,1.9,0xffffff,shade);
      if(fence){
        const c=street==='Oldenburger Straße'?0xc2c5bd:0x87513d;
        put(u,depth,.36,len,.72,.18,c);put(u,depth,.745,len,.065,.24,stone);
        put(u,depth,1.02,len,.068,.07,iron);
        if(mid)for(let v=-len/2;v<len/2+.1;v+=2)put(u+v,depth,.58,.22,1.16,.22,c);
      }else{
        put(u,depth,.32,len,.64,.36,0x354623);
        if(mid)for(let j=0;j<len;j+=near?.55:.98){
          const k=Math.sin(j*1.1+seed);
          put(u+j-len/2+.25,depth,.57,1.13,1.12+k*.17,1.08,k>0?0x799447:0x63833a,bushes);
        }
      }
      put(door+dir*1.23,1,.54,1.34,1.14,1.2,0x749239,bushes);
    }
  }
  let lastX=Infinity,lastZ=Infinity;
  function update(x,z){
    if(Math.hypot(lastX-x,lastZ-z)<12)return;
    lastX=x;lastZ=z;
    const range=mobile?84:132, faces=[];
    for(let i=Math.floor((x-range)/80);i<=Math.floor((x+range)/80);i++)
      for(let j=Math.floor((z-range)/80);j<=Math.floor((z+range)/80);j++){
        const cell=cells.get(i+','+j);if(!cell)continue;
        for(const f of cell){
          f.dist=(f.x-x)**2+(f.z-z)**2;
          if(f.dist<range*range)faces.push(f);
        }
      }
    for(const m of groups)m.count=0;
    for(const f of faces.sort((a,b)=>a.dist-b.dist))draw(f);
    for(const m of groups){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
    }
  }
  return {record,update};
}
