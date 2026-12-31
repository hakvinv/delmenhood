import * as THREE from 'three';

// Anschlussstücke im Bodenbelag kürzen, sonst laufen die Fahrstreifen
// der Autobahn unter der Brücke quer über die untere Straße.
export function groundRoads(roads,spans){
  const ends=new Map();
  for(const s of spans)if(s.high && !s.partial){
    const r=roads[s.id];
    const add=(p,d)=>{if(d>10)ends.set(p.join(),Math.min(17,d-1))};
    add(r.q[0],-s.points[0][3]);
    add(r.q.at(-1),s.points.at(-1)[3]-s.length);
  }
  function trim(q,d){
    while(d>0 && q.length>1){
      const [x,z]=q[0],dx=q[1][0]-x,dz=q[1][1]-z,l=Math.hypot(dx,dz);
      if(l>d){q[0]=[x+dx*d/l,z+dz*d/l];break}
      d-=l;q.shift();
    }
  }
  // Brücke mitten in einem langen Straßenstück (A 28): Die Fahrbahn unter dem Bauwerk fällt weg, sonst liegt sie ein zweites Mal auf dem Boden.
  const cuts=new Map();
  for(const s of spans)if(s.high && s.partial){
    const r=roads[s.id],p=s.points,end=p.at(-1),room=d=>r.fast?Math.min(17,Math.max(0,d-1)):0;
    const at=d=>{
      for(let i=1;i<p.length;i++)if(p[i][3]>=d){const t=Math.max(0,(d-p[i-1][3])/((p[i][3]-p[i-1][3])||1));return [p[i-1][0]+(p[i][0]-p[i-1][0])*t,p[i-1][1]+(p[i][1]-p[i-1][1])*t]}
      return [end[0],end[1]];
    };
    if(!cuts.has(r))cuts.set(r,[]);
    cuts.get(r).push([at(-room(-p[0][3])),at(s.length+room(end[3]-s.length))]);
  }
  function along(q,[x,z]){
    let best=Infinity,at=0,run=0;
    for(let i=1;i<q.length;i++){
      const dx=q[i][0]-q[i-1][0],dz=q[i][1]-q[i-1][1],l=Math.hypot(dx,dz)||1,t=Math.max(0,Math.min(1,((x-q[i-1][0])*dx+(z-q[i-1][1])*dz)/(l*l)));
      const d=Math.hypot(q[i-1][0]+dx*t-x,q[i-1][1]+dz*t-z);
      if(d<best){best=d;at=run+l*t}
      run+=l;
    }
    return at;
  }
  function piece(q,from,to){
    const out=[];let run=0;
    for(let i=1;i<q.length;i++){
      const [x,z]=q[i-1],dx=q[i][0]-x,dz=q[i][1]-z,l=Math.hypot(dx,dz),a=Math.max(from,run),b=Math.min(to,run+l);
      if(b>a){if(!out.length)out.push([x+dx*(a-run)/l,z+dz*(a-run)/l]);out.push([x+dx*(b-run)/l,z+dz*(b-run)/l])}
      run+=l;
    }
    return out;
  }
  const split=(r,c)=>{
    const out=[];let from=0;
    for(const [a,b] of [...c.map(([A,B])=>[along(r.q,A),along(r.q,B)].sort((x,y)=>x-y)).sort((x,y)=>x[0]-y[0]),[Infinity,Infinity]]){
      const q=piece(r.q,from,a);from=Math.max(from,b);
      if(q.length>1)out.push({...r,q,p:q.flat().map(n=>Math.round(n*10))});
    }
    return out;
  };
  const painted=[];
  for(const r of roads){
    if(r.bridge)continue;
    const a=ends.get(r.q[0].join()),b=ends.get(r.q.at(-1).join());
    const c=cuts.get(r);
    if(!r.fast || !(a||b)){c?painted.push(...split(r,c)):painted.push(r);continue}
    const q=r.q.slice();
    trim(q,a);trim(q.reverse(),b);q.reverse();
    if(q.length>1){const o={...r,q,p:q.flat().map(n=>Math.round(n*10))};c?painted.push(...split(o,c)):painted.push(o)}
  }
  return painted;
}

// Eine Profilachse für Fahrphysik und Bauwerk. y absolut in m NHN.
// Die normale Geländeprojektion bleibt für die untere Straße unverändert.
export function bridges(W,scene,roads,spans,ground) {
  const cells=new Map(), batches=new Map(), colors=new Map();
  const cell=x=>Math.floor(x/32), key=(x,z)=>cell(x)*4096+cell(z);
  function insert(s){
    const r=s.w+3;
    for(let i=cell(Math.min(s.x,s.bx)-r);i<=cell(Math.max(s.x,s.bx)+r);i++)
      for(let j=cell(Math.min(s.z,s.bz)-r);j<=cell(Math.max(s.z,s.bz)+r);j++){
        const k=i*4096+j;
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(s);
      }
  }
  function segment(a,b,w,span){
    const [x,z,y]=a,[bx,bz,h]=b,L=Math.hypot(bx-x,bz-z);
    if(L<.01)return;
    const s={x,z,bx,bz,y,w,L,u:(bx-x)/L,v:(bz-z)/L,grade:(h-y)/L,span};
    insert(s);
    return s;
  }
  for(const span of spans){
    const r=roads[span.id],p=span.points,w=r.w/2;
    if(!r || span.key.some((v,i)=>v!==r.p[i]))throw Error('Brücken und Straßendaten passen nicht zusammen');
    span.road=r;
    const high=span.high;
    const k=Math.floor(p[0][0]/200)*1000+Math.floor(p[0][1]/200);
    if(!batches.has(k))batches.set(k,{pos:[],rgb:[],uv:[],kind:[],shade:[],alpha:[]});
    const {pos,rgb,uv,kind,shade,alpha}=batches.get(k);
    function quad(a,b,c,d,col){
      if(!colors.has(col))colors.set(col,new THREE.Color(col).toArray());
      const C=colors.get(col);
      pos.push(...a,...b,...c,...a,...c,...d);
      for(let i=0;i<6;i++)rgb.push(...C);
    }
    const edge=p.map(([x,z,y],i)=>{
      const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz)||1;
      return (o,h)=>[x+dz/l*o,y+h,z-dx/l*o];
    });
    function barrier(a,b){
      const [x1,y1,z1]=a,[x2,y2,z2]=b;
      const h=Math.min(y1-W.height(x1,z1),y2-W.height(x2,z2))-.25;
      if(h>1.3)W.walls.addSeg({x1,z1,x2,z2,h,abutment:true},1.6);
    }
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],s=segment(a,b,w,span),A=edge[i-1],B=edge[i];
      if(!s)continue;
      const d=(a[3]+b[3])*.5, outside=Math.max(-d,d-span.length);
      const slab=high?.64:.23, width=w+.25;
      const strip=(o,t,h,c)=>quad(A(o,h),B(o,h),B(t,h),A(t,h),c);
      const side=(o,h,t,c)=>quad(A(o,h),A(o,t),B(o,t),B(o,h),c);
      strip(-width,width,0,r.c>=5?0x9c9585:0x49494a);
      const start=pos.length/3-6;
      if(r.c<5){
        while(kind.length<start)kind.push(0);
        while(uv.length<start*3)uv.push(0);
        for(const [x,t] of [[-w,a],[ -w,b],[w,b],[-w,a],[w,b],[w,a]]){
          kind.push(1);uv.push(x,t[3],w);
        }
      }
      // Weicher Schatten direkt unter dem Überbau, auch ohne Schattenkarte.
      if(high && outside<5){
        for(const [lo,hi,k0,k1] of [[-width-2,-width+1,0,.37],[-width+1,width-1,.37,.37],[width-1,width+2,.37,0]]){
          for(const [F,o,k] of [[A,lo,k0],[B,lo,k0],[B,hi,k1],[A,lo,k0],[B,hi,k1],[A,hi,k1]]){
            const [x,,z]=F(o,0);
            shade.push(x,W.height(x,z)+.09,z);alpha.push(0,0,0,k);
          }
        }
      }
      strip(width,-width,-slab,0x53504b);
      if(r.c<=2){
        const n=r.lanes || (r.o?1:2);
        if(Math.floor(d/5)%2===0)for(let j=1;j<n;j++){
          const o=-w+2*w*j/n;
          strip(o-.07,o+.07,.018,0xe7e4dc);
        }
      }
      const wall=high && outside>5;
      for(const sign of [-1,1]){
        const o=sign*width;
        side(o,-slab,0,0xaaa79c);
        if(r.c<=2)strip(sign*(w-.38),sign*(w-.23),.016,0xe6e1d4);
        if(wall){
          side(o,-8,-slab,0x8e8a7f);
          barrier(A(o,0),B(o,0));
          if(sign===1 && outside<7.5) {
            const F=d<0?B:A;
            barrier(F(-width,0),F(width,0));
            quad(F(-width,-8),F(width,-8),F(width,-slab),F(-width,-slab),0x726f68);
          }
        }else if(high){
          side(o*.87,-.93,-slab,0x436065);
          strip(o*.87-.13,o*.87+.13,-.93,0x30474c);
        }
        if(outside>(high?55:0))continue;
        side(o,.01,.17,0xb7b6ac);
        strip(o-sign*.3,o,.17,0xcac9be);
        const rail=o-sign*.12;
        side(rail,.52,.52+(r.fast?.29:.09),0x8a9a9f);
        if(!r.fast)side(rail,.97,1.05,0x446268);
        quad(A(rail-.05,.14),A(rail+.05,.14),A(rail+.05,r.fast?.8:1.04),A(rail-.05,r.fast?.8:1.04),0x566468);
        const F=(h)=>{const v=A(rail,h);v[0]+=.09*s.u;v[2]+=.09*s.v;return v};
        quad(A(rail,.14),F(.14),F(r.fast?.8:1.04),A(rail,r.fast?.8:1.04),0x566468);
      }
    }
  }
  const mat=ground.clone();
  mat.side=THREE.DoubleSide;mat.depthWrite=true;mat.onBeforeCompile=ground.onBeforeCompile;
  const ao=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,depthWrite:false,
    blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor});
  function add(g,material,solid){
    const mesh=new THREE.Mesh(g,material);
    mesh.userData.grounded=true;
    mesh.castShadow=mesh.receiveShadow=solid;
    if(!solid)mesh.renderOrder=-2;
    g.computeBoundingSphere();
    const {center,radius}=g.boundingSphere;
    W.chunks.push({x:center.x,z:center.z,o:mesh,pad:radius+25});
    scene.add(mesh);
  }
  for(const {pos,rgb,uv,kind,shade,alpha} of batches.values()){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();
    const flags=new Float32Array(pos.length/3),roadUV=new Float32Array(pos.length);
    flags.fill(9);
    for(let i=0;i<kind.length;i++)if(kind[i])flags[i]=kind[i];
    roadUV.set(uv);
    g.setAttribute('aG',new THREE.BufferAttribute(flags,1));
    g.setAttribute('roadUV',new THREE.BufferAttribute(roadUV,3));
    add(g,mat,true);
    if(shade.length){
      const shadow=new THREE.BufferGeometry();
      shadow.setAttribute('position',new THREE.Float32BufferAttribute(shade,3));
      shadow.setAttribute('color',new THREE.Float32BufferAttribute(alpha,4));
      add(shadow,ao,false);
    }
  }
  // Bestehende Bahnüberführungen begrenzen nur die Kamera.
  for(const t of W.polys)if(t.t==='t'){
    for(let i=0;i<t.y.length-1;i++)if(t.d[i]==='1' && t.y[i]>20){
      const point=j=>{
        const x=t.p[2*j]/10,z=t.p[2*j+1]/10;
        return [x,z,W.height(x,z)+(t.y[i]+t.y[i+1])/20+.18];
      };
      segment(point(i),point(i+1),2.35,null);
    }
  }
  const empty=[];
  function ceiling(x,z){
    let h=Infinity;
    for(const s of cells.get(key(x,z))||empty){
      const dx=x-s.x,dz=z-s.z,t=dx*s.u+dz*s.v;
      if(t<-.5||t>s.L+.5||Math.abs(dx*s.v-dz*s.u)>s.w+.65)continue;
      const y=s.y+s.grade*t;
      if(y-W.height(x,z)>2.5)h=Math.min(h,y-1.08);
    }
    return h;
  }
  function update(o){
    const {x,z}=o, fresh=o.lastX===undefined || Math.hypot(x-o.lastX,z-o.lastZ)>12;
    const prev=fresh?null:o.deck;
    let best=null,score=Infinity,offset=0,lift=0;
    for(const s of cells.get(key(x,z))||empty){
      if(!s.span || (o.S && o.type!=='rad' && s.span.road.c>=5))continue;
      const dx=x-s.x,dz=z-s.z,t=dx*s.u+dz*s.v,q=dx*s.v-dz*s.u;
      if(t<-.18||t>s.L+.18||Math.abs(q)>s.w+(s.span===prev?2:.12))continue;
      const rise=s.y+t*s.grade-W.height(x,z);
      // Einfahrt über die Rampe. Bei einem neuen Fahrzeug entscheidet die Fahrtrichtung.
      const dot=Math.abs(Math.sin(o.yaw)*s.u+Math.cos(o.yaw)*s.v);
      if(s.span!==prev && (fresh?rise>.75 && dot<.91:Math.abs(rise-(o.lift||0))>.72))continue;
      const cost=Math.abs(q)+Math.max(-t,t-s.L,0)*5+(s.span===prev?-4:1-dot);
      if(cost<score){score=cost;best=s;offset=q;lift=rise}
    }
    if(best && lift>.5){
      const limit=Math.max(.15,best.w-(o.S?.w||.5)*.5);
      if(Math.abs(offset)>limit){
        const diff=offset-Math.sign(offset)*limit;
        o.x-=diff*best.v;o.z+=diff*best.u;
        if(o.S){
          const normal=o.vx*best.v-o.vz*best.u;
          if(normal*offset>0){o.vx-=normal*best.v;o.vz+=normal*best.u}
        }
        lift+=W.height(x,z)-W.height(o.x,o.z);
      }
    }
    o.deck=best?.span||null;o.lift=lift;o.lastX=o.x;o.lastZ=o.z;
    if(best && o.S){
      const a=Math.sin(o.yaw),b=Math.cos(o.yaw);
      o.grade=best.grade*(a*best.u+b*best.v);
      o.bank=best.grade*(b*best.u-a*best.v);
    }
  }
  return {update,ceiling,spans};
}
