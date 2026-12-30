// Weltmaße in Metern. Relief und Fugen verwenden dieselben Koordinaten wie
// die Farben in world.js. Kleine Strukturen verschwinden unter Pixelgröße.
export const relief = `
  float finish=.86;
  vec3 perturb=vec3(0.);
  float faceDetail=1.-smoothstep(.019,.065,px);
  vec3 tangentWall=vec3(-N.z,0.,N.x);
  float variant=hs(floor(vColor.rg*891.)+floor(vColor.bb*515.));
`;

export const facade = `
  float grain=ns(vec2(h,y)*18.+variant*35.)-.5;
  float humidity=uDamp*(.3+.7*(1.-smoothstep(.1,2.4,y)));
  if(kd==1){
    // Flanken der abgesenkten Lager- und Stoßfugen.
    float row=floor(y/.083);
    vec2 grid=vec2(h/.25+.5*mod(row,2.),y/.083);
    vec2 joint=(fract(grid+.5)-.5)*vec2(.25,.083);
    vec2 flank=vec2(cov(abs(joint.x),.012,px),cov(abs(joint.y),.012,px));
    flank*=clamp(abs(joint)/.006,0.,1.)*sign(joint);
    vec2 tilt=vec2(hs(floor(grid)+7.),hs(floor(grid)+3.))-.5;
    vec2 slope=.47*flank+.09*tilt;
    perturb=-faceDetail*(slope.x*tangentWall+vec3(0.,slope.y,0.));
    float kiln=hs(floor(grid)+variant*13.);
    wc*=1.+faceDetail*(grain*.27+(kiln-.5)*vec3(.11,.19,.22));
    finish=.78+faceDetail*(kiln-.5)*.24;
  }else{
    float pit=ns(vec2(h,y)*37.+33.)-.5;
    perturb=faceDetail*.23*(grain*tangentWall+vec3(0.,pit,0.));
    wc*=1.+.13*grain*faceDetail;
    finish=.91;
  }
  // Ablagerungen am Sockel und sanfte Wasserspuren.
  float streak=ns(vec2(h*4.,y*.32)+variant*37.);
  float foot=1.-smoothstep(.05,.46+.58*streak,y);
  wc*=1.-.085*humidity-.17*foot-.07*streak*streak;
  finish-=humidity*.19;
`;

export const tiles = `
  float slope=.27*sin(c*6.2832)+.07*sin(c*12.5664);
  vec3 across=vec3(-g.y,0.,g.x);
  vec3 down=normalize(cross(across,N));
  perturb=(across*slope+down*(cov(abs(fract(r+.5)-.5)*.34,.024,px)*.34-.045))*fd;
  finish=.79-.28*uDamp;
`;

// Raum hinter der Scheibe als Schnitt des Blickstrahls mit einer Box.
// Keine zusätzlichen Innenraum-Meshes und keine Texturen pro Gebäude.
export const rooms = `
  // Hochkant gemauerte Fensterstürze an Klinkerhäusern.
  if(kd==1 && !shop && st<3){
    float crown=st==0?.854:st==1?.819:.807;
    float width=st==2?.345:st==1?.268:.24;
    float mask=cov(abs(f.x-.5)*3.,width*3.,px)*cov(abs(f.y-crown)*3.,.107,px);
    float course=h/.079;
    float gap=cov(abs(fract(course+.5)-.5)*.079,.005,px);
    vec3 soldier=wc*(.69+.38*hs(vec2(floor(course),ce.y)));
    soldier=mix(soldier,vec3(.31,.255,.20),gap*.61);
    wc=mix(wc,soldier,mask*(1.-smoothstep(.021,.055,px)));
  }
  float pane=k.r;
  perturb*=1.-max(k.g,max(k.b,pane));
  finish=mix(finish,.40,k.b);
  finish=mix(finish,.19,pane);
  if(!shop && st<3 && pane>.01 && px<.05){
    vec2 offset=fract(vT)-vec2(.5,.52);
    vec2 slope=vec2(dot(tangentWall,V),V.y)/max(.18,abs(dot(V,N)));
    vec2 edge=(vec2(.61,.48)-sign(slope)*offset)/max(abs(slope),vec2(.001));
    float depth=.77+.48*rh;
    float dist=min(depth,min(edge.x,edge.y));
    vec2 room=offset+dist*slope;
    float wall=step(depth,dist);
    float ceilLight=step(edge.y,min(depth,edge.x))*step(0.,slope.y);
    float side=step(edge.x,min(depth,edge.y));
    vec3 paint=mix(vec3(.24,.27,.25),vec3(.54,.42,.29),bh);
    vec3 inside=paint*(.23+.40*ceilLight+.18*wall+.09*side);
    float frame=max(abs(room.x+.19),abs(room.y-.025)*1.45);
    inside*=1.-wall*cov(frame,.144,px)*.57;
    inside*=1.-.43*(1.-smoothstep(-.35,-.18,room.y));
    float blindOpen=1.-(rh<.23?smoothstep(.72-rh*1.6,.735-rh*1.6,f.y):0.);
    float clearPane=(1.-smoothstep(.014,.047,px))*blindOpen*(1.-fr);
    gl=mix(gl,inside,.62*clearPane);
    wc=mix(wc,gl,pane);
    on*=mix(1.,.52+inside.g*2.9,clearPane);
  }
`;
