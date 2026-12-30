import * as THREE from 'three';
import {merge} from './models.js';

// Ein gemeinsames Modell je Objekttyp. Vorne ist die positive Z-Achse.
function model(build){
  const parts=[];
  function add(g,x,y,z,color,angle=0){
    if(g.index)g=g.toNonIndexed();
    const rgb=new THREE.Color(color),n=g.attributes.position.count;
    const c=new THREE.BufferAttribute(new Float32Array(3*n),3);
    for(let i=0;i<n;i++)c.setXYZ(i,rgb.r,rgb.g,rgb.b);
    g.setAttribute('color',c);g.rotateZ(angle);g.translate(x,y,z);
    parts.push(g);
  }
  build((x,y,z,w,h,d,c,a)=>add(new THREE.BoxGeometry(w,h,d),x,y,z,c,a),add);
  return merge(parts);
}

function bike(box,add){
  const black=0x262c2e,paint=0x98412a;
  function bar(x,y,u,v,c,w=.04){
    box((x+u)/2,(y+v)/2,0,Math.hypot(u-x,v-y),w,w,c,Math.atan2(v-y,u-x));
  }
  for(const x of [-.54,.54]){
    add(new THREE.TorusGeometry(.322,.029,5,18),x,.35,0,black);
    for(let i=0;i<5;i++){
      const a=i*Math.PI/5,u=.3*Math.cos(a),v=.3*Math.sin(a);
      bar(x-u,.35-v,x+u,.35+v,0x939c9e,.012);
    }
  }
  for(const line of [[-.54,.35,-.19,.79],[-.54,.35,0,.32],[0,.32,-.22,.91],[0,.32,.38,.76],[-.18,.76,.38,.76],[.54,.35,.32,1.02]])
    bar(...line,paint);
  box(-.23,.93,0,.24,.065,.16,black);
  box(.31,1.03,0,.045,.045,.56,black);
  bar(-.08,.32,-.25,.04,black,.023);
}
function carport(box){
  for(const x of [-1.4,1.4]){
    for(const z of [-2.2,0,2.2])box(x,1.1,z,.14,2.66,.14,0x936640);
    box(x,2.36,0,.19,.23,4.96,0x69492e);
  }
  box(0,2.54,0,3.2,.17,5.1,0x41494b);
  for(const z of [-2.29,-1.15,0,1.15,2.29])box(0,2.43,z,3.08,.15,.13,0xc39c6c);
}
function shed(box){
  box(0,.91,0,2.4,2.24,2.1,0x885b38);
  for(let i=-5;i<=5;i++)box(i*.22,.98,1.056,.022,2.05,.035,0x55391f);
  for(const sign of [-1,1]){
    box(sign*.64,2.22,0,1.48,.13,2.45,0x353c3a,-sign*.29);
    for(let i=0;i<5;i++)box(0,2.065+i*.075,0,2.28-i*.45,.09,2.11,0x966742);
  }
  box(0,.9,1.09,.92,1.88,.08,0x4d6355);
  box(.33,.9,1.16,.16,.045,.075,0xccb681);
}
function bin(box){
  box(0,.48,0,.53,.88,.57,0x363f40);
  box(0,.94,0,.59,.08,.64,0x317071);
  box(0,.85,-.32,.56,.05,.09,0x161b1f);
  for(const x of [-.22,.22])box(x,.09,-.24,.088,.18,.18,0x171b1d);
}

export function lots(W,batch,groups,mobile){
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  const meshes={};
  for(const [name,fn] of Object.entries({bike,bin,carport,shed})){
    meshes[name]=batch(model(fn),mobile?16:56,material);
    groups.push(meshes[name]);
  }
  const obj=new THREE.Object3D();
  const stats=W.yards={};
  const bounds=[];
  function reset(){
    bounds.length=0;
    for(const key in meshes)stats[key]=0;
    stats.driveways=0;
  }
  function draw(f,seed,door,depth,put,shrubs,near){
    const {x,z,ux,uz,nx,nz,l}=f;
    const yaw=Math.atan2(nx,nz);
    const X=(u,v)=>x+ux*u+nx*v,Z=(u,v)=>z+uz*u+nz*v;
    const ground=(u,v)=>W.height(X(u,v),Z(u,v));
    function fits(u,v,w,d){
      const a=X(u,v),b=Z(u,v),r=Math.hypot(w,d)*.46;
      if(bounds.some(o=>Math.hypot(o.x-a,o.z-b)<o.r+r))return false;
      for(const i of [-.5,0,.5]){
        const t=u+i*w;
        if(W.ray(X(t,.22),Z(t,.22),X(t,v+d*.5),Z(t,v+d*.5),.8)<1)return false;
        for(const j of [-.5,.5]){
          const q=v+j*d,px=X(t,q),pz=Z(t,q);
          if(W.road(px,pz)?.d<1.6 || W.nass(px,pz) || W.belag(px,pz) || Math.abs(ground(t,q)-ground(u,v))>.26)return false;
          if(W.trees.at(px,pz).some(s=>Math.hypot(s.x-px,s.z-pz)<1.15))return false;
        }
      }
      bounds.push({x:a,z:b,r});
      return true;
    }
    function place(name,u,v){
      const m=meshes[name];
      if(m.count===m.instanceMatrix.count)return;
      obj.position.set(X(u,v),ground(u,v),Z(u,v));
      obj.rotation.y=yaw;obj.updateMatrix();m.setMatrixAt(m.count++,obj.matrix);
      stats[name]++;
    }
    // Der längere Abschnitt neben dem Eingang bleibt als Einfahrt frei.
    const side=door>0?-1:seed%2?1:-1;
    const bay=side*(l*.5-1.79), room=Math.abs(door-bay);
    const drive=room>2.65 && depth>2.3 && seed%5!==0 &&
      fits(bay,depth*.5+.32,3.15,depth-.53);
    if(drive){
      stats.driveways++;
      const count=Math.ceil(depth/.78);
      for(let i=0;i<count;i++)put(bay,depth*(i+.5)/count,-.032,2.96,.122,depth/count+.02,seed%2?0x948f88:0x92867d);
      if(depth>5.7 && seed%3!==0)place('carport',bay,3.08);
    }
    const other=-side*(l*.5-1.45);
    if(depth>4.5 && l>8 && Math.abs(door-other)>2.35 && seed%4===0 && fits(other,depth-1.76,2.58,2.48))
      place('shed',other,depth-1.76);
    if(near){
      const binU=door-side*1.25;
      if(Math.abs(binU)<l*.5-.4 && fits(binU,depth-.54,.65,.68))place('bin',binU,depth-.54);
      const b=door-side*2.15;
      if(seed%3!==0 && Math.abs(b)<l*.5-1 && fits(b,.61,1.92,.58))place('bike',b,.61);
    }
    if(!drive && depth>2.1 && l>6 && fits(bay,depth*.58,1.5,1.35)){
      const h=1.35+seed%9*.14;
      put(bay,depth*.58,h*.50,1.96,h,1.8,0x466436,shrubs);
    }
    return drive?side:0;
  }
  return {draw,reset};
}
