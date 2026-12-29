import * as THREE from 'three';

// Die OSM-Punkte geben den Standort vor. Fahrtrichtung, Mastversatz und
// Schaltphasen sind Spielannahmen, keine Daten der Verkehrssteuerung.
const directions = new Map([
  ['Stedinger Straße','Deichhausen'], ['Nordenhamer Straße','Hasbergen'],
  ['Bremer Straße','Stickgras'], ['Syker Straße','Stickgras'],
  ['Annenheider Straße','Annenheide'], ['Hasporter Damm','Hasport'],
  ['Adelheider Straße','Adelheide'], ['Wildeshauser Straße','Deichhorst'],
  ['Oldenburger Straße','Deichhorst'], ['Schönemoorer Landstraße','Schönemoor'],
  ['Dwoberger Straße','Dwoberg'], ['Friedrich-Ebert-Allee','Düsternort'],
  ['Bismarckstraße','Düsternort'], ['Mühlenstraße','Bahnhof'],
  ['Wittekindstraße','Bahnhof'], ['Cramerstraße','Innenstadt'],
  ['Rudolf-Königer-Straße','Innenstadt'], ['Niedersachsendamm','Adelheide']
]);
export function traffic(W,scene,roads,G,paint){
  const lights=[],stops=[],boards=[],all=[];
  const phase=(l,t)=> (t+l.phase)%34;
  const red=(l,t)=>phase(l,t)>=14;
  for(const [kind,X,Z,crossing] of W.polys.find(r=>r.t==='signals').points){
    const x=X/10,z=Z/10;
    let s,best=Infinity;
    for(const e of W.roads.at(x,z)){
      if(e.c>3||e.fast)continue;
      const dx=e.x2-e.x1,dz=e.z2-e.z1;
      const t=Math.max(0,Math.min(1,((x-e.x1)*dx+(z-e.z1)*dz)/(dx*dx+dz*dz)));
      const d=Math.hypot(x-e.x1-t*dx,z-e.z1-t*dz);
      if(d<best){best=d;s=e;}
    }
    if(!s || best>(kind==='bus_stop'?10:1.2))continue;
    const a=Math.atan2(s.x2-s.x1,s.z2-s.z1),dx=Math.sin(a),dz=Math.cos(a);
    const across=(u,v)=>[x+dx*v-dz*u,z+dz*v+dx*u];
    if(kind==='bus_stop'){
      const side=(s.x1-x)*dz+(z-s.z1)*dx>0?1:-1;
      const [X,Z]=across(side*Math.max(0,s.w/2+1-best),0);
      stops.push({x:X,z:Z,a:a+Math.PI/2});continue;
    }
    if(crossing==='zebra'){
      for(let j=-s.w/2+.5;j<s.w/2;j+=1)G.strip([across(j,-1.7),across(j,1.7)],.48,paint);
    }
    if(kind!=='traffic_signals')continue;
    for(const k of s.one?[s.one]:[-1,1]){
      const [X,Z]=across(k*(s.w/2+.46),-k*1.6);
      if(lights.some(l=>Math.hypot(l.x-X,l.z-Z)<6))continue;
      const side=s.one?-s.w/2+.15:.13;
      G.strip([across(k*side,-k*2.7),across(k*(s.w/2-.15),-k*2.7)],.35,paint);
      lights.push({x:X,z:Z,a:a+(k>0?Math.PI:0),dx:k*dx,dz:k*dz,
        cx:x,cz:z,w:s.w,phase:Math.abs(dx)>.707?17:0});
    }
  }
  for(const r of roads){
    if(!directions.has(r.n)||r.c>1)continue;
    for(let i=1;i<r.q.length;i++){
      const [x,z]=r.q[i-1],[u,v]=r.q[i],l=Math.hypot(u-x,v-z);
      if(l<35)continue;
      for(const k of r.o?[r.o]:[-1,1]){
        const dx=k*(u-x)/l,dz=k*(v-z)/l;
        const X=(x+u)/2-dz*(r.w/2+1.65),Z=(z+v)/2+dx*(r.w/2+1.65);
        if(boards.some(b=>Math.hypot(b.x-X,b.z-Z)<310 && b.dx*dx+b.dz*dz>.2))continue;
        if((W.road(X,Z)?.d??2)<.8)continue;
        const district=directions.get(r.n);
        const point=W.land[district];
        const towardCentre=X*dx+Z*dz<0;
        const to=towardCentre?'Zentrum':point && (point.x-X)*dx+(point.z-Z)*dz>0?district:
          Math.abs(dx)>Math.abs(dz)?dx>0?'Osten':'Westen':dz>0?'Süden':'Norden';
        boards.push({x:X,z:Z,a:Math.atan2(-dx,-dz),dx,dz,n:r.n,to});
      }
    }
  }
  // Ein kleiner, wiederverwendeter Satz Instanzen für die nähere Umgebung.
  const dummy=new THREE.Object3D(),color=new THREE.Color();
  function batch(geo,n,lit=true){
    const mesh=new THREE.InstancedMesh(geo,lit?new THREE.MeshLambertMaterial():new THREE.MeshBasicMaterial(),n);
    mesh.frustumCulled=false;mesh.count=0;scene.add(mesh);all.push(mesh);
    return (p,y,w,h,d,c,off=0)=>{
      if(mesh.count>=n)return;
      dummy.position.set(p.x+off*Math.sin(p.a),y+W.height(p.x,p.z),p.z+off*Math.cos(p.a));
      dummy.rotation.y=p.a;dummy.scale.set(w,h,d);dummy.updateMatrix();
      mesh.setMatrixAt(mesh.count,dummy.matrix);mesh.setColorAt(mesh.count++,color.set(c));
    };
  }
  const box=batch(new THREE.BoxGeometry(),480),dot=batch(new THREE.CircleGeometry(.5,12),420,false);
  const signs=new Map(),plates=[];
  function plate(b){
    const id=b.n+'|'+b.to;
    if(!signs.has(id)){
      const cv=document.createElement('canvas');cv.width=512;cv.height=180;
      const g=cv.getContext('2d');g.fillStyle='#ffcb48';g.fillRect(0,0,512,180);
      g.strokeStyle=g.fillStyle='#1d2228';g.lineWidth=7;g.strokeRect(9,9,494,162);
      g.font='bold 69px sans-serif';g.fillText('↑',24,108);
      g.font='bold 46px sans-serif';g.fillText(b.to,92,81,390);
      g.font='bold 32px sans-serif';g.fillText(b.n,94,132,384);
      const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
      signs.set(id,new THREE.MeshLambertMaterial({map:tex}));
    }
    return signs.get(id);
  }
  const front=new THREE.PlaneGeometry(3.2,1.125);
  let next=-1;
  W.traffic=(x,z,t)=>{
    if(t<next)return;
    next=t+.12;
    const close=p=>(x-p.x)**2+(z-p.z)**2<190**2;
    for(const m of all)m.count=0;
    for(const p of lights)if(close(p)){
      box(p,1.7,.105,3.4,.105,0x68706e);
      box(p,3.46,.53,1.42,.34,0x1a2024);
      const j=phase(p,t),active=j<14?2:j<16?1:0;
      for(let i=0;i<3;i++)dot(p,3.88-.42*i,.345,.345,1,i===active?[0xff2914,0xffbb15,0x32ff85][i]:0x303838,.178);
    }
    for(const p of stops)if(close(p)){
      box(p,1.45,.082,2.9,.082,0x777e7a);
      box(p,1.48,.35,.55,.09,0xefeee4);
      for(const k of [-1,1]){
        const side={...p,a:p.a+(k===1?0:Math.PI)};
        dot(side,2.77,.67,.67,1,0x006439,.07);dot(side,2.77,.57,.57,1,0xffdf2a,.08);
      }
      for(const k of [-1,1])box({...p,x:p.x+k*.115*Math.cos(p.a),z:p.z-k*.115*Math.sin(p.a)},2.77,.065,.33,.19,0x006439);
      box(p,2.77,.25,.06,.19,0x006439);
    }
    let count=0;
    for(const p of boards)if(close(p)){
      box(p,1.6,.12,3.2,.12,0x73797b);box(p,3,3.22,1.14,.11,0x73797b);
      if(!plates[count]){const m=new THREE.Mesh(front,plate(p));scene.add(m);plates.push(m);}
      const m=plates[count++];m.visible=true;m.material=plate(p);m.rotation.y=p.a;
      m.position.set(p.x+.08*Math.sin(p.a),3,p.z+.08*Math.cos(p.a));
    }
    for(let i=count;i<plates.length;i++)plates[i].visible=false;
    for(const m of all){m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  };
  W.stopDistance=(c,t)=>{
    const dx=Math.sin(c.yaw),dz=Math.cos(c.yaw);
    let best=Infinity;
    for(const l of lights){
      const x=l.cx-c.x,z=l.cz-c.z;
      if(Math.abs(x)>46||Math.abs(z)>46||dx*l.dx+dz*l.dz<.86)continue;
      const ahead=dx*x+dz*z,offset=x*dz-z*dx;
      if(ahead>1 && ahead<best && Math.abs(offset)<l.w/2+.25 && red(l,t))best=ahead;
    }
    return best;
  };
  W.roadFeatures={lights,stops,boards};
}
