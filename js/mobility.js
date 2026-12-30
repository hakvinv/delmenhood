// Bremsweg, Zeitlücke und tatsächliche Länge beider Fahrzeuge in Metern.
export function safeSpeed(car, cars, pedestrians, me, speed, wanted, wet) {
  const x=Math.sin(car.yaw), z=Math.cos(car.yaw);
  const decel=3.3-wet*.9, headway=1.28+wet*.52;
  let result=wanted;
  function obstacle(o, length, clearance, velocity){
    if(Math.abs((o.lift||0)-(car.lift||0))>2.3 && o.deck!==car.deck)return;
    const dx=o.x-car.x,dz=o.z-car.z;
    const ahead=dx*x+dz*z;
    if(ahead<=0 || ahead>95 || Math.abs(dz*x-dx*z)>clearance)return;
    const gap=Math.max(0,ahead-(car.S.l+length)*.5-1.85);
    const follow=velocity+(gap-speed*headway)/2.1;
    const stop=Math.sqrt(velocity*velocity+2*decel*gap);
    result=Math.min(result,stop,Math.max(follow,Math.min(velocity,gap/headway)));
  }
  for(const other of cars){
    if(other===car)continue;
    const dot=Math.cos(car.yaw-other.yaw);
    const v=Math.max(0,other.vx*x+other.vz*z);
    if(dot<-.5 && Math.abs((other.z-car.z)*x-(other.x-car.x)*z)>1.55)continue;
    obstacle(other,other.S.l,(car.S.w+other.S.w)*.46,v);
  }
  if(!me.car)obstacle(me,.7,1.35,0);
  for(const p of pedestrians)obstacle(p,.7,1.28,0);
  return Math.max(0,result);
}

// Angebotsverkehr auf der befahrenen Hauptachse aus gerichteten OSM-Kanten.
// Gegenverkehr nur bei passender Fahrtrichtung. Keine Wende auf Einbahnstraßen.
export function corridor(W,me,cars,radius,initial){
  const here=W.road(me.x,me.z,me)?.s;
  if(!here || here.c>1 || !here.n)return;
  const yaw=me.car?.yaw??me.yaw;
  const fx=Math.sin(yaw),fz=Math.cos(yaw);
  const options=[];
  for(const i of W.nearNodes(me.x,me.z,radius+70)){
    const a=W.nodes[i];
    for(const e of W.adj[i]){
      if(e.name!==here.n || e.len<5)continue;
      const b=W.nodes[e.to],dx=(b.x-a.x)/e.len,dz=(b.z-a.z)/e.len;
      const along=e.len*.45;
      const offset=e.o ? (e.w>=6.1?e.w*.24:0):Math.min(2.4,e.w*.25);
      const x=a.x+dx*along-dz*offset,z=a.z+dz*along+dx*offset;
      const distance=Math.hypot(x-me.x,z-me.z);
      const facing=(x-me.x)*fx+(z-me.z)*fz;
      if(distance>radius || distance<(initial?38:165))continue;
      const oncoming=fx*dx+fz*dz<-.55;
      if(initial && facing>0 && !oncoming && distance<95)continue;
      if(cars.some(c=>Math.hypot(c.x-x,c.z-z)<27))continue;
      if(initial && facing<=0)continue;
      const score=distance+(oncoming?0:34)+Math.random()*22;
      options.push({score,x,z,yaw:Math.atan2(dx,dz),fo:{path:[i,e.to],i:0},
        v:Math.min(e.fast?21:10,(e.limit||50)/3.6*.86)});
    }
  }
  return options.sort((a,b)=>a.score-b.score)[0];
}
