// Wischwinkel und Tropfen leben in Scheibenkoordinaten, nach der Bildstabilisierung.
export function glassStep(state,dt,rain,cover,speed){
  const flow=rain*(1-cover);
  const target=flow*(.83+Math.min(.5,speed*.017));
  state.water+=(target-state.water)*(1-Math.exp(-dt*(target>state.water?2.8:1.55)));
  if(state.water>.075 || state.phase>0){
    state.phase+=dt*(.52+.58*rain+Math.min(.21,speed*.007));
    if(state.phase>=1)state.phase=state.water>.075?state.phase%1:0;
  }
}
export const windscreen=`
  uniform vec4 glass;
  vec3 beadHash(vec2 p){
    vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.xxy+a.yzz)*a.zyx);
  }
  // Blatt, Halter und Arm bilden einen Kreisbogen um die untere Achse.
  vec2 sweep(vec2 p,float angle,float span,float aa){
    vec2 dir=vec2(cos(angle),sin(angle));
    float d=dot(p,dir),h=dot(p,vec2(-dir.y,dir.x));
    float bar=abs(h)-.005;
    float blade=max(bar,max(span*.19-d,d-span));
    float arm=max(abs(h+.023-.038*d/span)-.006,max(-d,d-span*.62));
    float metal=1.-smoothstep(-aa,aa,min(blade,arm));
    float arc=length(p)/span;
    float a=atan(p.y,p.x);
    float age=abs(a-angle);
    float clean=step(.185,arc)*step(arc,1.)*step(.06,a)*step(a,1.81);
    return vec2(1.-clean*(1.-smoothstep(.02,1.6,age)*.64),metal);
  }
  vec3 beads(vec2 p,float tiles,float amount){
    vec2 cell=p*tiles;
    vec3 rnd=beadHash(floor(cell));
    float cycle=glass.z*(.32+rnd.x*.57)+rnd.y*5.;
    float age=fract(cycle);
    vec2 q=fract(cell)-.19-rnd.xy*.62;
    q.y+=.16*age*age;
    q.y*=.8;
    float r=(.044+.107*rnd.z*rnd.z)*smoothstep(0.,.08,age)*(1.-smoothstep(.87,1.,age));
    float mask=(1.-smoothstep(r*.65,r+.014,length(q)))*smoothstep(rnd.z*.66,rnd.z*.66+.1,amount);
    return vec3(q*mask,mask);
  }
  vec3 windshield(vec3 c){
    float aspect=glass.w;
    vec2 p=vec2(u.x*aspect,u.y-.08);
    float span=min(.83,aspect*.465);
    float angle=.042+1.77*(.5-.5*cos(6.283185*min(1.,glass.y*1.14)));
    vec2 left=sweep(p-vec2(aspect*.10,0.),angle,span,ap.y);
    vec2 right=sweep(p-vec2(aspect*.53,0.),angle,span,ap.y);
    float amount=glass.x*min(left.x,right.x);
    vec3 drop=beads(p,23.,amount)+beads(p+1.7,51.,amount*.56);
    if(drop.z>.01){
      vec2 offset=drop.xy*vec2(.24/aspect,.24);
      vec3 lens=texture2D(t,u-offset).rgb;
      float shine=smoothstep(.021,.11,-drop.y+drop.x*.25);
      c=mix(c,lens*.73+vec3(.025,.034,.045)+shine*.48,min(.83,drop.z));
    }
    return mix(c,vec3(.009,.013,.018),max(left.y,right.y));
  }
`;
