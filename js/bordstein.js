import * as THREE from 'three';

// Kurze, geneigte Kanten zwischen Straße und Gehweg. Freie Einmündungen
// anhand des Straßennetzes. Exakte Bordsteinabsenkungen liegen nicht vor.
export function curbs(W,roads,scene,mobile){
  const grid=new Map(),cell=80;
  for(const r of roads){
    if(r.c>2 || r.fast || r.walk==='no' || r.walk==='separate')continue;
    for(let i=1;i<r.q.length;i++){
      const [x,z]=r.q[i-1],[X,Z]=r.q[i],l=Math.hypot(X-x,Z-z);
      if(l<1)continue;
      const dx=(X-x)/l,dz=(Z-z)/l;
      for(let j=0;j<l;j+=20){
        const len=Math.min(l-j,20),a=x+dx*j,b=z+dz*j;
        const key=Math.floor(a/cell)+','+Math.floor(b/cell);
        if(!grid.has(key))grid.set(key,[]);
        grid.get(key).push({x:a,z:b,len,dx,dz,r});
      }
    }
  }
  const geo=new THREE.BoxGeometry(1,1,1);
  const m=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial(),mobile?1000:2400);
  m.count=0;m.receiveShadow=true;m.userData.grounded=true;m.frustumCulled=false;
  scene.add(m);
  const obj=new THREE.Object3D(),col=new THREE.Color(),range=mobile?63:114;
  let lastX=Infinity,lastZ=Infinity;
  return (X,Z)=>{
    if(Math.hypot(X-lastX,Z-lastZ)<12)return;
    lastX=X;lastZ=Z;m.count=0;
    const visible=[];
    for(let a=Math.floor((X-range-24)/cell);a<=Math.floor((X+range+24)/cell);a++)
      for(let b=Math.floor((Z-range-24)/cell);b<=Math.floor((Z+range+24)/cell);b++){
        for(const s of grid.get(a+','+b)||[]){
          s.distance=Math.hypot(X-s.x,Z-s.z);
          if(s.distance<range+10)visible.push(s);
        }
      }
    for(const {x,z,dx,dz,r,len,distance} of visible.sort((a,b)=>a.distance-b.distance)){
      const n=Math.ceil(len/(mobile||distance>55?2:1.04)),step=len/n;
      for(const side of [-1,1]){
        if((r.walk==='left'&&side===1)||(r.walk==='right'&&side===-1))continue;
        const d=(r.w/2+.116)*side;
        for(let i=0;i<n && m.count<m.instanceMatrix.count;i++){
          const u=(i+.5)*step,px=x+dx*u-dz*d,pz=z+dz*u+dx*d;
          const road=W.road(px,pz);
          if(!road || road.d<.033 || road.s.n!==r.n)continue;
          const lo=W.height(px-dx*step/2,pz-dz*step/2);
          const hi=W.height(px+dx*step/2,pz+dz*step/2);
          obj.position.set(px,(hi+lo)/2+.023,pz);
          obj.rotation.set(0,-Math.atan2(dz,dx),Math.atan2(hi-lo,step),'YXZ');
          obj.scale.set(step-.013,.166,.19);obj.updateMatrix();
          m.setMatrixAt(m.count,obj.matrix);
          m.setColorAt(m.count++,col.setHex(0xb5b0a5).multiplyScalar(.96+.055*Math.sin(px*13+pz*7)));
        }
      }
    }
    m.instanceMatrix.needsUpdate=true;
    if(m.instanceColor)m.instanceColor.needsUpdate=true;
    W.curbCount=m.count;
  };
}
