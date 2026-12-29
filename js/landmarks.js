import gardens from "./gardens.js";
// Kleine, separat ausgeblendete Ortsmodelle. Maße in Metern, y ab Straßenhöhe.
export function landmarks(W, scene, { THREE, Buf, box, tube, C }) {
  function site(x, z, angle, far, draw) {
    const b = new Buf(), c = Math.cos(angle), s = Math.sin(angle);
    const at = (u,v) => [x+c*u+s*v, z-s*u+c*v];
    const block = (u,v,y,w,d,h,col,a=0) =>
      box(b,...at(u,v),y,y+h,w/2,d/2,angle+a,C(col));
    const round = (u,v,y,r,t,h,col,n=12) =>
      tube(b,...at(u,v),r,t,y,y+h,n,C(col));
    const wall = (u,v,U,V,h) => {
      const [x1,z1]=at(u,v), [x2,z2]=at(U,V);
      W.walls.addSeg({x1,z1,x2,z2,h},2);
    };
    const hip = (u,v,y,w,d,h,color) => {
      const p=(a,b,t)=>{const [X,Z]=at(u+a,v+b);return [X,t,Z];};
      for(const k of [-1,1]){
        const l=p(-w/2,k*d/2,y),r=p(w/2,k*d/2,y);
        const a=p(-w*.36,0,y+h),m=p(w*.36,0,y+h);
        b.up(l,r,a,C(color));b.up(r,m,a,C(color));
        b.up(p(k*w/2,-d/2,y),p(k*w/2,d/2,y),p(k*w*.36,0,y+h),C(color));
      }
    };
    function rod(a,d,r,color){
      const point=([u,y,v])=>{const [X,Z]=at(u,v);return new THREE.Vector3(X,y,Z);};
      const A=point(a),D=point(d),axis=D.clone().sub(A).normalize();
      const right=new THREE.Vector3(1,0,0);
      if(Math.abs(axis.x)>.95)right.set(0,0,1);
      const n=right.cross(axis).normalize(),m=axis.clone().cross(n);
      const edge=(p,i)=>p.clone().addScaledVector(n,r*Math.cos(i*Math.PI/3))
        .addScaledVector(m,r*Math.sin(i*Math.PI/3)).toArray();
      for(let i=0;i<6;i++){
        b.tri(edge(A,i),edge(A,i+1),edge(D,i),C(color));
        b.tri(edge(A,i+1),edge(D,i+1),edge(D,i),C(color));
      }
    }
    draw(block,round,wall,hip,rod);
    const o = new THREE.Mesh(b.geo(), W.plainMat);
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
    W.chunks.push({x,z,o,far});
  }

  // Nördlicher Zugang zur Burginsel und Steg über die äußere Graft.
  for (const [x,z,X,Z] of [[-189.4,384.8,-187.2,406],[-176.11,369.69,-171.75,362.44]]) {
    const length = Math.hypot(X-x,Z-z);
    site((X+x)/2,(Z+z)/2,Math.atan2(X-x,Z-z),230,(box,round,wall)=>{
      const steps=Math.ceil(length/.32);
      for(let i=0;i<steps;i++) box(0,((i+.5)/steps-.5)*length,.015,2.52,length/steps-.012,.065,i%3?'#94704f':'#a88360');
      for(const side of [-1.17,1.17]){
        wall(side,-length/2,side,length/2,1.12);
        for(const y of [.35,.72,1.08]) box(side,0,y,.1,length,.075,'#455746');
        const count=Math.ceil(length/1.8);
        for(let i=0;i<=count;i++) box(side,length*(i/count-.5),0,.14,.14,1.19,'#384a41');
      }
    });
  }
  // Relief als frei stehendes Tastmodell am Rundweg interpretiert.
  site(-188.8,444,.55,115,(box,round,wall)=>{
    const metal='#557066', roof='#354840';
    box(0,0,0,1.72,1.24,.18,'#706c61');
    box(0,0,.18,1.48,1,.65,'#a8a095');
    box(0,0,.83,1.95,1.44,.09,metal);
    for(const z of [-.5,.5]) box(0,z,.92,1.5,.06,.09,roof);
    for(const x of [-.72,.72]) box(x,0,.92,.06,1,.09,roof);
    for(const x of [-.46,.46,0]){
      const w=x?.31:.62;
      box(x,0,.92,w,.6,.35,metal);
      for(const k of [-1,1]) {
        for(let i=-1;i<=1;i++) for(const y of [1,1.13]) box(x+i*w*.25,k*.301,y,.035,.01,.063,roof);
        box(x,k*.08,1.27,w+.02,.21,.08,roof);
      }
      box(x,0,1.35,w,.18,.07,roof);
    }
    for(const x of [-.71,.71]) for(const z of [-.5,.5]) round(x,z,.92,.09,.09,.11,metal);
    for(const x of [-.48,0,.48]){
      round(x,-.15,1.25,.092,.092,.24,metal);
      round(x,-.15,1.49,.12,0,x?.24:.42,roof);
    }
    for(const k of [-1,1]){
      wall(-.78,k*.55,.78,k*.55,1.2);
      wall(k*.78,-.55,k*.78,.55,1.2);
    }
    W.land.Burginsel={x:-188.8,z:444};
  });
  for(const [x,z] of [[-192,405],[-184,407],[-124,521],[-135,551],[-209,584]]){
    site(x,z,0,145,(box,round)=>{
      for(let i=0;i<22;i++){
        const u=Math.sin(i*2.4)*Math.sqrt(i)*.42,v=Math.cos(i*2.4)*Math.sqrt(i)*.29;
        const h=1.6-.046*i;
        round(u,v,0,.55,.42,h,'#386237',6);
        round(u,v,h,.43,0,.32,['#ad3847','#cc5266','#824887','#507d39'][i%4],6);
      }
    });
  }

  // Fassaden in lokalen Metern zeichnen, einmal pro Motiv als Textur.
  function panel(w,h,paint) {
    const canvas=document.createElement('canvas');
    canvas.width=1024; canvas.height=Math.round(1024*h/w);
    const g=canvas.getContext('2d');
    g.translate(0,canvas.height); g.scale(1024/w,-canvas.height/h);
    const rect=(x,y,a,b,color)=>{g.fillStyle=color;g.fillRect(x,y,a,b);};
    const disc=(x,y,r,color)=>{
      g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
    };
    paint(g,rect,disc);
    const map=new THREE.CanvasTexture(canvas);
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
    const mat=new THREE.MeshLambertMaterial({map,alphaTest:.5});
    const geo=new THREE.PlaneGeometry(w,h);
    return (x,y,z,a,far=430)=>{
      const o=new THREE.Mesh(geo,mat);
      o.position.set(x,y+h/2,z);o.rotation.y=a;o.receiveShadow=true;
      scene.add(o);W.chunks.push({x,z,o,far});
    };
  }
  function masonry(rect,w,h){
    rect(0,0,w,h,'#885442');
    for(let i=0;i<h/.114;i++) for(let j=-1;j<w/.31;j++)
      rect(.31*(j+(i%2)/2),i*.114,.298,.103,['#a04e37','#b65d42','#a75339','#954633','#ae563c'][(i*71+j*j+31)%5]);
  }
  function arch(rect,disc,x,y,w,h){
    const r=w/2,top=y+h-r;
    for(const [d,color] of [[.18,'#763421'],[.095,'#cf8056'],[0,'#24353a']]){
      rect(x-r-d,y,w+d*2,h-r,color);disc(x,top,r+d,color);
    }
    for(let j=-1;j<=1;j++) rect(x+w*j/4-.028,y,.056,h-.12,'#9baba2');
    for(let i=.48;i<h-r;i+=.48) rect(x-r,y+i,w,.048,'#92a7a5');
    rect(x-r-.1,y-.12,w+.2,.13,'#c58162');
  }
  // Turbinenhaus, Nordgiebel am Weg Am Turbinenhaus.
  panel(32.9,17.6,(g,rect,disc)=>{
    g.beginPath();g.moveTo(0,0);g.lineTo(32.9,0);g.lineTo(32.9,13.55);
    g.lineTo(16.45,17.55);g.lineTo(0,13.55);g.clip();
    masonry(rect,32.9,17.6);
    for(const y of [.5,7.8,8.05]) rect(0,y,33,.17,'#622f23');
    for(const x of [1,6,11,21.9,26.9,31.9]){
      rect(x-.24,0,.49,15,'#8a392b');rect(x-.2,0,.36,15,'#b96043');
    }
    for(const x of [3.5,8.5,24.4,29.4]){
      arch(rect,disc,x,1.1,2.4,6);
      arch(rect,disc,x,9,1.7,3.8);
    }
    arch(rect,disc,16.45,.2,5.3,7.1);
    rect(13.78,4,5.34,.4,'#73452f');
    for(let i=-6;i<=6;i++) arch(rect,disc,16.45+i*.72,14.4-Math.abs(i)*.19,.39,1.64);
    for(const [r,c] of [[2.87,'#753522'],[2.62,'#d58c60'],[2.42,'#ba6847'],[1.04,'#273b40']])disc(16.45,11.27,r,c);
    for(let i=0;i<8;i++)disc(16.45+1.74*Math.cos(i*.7854),11.27+1.74*Math.sin(i*.7854),.52,'#304348');
  })(537.86,0,-466.42,Math.PI+.146);
  W.land.Turbinenhaus={x:538,z:-467};

  // Der Turmkopf fehlt im flachen Hallendach des Stadtmodells.
  const tower=panel(11.25,14.6,(g,rect,disc)=>{
    masonry(rect,11.25,14.6);
    for(const x of [.48,3.32,7.93,10.77]) rect(x-.18,0,.36,14.6,'#803726');
    for(const y of [.55,4.7,9.3,13.1])rect(0,y,11.25,.25,'#692e24');
    for(const y of [1.35,5.6,10])for(const x of [1.85,4.54,6.71,9.4])arch(rect,disc,x,y,1.36,2.55);
    for(let i=0;i<22;i++) rect(.22+i*.5,13.62,.23,.62,'#78301c');
  });
  site(618.25,-420,.135,580,(box)=>{
    box(0,0,14.65,11.2,11.2,14.63,'#954732');
    for(let i=0;i<4;i++){
      const a=.135+i*Math.PI/2;
      tower(618.25+5.63*Math.sin(a),14.7,-420+5.63*Math.cos(a),a,580);
    }
    for(const y of [14.68,19.5,24.1,28.9])box(0,0,y,11.87,11.87,.34,'#723622');
    box(0,0,29.22,11.91,11.91,.24,'#464341');
    box(0,0,29.46,8.7,8.7,1.72,'#534f4c');
    box(0,0,31.18,8.1,8.1,.42,'#3a3b3e');
  });
  site(555,-419,.145,450,(box)=>{
    for(const v of [-10.37,10.37]){
      for(let i=-10;i<=10;i++) box(i*6,v,0,.48,.42,15.2,'#803523');
      for(const y of [4,10.95,14.55]) box(0,v,y,133,.48,.28,'#763524');
    }
  });

  // Rathausplatz: schmale Fensterbänder und zurückgesetzte Laterne.
  const plaster='#e3d8bd', trim='#bdae92', slate='#454440';
  const face=panel(13.3,41.3,(g,rect,disc)=>{
    rect(0,0,13.3,41.3,plaster);
    function pane(x,y,w,h){
      rect(x-w/2-.11,y-.09,w+.22,h+.18,trim);
      rect(x-w/2,y,w,h,'#4e5858');
      rect(x-.037,y,.074,h,'#eaddc1');
      for(let j=.42;j<h;j+=.55) rect(x-w/2,y+j,w,.06,'#eaddc1');
      rect(x-w/2-.12,y-.11,w+.24,.12,'#fcf1d7');
    }
    for(const x of [3.2,6.65,10.1])pane(x,30.1,.52,6.1);
    for(const x of [4.9,8.4])for(const y of [10.5,25.9])pane(x,y,.95,1.8);
    pane(6.65,18.3,.96,1.28);
    for(const x of [2.4,6.65,10.9]){
      disc(x,4,1.92,'#baa98b');rect(x-1.92,0,3.84,4,'#baa98b');
      disc(x,4,1.66,'#403d32');rect(x-1.66,0,3.32,4,'#403d32');
      rect(x-1.4,0,2.8,3.72,'#544737');
    }
  });
  face(-182.69,0,252.01,.972);
  site(-187.55,248.9,.972,560,(box,round)=>{
    box(0,0,36.16,14.2,11.92,.4,trim);
    box(0,0,36.56,14,11.72,4.52,plaster);
    box(0,0,41.08,14.35,12.05,.44,trim);
    box(0,0,41.5,10,8.6,2.37,plaster);
    for(const side of [-1,1])for(let i=-4;i<=4;i++)box(i,side*4.32,42,.61,.09,1.32,'#556068');
    box(0,0,43.84,10.6,9.05,.48,slate);
    box(0,0,44.3,9.7,8.24,.57,slate);
    round(-5.4,3.8,41.5,.087,.04,8.4,slate,6);
    for(let i=-6;i<=6;i++)box(i,5.75,41.5,.046,.054,.92,slate);
    box(0,5.75,42.4,12.1,.08,.08,slate);
  });
  const wing=panel(19.8,9.26,(g,rect,disc)=>{
    rect(0,0,19.8,9.26,plaster);
    for(const y of [.5,4.6,4.83,8.95])rect(0,y,20,.14,trim);
    for(let x=1.65;x<20;x+=3.3){
      for(const [r,c] of [[1.03,trim],[.82,'#fff5dc'],[.69,'#535856']])disc(x,2.65,r,c);
      rect(x-.05,1.97,.1,1.36,plaster);rect(x-.68,2.6,1.36,.1,plaster);
      rect(x-.88,5.36,1.76,2.93,'#fff5dc');
      rect(x-.73,5.5,1.46,2.65,'#536065');
      rect(x-.05,5.5,.1,2.65,plaster);
      for(let y=6;y<8.1;y+=.57)rect(x-.73,y,1.46,.08,plaster);
    }
  });
  wing(-172.19,0,238.88,.957);
  site(-172.19,238.88,.957,260,(box,round)=>{
    box(0,.15,4.7,20,.52,.24,trim);
    for(let i=-4;i<=4;i++)round(i*2,1.4,0,.24,.18,.84,'#545856',8);
    for(let i=-3;i<=3;i++){
      round(i*2,9,0,.14,.12,.95,'#696761',8);
      round(i*2,9,.94,.13,0,.09,slate,8);
    }
  });
  site(-172,238.9,.957,205,(box,round)=>{
    for(const u of [-15,8]){
      round(u,12,0,.19,.09,4.7,'#374439',8);
      round(u,12,4.7,.32,.49,.63,'#e1ddc2',8);
      round(u,12,5.33,.55,.04,.48,'#465747',8);
    }
    for(let i=0;i<60;i++){
      const u=-9.5+Math.sin(i*1.41)*2.1, y=1+i*.11;
      round(u,.32,y,.43,.24,.63,['#693535','#674036','#4a5931'][i%3],6);
    }
  });

  // Deichhorst: Altbau mit zwei vorspringenden Flügeln.
  site(-2439.37,643.15,1.19,480,(box,round,wall,hip)=>{
    const red='#733c32', tile='#a45030', sill='#c6ac96';
    function wing(u,v,w,d,n) {
      box(u,v,0,w,d,13.34,red);
      hip(u,v,13.34,w+.75,d+.86,3.8,tile);
      const front=v+d/2;
      for(const y of [2.4,6,9.7,13.18]) box(u,front,y,w+.34,.53,.2,sill);
      for(let j=0;j<n;j++){
        const x=u+w*((j+.5)/n-.5);
        for(const y of [2.96,6.65,10.36]){
          box(x,front+.16,y,1.66,.25,2.1,'#eee4d8');
          box(x,front+.3,y+.12,1.41,.08,1.86,'#34414a');
          box(x,front+.36,y,.08,.08,2,'#eee4d8');
          box(x,front+.36,y+1.23,1.46,.08,.085,'#eee4d8');
        }
        if(j%2 && w>20){
          box(x,front-1,13.4,2,2,1.37,slate);
          box(x,front+.04,13.5,1.52,.1,1,'#abc3c4');
          box(x,front-.9,14.77,2.3,2.4,.15,slate);
        }
      }
    }
    wing(0,-5.7,56,11.6,22);
    for(const k of [-1,1]){
      wing(k*27.4,8.2,9.85,17.8,4);
      box(k*27.4,8.2,9.7,10.2,17.9,.23,sill);
      for(const y of [2.96,6.65,10.36])for(let j=0;j<6;j++)box(k*22.1,j*2.7+1,y,.19,1.66,2.2,'#bdc9cb');
      box(k*10,8,0,13,1.3,1.13,'#466335');
      wall(k*3.5,8,k*16.5,8,1.13);
    }
    box(0,2.72,0,8.35,5.65,9.3,red);
    for(const x of [-2.7,0,2.7])box(x,5.61,6.4,1.6,.18,2.1,"#b2c0c6");
    box(0,2.8,9.3,8.6,6,.24,sill);
    box(0,5.65,0,7.9,.7,4.2,'#313b40');
    for(let i=-3;i<=3;i++)box(i,6.04,0,.1,.1,4.1,sill);
    box(0,6.5,4.1,9,5,.36,slate);
    for(const x of [-4,4]) round(x,8.6,0,.18,.18,4.1,sill);
    wall(-3.85,6.05,3.85,6.05,4);
  });

  // Düsternort, Spielplatz am Horizont. Spielgeräte sind Kulissen.
  site(363,1528,.28,185,(box,round,wall,hip,rod)=>{
    const steel='#7d858a', rope='#e78a13', wood='#926d51';
    box(0,0,.012,21,13,.022,'#d7bd96');
    for(const x of [-9,-4]){
      for(const z of [-1.25,1.25])rod([x,0,z],[x,3.3,0],.095,wood);
      wall(x,-1.25,x,1.25,3);
    }
    rod([-9.25,3.3,0],[-3.75,3.3,0],.105,steel);
    for(const x of [-7.65,-5.45]){
      for(const k of [-1,1])rod([x+k*.36,3.3,0],[x+k*.29,.63,0],.026,steel);
      box(x,0,.5,.82,.39,.13,'#363a3c');
    }
    for(const x of [-3,-1])for(const z of [-5,-3])box(x,z,0,.16,.16,3.62,wood);
    box(-2,-4,2.2,2.1,2.1,.18,wood);
    for(let i=0;i<10;i++){
      box(-3+.2*i,-3,2.38,.11,.14,1.1,wood);
      box(-3,-4.95+i*.21,2.38,.14,.12,1.1,wood);
      box(-3.1,-4,.23*i+.2,.13,1.45,.09,wood);
    }
    wall(-3,-3,-1,-3,3.5);
    for(let j=-3;j<=3;j++)rod([-1,2.31,-4+j*.13],[2.5,.23,-4+j*.13],.09,steel);
    for(const x of [0,3.3,6.6]){
      rod([x,0,1],[x-.35,3.35,0],.073,steel);
      rod([x,0,-1],[x-.35,3.35,0],.073,steel);
      wall(x,-1,x,1,3.3);
    }
    rod([-.35,3.2,0],[6.25,3.2,0],.066,rope);
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const p=k=>[3.3+j*.77+(k%2)*.34,.12+k*.75,1-k*.24];
      rod(p(i),p(i+1),.027,rope);
      if(j<3)rod(p(i),[p(i)[0]+.77,p(i)[1],p(i)[2]],.023,rope);
    }
    for(let i=0;i<7;i++){
      box(-1+i*.11,2.55-i*.36,.35+i*.41,1.1,.44,.17,steel);
      if(!i)rod([-.5,3.15,0],[-1.4,.15,2.8],.065,'#bcc2cb');
    }
    for(const k of [-1,1])box(k*5,-7.2,0,9.3,.77,1.46,'#416136');
    W.land['Spielplatz am Horizont']={x:363,z:1528};
  });

  // Wildeshauser Straße, Schornstein am Klinikgelände und Friedhofskapelle.
  site(-2448,564,0,660,(box,round)=>{
    round(0,0,0,2.1,1.22,43,'#653e32',16);
    for(let i=0;i<9;i++){
      const r=2.16-i*.1;
      round(0,0,4.7*i,r,r,.23,'#393634',16);
    }
    round(0,0,43,1.38,1.38,.68,'#b6aea2',16);
    round(0,0,43.68,1.27,0,.03,'#292623',16);
  });
  site(-2279,242.6,-.65,255,(box,round)=>{
    box(0,0,0,8.4,.51,9.3,'#894f40');
    box(0,0,9.3,8.8,.85,.23,'#474444');
    box(0,.29,5.75,.14,.12,2.98,'#daac66');
    box(0,.29,7.88,1.29,.12,.13,'#daac66');
    box(0,.31,0,8.3,.24,3.8,'#334349');
    for(let i=-3;i<=3;i++)box(i*1.35,.49,0,.13,.14,3.8,'#827971');
    box(0,1.13,3.8,9.05,2.8,.6,'#a77971');
  });
  // Oldenburger Straße, verputzte Einfriedung mit gemauerten Pfeilern.
  site(-502,26,.17,170,(box,round,wall)=>{
    for(let i=-5;i<=5;i++){
      box(i*2.7,0,0,.45,.44,1.32,'#b8bbb5');
      box(i*2.7,0,1.32,.49,.5,.055,'#878e91');
      if(i<5 && i!==1){
        box(i*2.7+1.35,0,0,2.3,.21,.76,'#c7c8c0');
        box(i*2.7+1.35,0,1.09,2.3,.12,.1,'#e1ddc6');
        wall(i*2.7,0,i*2.7+2.7,0,1.08);
      }
    }
  });
  // Wollepark: zurückliegende Loggien vor den hohen Wohnblöcken.
  site(398.7,-906.1,Math.PI/2,360,(box)=>{
    for(let i=0;i<7;i++){
      const h=i*3.13+1.45;
      box(0,0,h,12,1.25,.17,'#c7beb2');
      for(const x of [-4,0,4]){
        box(x,.57,h+.17,3.74,.11,.93,i%3?'#a69583':'#a16a38');
        box(x+1.95,0,h,.14,1.3,3.13,'#9b928d');
      }
    }
  });
  // Ehemaliges Stationsgebäude Annenheide, heller Giebel und niedriger Anbau.
  site(1363.5,2892.1,.654,305,(box,round,wall)=>{
    box(0,.5,0,10,1.25,6.8,'#e2ddcc');
    box(0,3.1,0,9.8,4.2,3.5,'#d7d4c7');
    box(0,3.1,3.5,10.2,4.6,.24,'#514f49');
    for(let i=-3;i<=3;i++){
      box(i*1.26,5.21,1.05,1.07,.15,1.8,'#faf6e9');
      box(i*1.26,5.31,1.17,.88,.08,1.56,'#465461');
      box(i*1.26,5.37,1.85,.89,.06,.105,'#d1d1c9');
    }
    wall(-5,5.3,5,5.3,3.5);
    for(const k of [-5,5])wall(k,0,k,5.3,3.5);
  });

  // Nahe Abschnitte gemeinsam ausblenden. Lücken an Wegen und Einfahrten lassen.
  const beds=new Map();
  for(const [kind,line] of gardens){
    for(let i=1;i<line.length;i++){
      const [x,z]=line[i-1], dx=line[i][0]-x,dz=line[i][1]-z;
      const len=Math.hypot(dx,dz), count=Math.ceil(len/2.6);
      if(len<.2)continue;
      for(let j=0;j<count;j++){
        const f=(j+.5)/count,X=x+dx*f,Z=z+dz*f;
        if(Math.abs(X)>3017 || Z< -2504 || Z>3004)continue;
        const road=W.road(X,Z);
        if(road && road.d<1.6)continue;
        const key=Math.floor(X/100)+','+Math.floor(Z/100);
        if(!beds.has(key))beds.set(key,[]);
        beds.get(key).push([kind,X,Z,len/count,Math.atan2(-dz,dx),j]);
      }
    }
  }
  for(const segments of beds.values()){
    const [,X,Z]=segments[0];
    site(X,Z,0,245,(box,round,wall)=>{
      for(const [kind,x,z,len,a,j] of segments){
        const u=x-X,v=z-Z,dx=Math.cos(a)*len/2,dz=-Math.sin(a)*len/2;
        if(kind==='hedge'){
          const h=1.05+.13*Math.cos(x*7+z);
          box(u,v,0,len+.02,.71,h,['#436031','#405a2c','#526938'][j%3],a);
          if(j%3===1){
            round(u,v,h,.29,.12,.19,'#63793b',6);
            round(u,v,h+.18,.135,0,.13,j%2?'#e7b6ac':'#f6dda0',6);
          }
        }else{
          box(u-dx,v-dz,0,.105,.105,1.08,'#4e5751',a);
          for(const y of [.26,.82])box(u,v,y,len,.078,.115,'#746a57',a);
        }
        wall(u-dx,v-dz,u+dx,v+dz,1);
      }
    });
  }
}
