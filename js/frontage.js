import {lots} from './grundstuecke.js';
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
  const cells=new Map(),yards=lots(W,batch,groups,mobile);
  function record(a,d,nx,nz,l,lo,style,entry,kind,shop,base,luecken){
    if(l<2.8 || lo<2.1 || kind===3 || l>85)return;
    const x=(a[0]+d[0])/2,z=(a[1]+d[1])/2;
    // Das Raster der Straßen reicht nur knapp über den Rand. Weiter
    // zurückliegende Häuser brauchen eine Suche entlang der Fassadennormale.
    let road=null,gap=Infinity;
    for(const delta of [3,11,19]){
      const r=W.road(x+nx*delta,z+nz*delta);
      if(!r)continue;
      const q=r.s,dx=q.x2-q.x1,dz=q.z2-q.z1;
      const t=Math.max(0,Math.min(1,((x-q.x1)*dx+(z-q.z1)*dz)/(dx*dx+dz*dz||1)));
      const a=q.x1+dx*t-x,b=q.z1+dz*t-z,dist=Math.hypot(a,b);
      if(a*nx+b*nz<.72*dist || dist-q.w/2>=gap)continue;
      road=r;gap=dist-q.w/2;
    }
    if(!road || gap>22)return;
    const key=Math.floor(x/80)+','+Math.floor(z/80);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push({x,z,ux:(d[0]-a[0])/l,uz:(d[1]-a[1])/l,nx,nz,l,lo,
      luecken:luecken?.length?luecken:null,style,entry,shop,kind,pitch:d[2]-a[2],gap,base,street:road.s.n,road:road.s.c});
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
    let garden=false;
    function put(u,v,h,w,H,D,c,m=boxes){
      if(m.count>=m.instanceMatrix.count)return;
      const X=x+ux*u+nx*v,Z=z+uz*u+nz*v;
      temp.position.set(X,(garden||m===shade?W.height(X,Z):face.base)+h,Z);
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
    if(!shop && !face.luecken){
      const drop=Math.max(0,face.base-Math.min(W.height(x+ux*l/2,z+uz*l/2),W.height(x-ux*l/2,z-uz*l/2)));
      put(0,.025,.165-drop*.5,l,.33+drop,.10,seed%2?0x756960:0x5d5a55);
    }
    if(shop && rows>1)put(0,.18,floor,l,.16,.46,stone);
    const classic=style<2 && rows>=2 && rows<=5 && kind===0;
    if(near && !mobile && classic && eave){
      // Gesims und zurückgesetzter Schattenstreifen unter der Traufe.
      put(0,.14,lo-.37,l,.10,.26,stone);
      put(0,.11,lo-.45,l,.055,.17,0x776e65);
      if(rows>2 && l>5)put(0,.061,floor+.015,l,.12,.17,stone);
    }
    if(mid && style<=2){
      const fractions=[.243,.258,.288];
      for(let j=shop?1:0;j<Math.min(rows,6);j++){
        for(let i=0;i<cols;i++){
          const u=(i+.5)*bay-l/2;
          if(!j && entry && i===Math.floor(cols/2))continue;
          if(!j && face.luecken?.some(([p,q])=>u/l+.5>p-.5/cols && u/l+.5<q+.5/cols))continue;
          const y=(j+fractions[style])*floor, w=bay*[.448,.49,.645][style];
          put(u,.066,y,w,.085,.19,trim);
          if(near && !mobile && style!==2 && !(classic && l>3))put(u,.04,(j+.83)*floor,w+.07,.105,.115,seed%3?trim:0x794134);
          if(near && !mobile && classic && l>3){
            const top=(j+(style===0?.81:.78))*floor;
            for(const sign of [-1,1])put(u+sign*(w*.5-.018),.038,(y+top)/2,.087,top-y,.115,stone);
            put(u,.066,top+.035,w+.12,.123,.179,stone);
          }
          if(near && kind===0 && !shop && ((rows<=2 && j===0 && (seed+i)%3===0) ||
             (!mobile && j>0 && rows<=4 && !entry && (seed+i*3+j)%5===0))){
            put(u,.195,y+.12,w*.88,.19,.26,seed%2?0x974930:0x393e3d);
            put(u,.19,y+.25,w*.86,.11,.24,0x405829);
            for(const side of [-1,0,1])put(u+side*w*.29,.22,y+.32,.16,.09,.16,
              [0xffe6bc,0xc34045,0xa376ba][(seed+side+3)%3]);
          }
          if(j && entry && rows>=3 && rows<=8 && kind===0 && cols>=3 && i%4===1 && gap>3){
            put(u,.58,j*floor+.03,bay*.94,.18,1.35,stone);
            const panel=seed%2?0x666961:0xbcb7aa;
            put(u,1.18,j*floor+.47,bay*.94,.74,.075,panel);
            if(near && !mobile){
              for(let k=-2;k<=2;k++)put(u+k*bay*.215,1.226,j*floor+.56,.033,.91,.047,iron);
              if((seed+i+j)%3!==0){
                put(u,1.34,j*floor+.856,bay*.57,.21,.26,0x93492d);
                put(u,1.34,j*floor+1.02,bay*.56,.18,.29,0x395527);
                for(const sign of [-1,0,1])put(u+sign*bay*.19,1.41,j*floor+1.12,.21,.12,.16,
                  (seed+j)%2?0xb73735:0xeee0ca);
              }
            }
            put(u,1.18,j*floor+1.02,bay*.96,.05,.09,iron);
            for(const sign of [-1,1])put(u+sign*.46*bay,.6,j*floor+.54,.07,.9,1.19,iron);
          }
        }
      }
    }
    if(shop || kind!==0 || gap<1.6)return;
    if(entry){
      const canopy=Math.min(2.42,floor*.9);
      put(door,.5,canopy,1.88,.115,1.12,iron);
      put(door,.38,.095,1.66,.19,.81,stone);
      put(door+.8,.13,1.2,.23,.29,.15,iron);
      if(near){
        put(door+.8,.22,1.26,.17,.032,.035,0x181b1c);
        put(door-.68,.18,2.01,.18,.23,.18,0xf6e3bc);
        put(door-.68,.18,2.15,.24,.055,.23,iron);
      }
    }
    if(road>3 || gap<3.15 || gap>21 || l>30 || l<2.8)return;
    garden=true;
    const setback=road<2?3.7:road===2?2.45:1.55;
    const depth=gap-setback;
    if(depth<1.6)return;
    if(W.ray(x+nx*.3,z+nz*.3,x+nx*depth,z+nz*depth,1)<1 || W.nass(x+nx*depth,z+nz*depth) || W.belag(x+nx*depth*.6,z+nz*depth*.6))return;
    if(entry){
      const count=Math.ceil(depth/.82);
      for(let j=0;j<count;j++)put(door,depth*(j+.5)/count,-.024,1.34,.12,depth/count+.02,0xa69d91);
    }
    const lane=mid && (entry || l>=7) ? yards.draw(face,seed,door,depth,put,bushes,near) : 0;
    const fence=street==='Oldenburger Straße'||seed%4===0;
    // Seitliche Grundstücksgrenzen laufen den Hang hinab. Nur eine Seite
    // bekommt eine Hecke, die Zufahrt und der Weg zur Tür bleiben frei.
    if(mid && depth>3 && l>4.5){
      const dir=lane ? -lane : (door>0?-1:1);
      const u=(l*.5-.16)*dir;
      const X=x+ux*u,Z=z+uz*u;
      if(W.ray(X+nx*.32,Z+nz*.32,X+nx*depth,Z+nz*depth,1)===1){
        const h=1.15+seed%9*.105;
        for(let v=1.1;v<depth;v+=near?.77:1.1){
          const xx=X+nx*v,zz=Z+nz*v;
          if(W.road(xx,zz)?.d<1.6 || W.nass(xx,zz) || W.belag(xx,zz))break;
          put(u,v,h*.47,1.38,h+.16*Math.cos(v*1.73),1.32,
            Math.sin(seed+v)>0?0x537336:0x48642b,bushes);
        }
      }
    }
    for(const dir of [-1,1]){
      if(lane===dir)continue;
      const len=l/2-dir*door-(entry?1.1:.12);
      if(len<.7)continue;
      const u=door+dir*((entry?1.02:.08)+len/2);
      const safe=W.road(x+ux*u+nx*depth,z+uz*u+nz*depth);
      if(safe?.d<setback-.7||W.inWater(x+ux*u+nx*depth,z+uz*u+nz*depth))continue;
      const end=u+dir*len*.5;
      if(W.road(x+ux*end+nx*depth,z+uz*end+nz*depth)?.d<1.4)continue;
      put(u,depth,.065,len*1.32,1,1.9,0xffffff,shade);
      if(fence){
        const c=street==='Oldenburger Straße'?0xc2c5bd:0x87513d;
        put(u,depth,.36,len,.72,.18,c);put(u,depth,.745,len,.065,.24,stone);
        put(u,depth,1.02,len,.068,.07,iron);
        if(mid)for(let v=-len/2;v<len/2+.1;v+=2)put(u+v,depth,.58,.22,1.16,.22,c);
      }else{
        const hedge=.89+(seed%7)*.14;
        put(u,depth,hedge*.39,len,hedge*.76,.5,0x354623);
        if(mid)for(let j=0;j<len;j+=near?.55:.98){
          const k=Math.sin(j*1.1+seed);
          put(u+j-len/2+.25,depth,hedge*.52,1.21,hedge+k*.18,1.12,k>0?0x799447:0x63833a,bushes);
        }
      }
      if(!near && entry)put(door+dir*1.23,1,.54,1.34,1.14,1.2,0x749239,bushes);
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
    yards.reset();
    for(const m of groups)m.count=0;
    for(const f of faces.sort((a,b)=>a.dist-b.dist))draw(f);
    for(const m of groups){
      m.instanceMatrix.needsUpdate=true;
      if(m.instanceColor)m.instanceColor.needsUpdate=true;
      if(m.count)m.computeBoundingSphere();
    }
  }
  return {record,update};
}
