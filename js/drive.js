// Eingaben in m/s und Sekunden. Die Kennlinie gilt nur für das eigene Fahrzeug.
export function drivetrain(c,dt,wet,limit){
  const v=Math.abs(c.f||0),heavy=c.type==='bus'||c.type==='bulli';
  const ratios=heavy?[470,293,190,130,93,70]:[605,390,275,204,163,137];
  let gear=c.gear||1;
  c.shift=Math.max(0,(c.shift||0)-dt);
  const target=(heavy?3250:5100)*(.67+.33*c.thr);
  if(!c.shift){
    if(gear<6 && v*ratios[gear-1]>target){gear++;c.shift=.24;}
    else if(gear>1 && v*ratios[gear-1]<target*.44){gear--;c.shift=.16;}
  }
  c.gear=gear;
  c.reverse=(c.f||0)<-.2;
  const idle=heavy?660:820;
  const torque=c.shift>.08?.23:1;
  c.throttle=(c.throttle||0)+(c.thr-(c.throttle||0))*(1-Math.exp(-dt*7));
  const rpm=Math.min(heavy?4200:7100,Math.max(idle+c.throttle*460,v*ratios[gear-1]));
  c.rpm=(c.rpm||idle)+(rpm-(c.rpm||idle))*(1-Math.exp(-dt*12));
  const set=limit && !c.reverse ? limit/3.6 : Infinity;
  const demand=Math.max(0,Math.min(1,(set-v)*1.25+.12));
  c.pedal=(c.pedal||0)+(c.brk-(c.pedal||0))*(1-Math.exp(-dt*18));
  c.load=c.throttle*torque*demand*(1-c.pedal);
  c.grip=(1-.27*wet)*(c.off?.63:1);
  c.driveForce=c.load*c.S.acc*(.76-.045*(gear-1));
  c.braking=Math.max(c.pedal*9.15*c.grip,Math.min(3,Math.max(0,v-set)*1.5));
}

export function driverCamera(cam,c,dt,look){
  if(look.idle>.8)look.yaw+=Math.atan2(Math.sin(c.yaw-look.yaw),Math.cos(c.yaw-look.yaw))*Math.min(1,dt*6);
  const a=look.yaw,dx=Math.sin(c.yaw),dz=Math.cos(c.yaw);
  const height=c.type==='bus'?2.16:c.type==='bulli'?1.86:c.type==='sport'?1.12:1.32;
  const nose=c.type==='bus'?4.1:c.type==='bulli'?1.18:.25;
  cam.position.set(c.x+dx*nose+dz*.34,height+c.pit*.35,c.z+dz*nose-dx*.34);
  // Blick zum Horizont teilweise stabilisieren. Ein starr parallel zur
  // Straße ausgerichtetes Auge lässt Bergabfahrten wie Ebenen aussehen.
  c.eyeGrade=(c.eyeGrade??c.grade??0)+((c.grade||0)-(c.eyeGrade??c.grade??0))*(1-Math.exp(-dt*5));
  const down=.06-c.eyeGrade*Math.cos(a-c.yaw)*.36+Math.max(-.38,Math.min(.4,look.pitch-.24))*.44;
  cam.lookAt(cam.position.x+Math.sin(a),cam.position.y-down,cam.position.z+Math.cos(a));
  cam.rotateX(-c.pit*.47);
  cam.rotateZ(-c.roll*.32+(c.bank||0)*.62);
  const fov=cam.aspect<1?87:69;
  if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix();}
}

// Entfernungen auf der Route aufsummieren. Kurven ohne Abzweig ignorieren.
export function navigate(W, path, car) {
  if (!path?.length) return null;
  let prev = W.nodes[path[0]], dist = Math.hypot(car.x-prev.x, car.z-prev.z);
  let dx = Math.sin(car.yaw), dz = Math.cos(car.yaw), name;
  for (let j=1; j<path.length; j++) {
    const next = W.nodes[path[j]], edges = W.adj[path[j-1]];
    const edge = edges.find(e => e.to === path[j]);
    if (!edge) return null;
    const x = (next.x-prev.x)/edge.len, z = (next.z-prev.z)/edge.len;
    const angle = Math.atan2(dx*z-dz*x, dx*x+dz*z);
    const bend = Math.abs(angle);
    const choice = edges.some(e => e.to !== path[j] && e.to !== path[j-2]);
    // Der nächste Netzknoten liegt oft schon hinter dem Auto.
    const along = (car.x-prev.x)*x+(car.z-prev.z)*z;
    if (j===1 && along>0 && bend<1.6) dist = -along;
    if (dist >= 0 && bend>.55 && (choice || name!==edge.name || bend>1.8)) {
      const turn = bend>2.65 ? '↶' : angle>0 ? '↱' : '↰';
      return {turn, dist, street:edge.name || (bend>2.65 ? 'Wenden' : angle>0 ? 'Rechts' : 'Links')};
    }
    dist += edge.len;
    dx=x; dz=z; name=edge.name; prev=next;

  }
  return {turn:'⚑', dist:Math.max(0,dist), street:'Ziel'};
}
