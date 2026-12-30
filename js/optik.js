import * as THREE from 'three';

// Nachbearbeitung in einem Rutsch: Kontaktschatten, Leuchten, Sonnenstrahlen, Farbstimmung.
// Der Boden schreibt keine Tiefe (Malreihenfolge), darum wird er hier als Ebene unter der Kamera ergänzt.
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HEAD = 'precision highp float;varying vec2 u;';
const pass = (fs, un, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: HEAD + fs, uniforms: Object.fromEntries(Object.entries(un).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const DEPTH = `uniform sampler2D tD;uniform mat4 iP,cW;uniform float cY;
  vec3 ray(vec2 c){vec4 p=iP*vec4(c*2.-1.,1.,1.);return p.xyz/p.w;}
  vec3 pos(vec2 c){float d=texture2D(tD,c).x;if(d<1.){vec4 p=iP*vec4(c*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
    vec3 r=ray(c);r/=-r.z;float wy=(cW*vec4(r,0.)).y;return wy<-.004?r*min(cY/-wy,900.):r*2000.;}`;

export function makeOptik(ren, cam, sky, touch) {
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad);
  const half = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  let main = null, comp, hist = [], hi = 0, bild = 0, frisch = true, ao, spi, mips = [], rays, level = 0, w = 0, h = 0; const S = new THREE.Vector2();
  const mAO = pass(DEPTH + `uniform vec2 px,jt;uniform mat4 P;
    float hs(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){vec2 u=(floor(u/px+.25)+.5)*px;vec3 p=pos(u);float z=-p.z;if(z>120.){gl_FragColor=vec4(1.,z,0.,1.);return;}
      vec3 a=pos(u+vec2(px.x,0.))-p,b=p-pos(u-vec2(px.x,0.)),c=pos(u+vec2(0.,px.y))-p,d=p-pos(u-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float rad=mix(.55,1.9,clamp(z/40.,0.,1.)),r0=hs(gl_FragCoord.xy+jt)*6.2832,o=0.;vec2 sc=vec2(P[0][0],P[1][1])*.5*rad/z;sc=min(sc,vec2(.16));
      for(int i=0;i<N;i++){float k=(float(i)+.5)/float(N),t=r0+k*15.08;vec3 q=pos(u+vec2(cos(t),sin(t))*sc*sqrt(k))-p;float l=dot(q,q);o+=max(0.,dot(q,n)-.02-.0016*z)/(l+.06)*step(l,rad*rad*2.2);}
      float v=clamp(1.-o*rad*1.35/float(N),0.,1.);gl_FragColor=vec4(mix(v,1.,smoothstep(70.,120.,z)),z,0.,1.);}`, { tD: null, iP: new THREE.Matrix4(), cW: new THREE.Matrix4(), P: new THREE.Matrix4(), cY: 2, px: S.clone(), jt: S.clone() }, { defines: { N: touch ? 7 : 12 } });
  const mBright = pass('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i-(i/2)*2)-.5,float(i/2)-.5)*2.;vec3 s=min(texture2D(t,u+o*px).rgb,vec3(14.));c+=s/(1.+max(s.r,max(s.g,s.b))*.4);}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.62,1.25,l),1.);}', { t: null, px: S.clone() });
  const mDown = pass('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,u).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(float(i-(i/2)*2)-.5,float(i/2)-.5)*2.;c+=texture2D(t,u+o*px).rgb*.125+texture2D(t,u+o.yx*px*vec2(1.,-1.)*.5).rgb*.0625;}gl_FragColor=vec4(c,1.);}', { t: null, px: S.clone() });
  const mUp = pass('uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*2.;c+=texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u-px*vec2(1.,-1.)).rgb;gl_FragColor=vec4(c/16.*k,1.);}', { t: null, px: S.clone(), k: 1 }, { blending: THREE.AdditiveBlending, transparent: true });
  const mRay = pass(DEPTH + 'uniform sampler2D t;uniform vec2 s;uniform float k;void main(){vec2 d=(s-u)/22.*.72,c=u+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float f=1.,o=0.;for(int i=0;i<22;i++){vec2 q=clamp(c,0.,1.);float sk=step(1.,texture2D(tD,q).x)*step(0.,(cW*vec4(ray(q),0.)).y);float g=1.-smoothstep(.0,.62,distance(q,s)*1.15);o+=sk*g*g*f;f*=.95;c+=d;}gl_FragColor=vec4(vec3(o/22.*k),1.);}', { t: null, tD: null, iP: new THREE.Matrix4(), cW: new THREE.Matrix4(), cY: 2, s: S.clone(), k: 0 });
  // Spiegelungen auf Wasser und nassem Boden: Strahl im Bildraum gegen die Tiefe verfolgen. Stärke steht im Alphakanal.
  const mSpi = pass(DEPTH + `uniform sampler2D t;uniform mat4 P;uniform vec2 cp,px;uniform float ti;
    float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 u=(floor(u/px+.25)+.5)*px;gl_FragColor=vec4(0.);float m=1.-texture2D(t,u).a;if(m<.03||texture2D(tD,u).x<1.)return;vec3 r0=ray(u);r0/=-r0.z;if((cW*vec4(r0,0.)).y>-.004)return;
      vec3 p=pos(u),v=normalize(p),up=normalize(vec3(cW[0][1],cW[1][1],cW[2][1]));vec2 w=(cW*vec4(p,0.)).xz+cp;float far=smoothstep(140.,30.,-p.z),wa=step(.9,m);
      vec2 g=vec2(ns(w*vec2(1.7,2.3)+ti*.55)-.5,ns(w*vec2(2.2,1.6)-ti*.45)-.5)*mix(.016,.055,wa)*(.35+.65*far);vec3 n=normalize(up+(vec4(g.x,0.,g.y,0.)*cW).xyz),r=reflect(v,n);if(dot(r,up)<.01)r=normalize(r+up*.02);
      float s=.12+.35*hs(gl_FragCoord.xy+fract(ti)*7.),st=s;vec3 hit=vec3(0.);float a=0.,l=0.;
      for(int i=0;i<N;i++){vec3 q=p+r*s;vec4 c=P*vec4(q,1.);if(c.w<=.05)break;vec2 k=c.xy/c.w*.5+.5;if(k.x<0.||k.x>1.||k.y<0.||k.y>1.)break;float d=texture2D(tD,k).x;if(d<1.){vec4 z=iP*vec4(k*2.-1.,d*2.-1.,1.);float dz=z.z/z.w-q.z;if(dz>0.&&dz<st*1.6+.5){float lo=l,hi=s;for(int j=0;j<4;j++){float md=(lo+hi)*.5;vec3 e=p+r*md;vec4 f=P*vec4(e,1.);k=f.xy/f.w*.5+.5;vec4 y=iP*vec4(k*2.-1.,texture2D(tD,k).x*2.-1.,1.);if(y.z/y.w>e.z)hi=md;else lo=md;}
          hit=min(texture2D(t,k).rgb,vec3(9.));vec2 b=smoothstep(vec2(0.),vec2(.09),k)*smoothstep(vec2(1.),vec2(.9),k);a=b.x*b.y;break;}}l=s;st=s*.19+.05;s+=st;}
      float fr=pow(1.-max(0.,dot(-v,up)),mix(1.6,2.4,wa));a*=m*mix(.42+.58*fr,.30+.70*fr,wa);gl_FragColor=vec4(hit,a);}`, { t: null, tD: null, iP: new THREE.Matrix4(), cW: new THREE.Matrix4(), P: new THREE.Matrix4(), cY: 2, cp: S.clone(), px: S.clone(), ti: 0 }, { defines: { N: touch ? 20 : 34 } });
  // Bild + Kontaktschatten + Spiegelung zusammensetzen, bevor zeitlich geglättet wird
  const mComp = pass(`uniform sampler2D t,tA,tS;uniform vec2 ap;void main(){vec4 c4=texture2D(t,u);vec3 c=c4.rgb;
      #if SP==1
      {vec4 s=texture2D(tS,u)*2.;s+=texture2D(tS,u+vec2(0.,ap.y*1.2))+texture2D(tS,u-vec2(0.,ap.y*1.2))+texture2D(tS,u+vec2(ap.x*.8,0.))+texture2D(tS,u-vec2(ap.x*.8,0.));s/=6.;c=mix(c,s.rgb,clamp(s.a,0.,1.));}
      #endif
      #if AO==1
      vec4 m=texture2D(tA,u);float a=0.,w=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec4 s=texture2D(tA,u+vec2(float(i),float(j))*ap*1.35);float k=exp(-abs(s.y-m.y)*(9./(1.+m.y*.35)));a+=s.x*k;w+=k;}
      a/=w;float lum=dot(c,vec3(.3,.5,.2));c*=mix(a*a,1.,smoothstep(1.2,3.,lum)*.6);c+=c*vec3(.05,.03,-.02)*(1.-a);
      #endif
      gl_FragColor=vec4(min(c,vec3(60.)),1.);}`, { t: null, tA: null, tS: null, ap: S.clone() }, { defines: { AO: 1, SP: 1 } });
  // Zeitliche Kantenglättung: Vorbild über die Tiefe zurückrechnen, auf die Nachbarschaft begrenzen, einmischen
  const mTaa = pass(DEPTH + `uniform sampler2D t,tH;uniform vec2 px,jit;uniform mat4 M;uniform float neu;
    vec3 Y(vec3 c){c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}
    vec3 Z(vec3 y){vec3 c=vec3(y.x+y.y-y.z,y.x+y.z,y.x-y.y-y.z);return max(c,0.)/max(1.-max(c.r,max(c.g,c.b)),.004);}
    vec3 alt(vec2 v){vec2 s=v/px,c=floor(s-.5)+.5,f=s-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)*px,b=(c+w2/w)*px,d=(c+2.)*px;
      vec3 r=Y(texture2D(tH,vec2(b.x,a.y)).rgb)*w.x*w0.y+Y(texture2D(tH,vec2(a.x,b.y)).rgb)*w0.x*w.y+Y(texture2D(tH,b).rgb)*w.x*w.y+Y(texture2D(tH,vec2(d.x,b.y)).rgb)*w3.x*w.y+Y(texture2D(tH,vec2(b.x,d.y)).rgb)*w.x*w3.y;return r/(w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y);}
    void main(){vec3 c=Y(texture2D(t,u).rgb);if(neu>.5){gl_FragColor=vec4(Z(c),1.);return;}
      vec3 m=c,q=c*c,lo=c,hi=c;vec2 best=u;float dm=texture2D(tD,u).x;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){if(i==0&&j==0)continue;vec2 o=u+vec2(float(i),float(j))*px;vec3 s=Y(texture2D(t,o).rgb);m+=s;q+=s*s;if(i*j==0){lo=min(lo,s);hi=max(hi,s);}float d=texture2D(tD,o).x;if(d<dm){dm=d;best=o;}}
      m/=9.;vec3 sg=sqrt(max(q/9.-m*m,0.));vec4 h=M*vec4(pos(best),1.);vec2 v=h.xy/h.w*.5+.5+(u-best);
      if(h.w<=0.||v.x<0.||v.y<0.||v.x>1.||v.y>1.){gl_FragColor=vec4(Z(c),1.);return;}
      vec3 p=alt(v),e=sg*1.15+.002,d=(p-m)/e;float k=max(abs(d.x),max(abs(d.y),abs(d.z)));if(k>1.)p=m+(p-m)/k;
      float sp=length((v-u)/px),a=mix(.075,.16,clamp(sp*.06,0.,1.));gl_FragColor=vec4(Z(mix(p,c,a)),1.);}`, { t: null, tH: null, tD: null, iP: new THREE.Matrix4(), cW: new THREE.Matrix4(), cY: 2, px: S.clone(), jit: S.clone(), M: new THREE.Matrix4(), neu: 1 });
  const mOut = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: Object.fromEntries(Object.entries({ t: null, tB: null, tR: null, ap: S.clone(), bl: .5, sc: new THREE.Color(), n: 0, time: 0, hurt: 0, wet: 0, look: 0, sharp: 0 }).map(([k, v]) => [k, { value: v }])),
    fragmentShader: HEAD + `uniform sampler2D t,tB,tR;uniform vec2 ap;uniform float bl,n,time,hurt,wet,look,sharp;uniform vec3 sc;
    void main(){vec3 c=texture2D(t,u).rgb;
      if(sharp>0.){vec3 a=texture2D(t,u+vec2(ap.x,0.)).rgb,b=texture2D(t,u-vec2(ap.x,0.)).rgb,d=texture2D(t,u+vec2(0.,ap.y)).rgb,e=texture2D(t,u-vec2(0.,ap.y)).rgb,lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));c=clamp(c+(c*4.-a-b-d-e)*sharp,lo,hi);}
      vec3 b=texture2D(tB,u).rgb;c+=b*bl;c+=sc*texture2D(tR,u).r;
      vec2 q=u-.5;c*=1.-dot(q,q)*mix(.42,.62,n);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      float l=dot(gl_FragColor.rgb,vec3(.3,.55,.15));gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,1.04-.06*wet);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*mix(vec3(.93,.99,1.09),vec3(1.05,1.005,.94),smoothstep(.03,.55,l)),.75);
      if(look>.5){float y=dot(gl_FragColor.rgb,vec3(.3,.59,.11));vec3 o=gl_FragColor.rgb;if(look<1.5)o=o*vec3(1.10,1.01,.84)+vec3(.012,.004,0.);else if(look<2.5)o=mix(vec3(y),o,.82)*vec3(.88,1.,1.16);else if(look<3.5)o=vec3(smoothstep(-.02,.82,y)*.95);else if(look<4.5)o=mix(vec3(y),o,.72)*vec3(1.06,.99,.88)*.9+vec3(.034,.026,.03);else o=mix(vec3(y),o,1.35)*mix(vec3(.72,.92,1.32),vec3(1.28,.88,1.06),smoothstep(.02,.5,y));gl_FragColor.rgb=max(o,0.);}
      gl_FragColor.r+=hurt*dot(q,q)*.9;
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;}` });
  const draw = (m, t) => { quad.material = m; ren.setRenderTarget(t); ren.render(flat, oc); };
  function free() { main?.dispose(); main?.depthTexture?.dispose(); comp?.dispose(); hist.forEach(m => m.dispose()); hist = []; frisch = true; ao?.dispose(); spi?.dispose(); rays?.dispose(); mips.forEach(m => m.dispose()); main = null; mips = []; }
  function size() {
    ren.getDrawingBufferSize(S); if (main && S.x === w && S.y === h) return; free(); w = S.x; h = S.y;
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: touch ? 0 : 2, depthTexture: dt, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    comp = new THREE.WebGLRenderTarget(w, h, half); hist = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, half));
    ao = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...half, minFilter: THREE.NearestFilter, magFilter: THREE.LinearFilter }); rays = new THREE.WebGLRenderTarget(w >> 2, h >> 2, half); spi = new THREE.WebGLRenderTarget(w >> 1, h >> 1, half);
    for (let i = 1, a = w, b = h; i < (touch ? 6 : 7); i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); mips.push(new THREE.WebGLRenderTarget(a, b, half)); }
  }
  // Spiegelbild für Lack und Scheiben: Himmel, Boden, grobe Häuserzeile
  const pm = new THREE.PMREMGenerator(ren), es = new THREE.Scene(), city = new THREE.Group(); let env = null, envKey = '';
  const eg = new THREE.MeshBasicMaterial({ color: 0x55565a }), eb = new THREE.MeshBasicMaterial({ color: 0x6a5a50 }), dome = new THREE.Mesh(sky.geometry, sky.material); { const g = new THREE.Mesh(new THREE.CircleGeometry(600, 24).rotateX(-Math.PI / 2), eg); g.position.y = -1.4; es.add(dome, g, city); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, b = new THREE.Mesh(new THREE.BoxGeometry(9, 5 + (i * 7 % 6), 9), eb); b.position.set(Math.cos(a) * 34, 1, Math.sin(a) * 34); b.rotation.y = -a; city.add(b); } }
  function reflect(scene, key, ground, night) { if (key === envKey) return; envKey = key; eg.color.copy(ground).multiplyScalar(.55); eb.color.copy(ground).multiplyScalar(.42); const fc = dome.frustumCulled; dome.frustumCulled = false; const t = pm.fromScene(es, 0, .1, 2000); dome.frustumCulled = fc; env?.dispose(); env = t; scene.environment = t.texture; scene.environmentIntensity = 1.05 - night * .35; }
  const sp = new THREE.Vector3(), HAL = [[.5, .333], [.25, .667], [.75, .111], [.125, .444], [.625, .778], [.375, .222], [.875, .556], [.0625, .889]], prevVP = new THREE.Matrix4(), curW = new THREE.Matrix4(), vp = new THREE.Matrix4(), mm = new THREE.Matrix4(), pp = new THREE.Vector3(), letzt = new THREE.Vector3(1e9, 0, 0); let fov0 = 60;
  return {
    set level(v) { level = v; frisch = true; if (!v) free(); }, get level() { return level; }, reflect,
    render(scene, go, o) {
      if (!level) { ren.setRenderTarget(null); go(); return; }
      size(); bild = (bild + 1) % 64; const J = HAL[bild % 8], P0 = cam.projectionMatrix.elements, j8 = P0[8], j9 = P0[9]; o.raster?.(bild, w, h); vp.copy(cam.projectionMatrix); P0[8] += (J[0] - .5) * 2 / w; P0[9] += (J[1] - .5) * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); ren.setRenderTarget(main); go(); const D = main.depthTexture, au = ren.shadowMap.autoUpdate, nu = ren.shadowMap.needsUpdate; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = false;
      const A = level > 1; mComp.defines.AO !== +A && (mComp.defines.AO = +A, mComp.needsUpdate = true);
      const cY = Math.max(.3, cam.position.y); const R = A && o.spiegel; mComp.defines.SP !== +!!R && (mComp.defines.SP = +!!R, mComp.needsUpdate = true); for (const m of [mAO, mRay, mSpi, mTaa]) { m.uniforms.tD.value = D; m.uniforms.iP.value.copy(cam.projectionMatrixInverse); m.uniforms.cW.value.copy(cam.matrixWorld).setPosition(0, 0, 0); m.uniforms.cY.value = cY; }
      if (A) { mAO.uniforms.P.value.copy(cam.projectionMatrix); mAO.uniforms.px.value.set(1 / w, 1 / h); mAO.uniforms.jt.value.setScalar((bild % 32) * 5.588238); draw(mAO, ao); }
      if (R) { mSpi.uniforms.t.value = main.texture; mSpi.uniforms.P.value.copy(cam.projectionMatrix); mSpi.uniforms.cp.value.set(cam.position.x, cam.position.z); mSpi.uniforms.ti.value = o.t % 600; mSpi.uniforms.px.value.set(1 / w, 1 / h); draw(mSpi, spi); }
      { const c = mComp.uniforms; c.t.value = main.texture; c.tA.value = ao.texture; c.tS.value = spi.texture; c.ap.value.set(2 / w, 2 / h); draw(mComp, comp); }
      { curW.copy(cam.matrixWorld); curW.elements[13] += o.h || 0; const t = mTaa.uniforms; pp.setFromMatrixPosition(curW); const weit = pp.distanceTo(letzt) > 6 || Math.abs(cam.fov - fov0) > 4; letzt.copy(pp); fov0 = cam.fov; t.neu.value = frisch || weit ? 1 : 0; frisch = false; t.t.value = comp.texture; t.tH.value = hist[hi].texture; t.px.value.set(1 / w, 1 / h); t.M.value.copy(prevVP).multiply(curW); hi ^= 1; draw(mTaa, hist[hi]); prevVP.copy(vp).multiply(mm.copy(curW).invert()); }
      const fertig = hist[hi].texture; P0[8] = j8; P0[9] = j9; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      mBright.uniforms.t.value = fertig; mBright.uniforms.px.value.set(1 / w, 1 / h); draw(mBright, mips[0]);
      for (let i = 1; i < mips.length; i++) { mDown.uniforms.t.value = mips[i - 1].texture; mDown.uniforms.px.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); draw(mDown, mips[i]); }
      const ac = ren.autoClear; ren.autoClear = false; for (let i = mips.length - 1; i > 0; i--) { mUp.uniforms.t.value = mips[i].texture; mUp.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); mUp.uniforms.k.value = .72; draw(mUp, mips[i - 1]); } ren.autoClear = ac;
      sp.copy(o.sun).multiplyScalar(500).add(cam.position).project(cam); const front = sp.z < 1 && Math.abs(sp.x) < 1.7 && Math.abs(sp.y) < 1.7, k = front && o.night < .9 ? (1 - o.night) * (1 - o.cloud) * Math.max(0, 1 - Math.max(Math.abs(sp.x), Math.abs(sp.y), .8) * 1.1 + .88) : 0;
      mRay.uniforms.s.value.set(sp.x * .5 + .5, sp.y * .5 + .5); mRay.uniforms.k.value = Math.min(1, k); draw(mRay, rays);
      const q = mOut.uniforms; q.t.value = fertig; q.sharp.value = .16; q.tB.value = mips[0].texture; q.tR.value = rays.texture; q.ap.value.set(1 / w, 1 / h); q.bl.value = .26 + o.night * .34; q.sc.value.copy(o.color).multiplyScalar(.62); q.n.value = o.night; q.time.value = o.t % 10 * 60 | 0; q.hurt.value = o.hurt || 0; q.wet.value = o.wet || 0; q.look.value = o.look || 0; draw(mOut, null);
      ren.shadowMap.autoUpdate = au; ren.shadowMap.needsUpdate = nu;
    }
  };
}
