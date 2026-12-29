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
  let main = null, ao, mips = [], rays, level = 0, w = 0, h = 0; const S = new THREE.Vector2();
  const mAO = pass(DEPTH + `uniform vec2 px;uniform mat4 P;
    float hs(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
    void main(){vec3 p=pos(u);float z=-p.z;if(z>120.){gl_FragColor=vec4(1.,z,0.,1.);return;}
      vec3 a=pos(u+vec2(px.x,0.))-p,b=p-pos(u-vec2(px.x,0.)),c=pos(u+vec2(0.,px.y))-p,d=p-pos(u-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float rad=mix(.55,1.9,clamp(z/40.,0.,1.)),r0=hs(gl_FragCoord.xy)*6.2832,o=0.;vec2 sc=vec2(P[0][0],P[1][1])*.5*rad/z;sc=min(sc,vec2(.16));
      for(int i=0;i<N;i++){float k=(float(i)+.5)/float(N),t=r0+k*15.08;vec3 q=pos(u+vec2(cos(t),sin(t))*sc*sqrt(k))-p;float l=dot(q,q);o+=max(0.,dot(q,n)-.02-.0016*z)/(l+.06)*step(l,rad*rad*2.2);}
      float v=clamp(1.-o*rad*1.35/float(N),0.,1.);gl_FragColor=vec4(mix(v,1.,smoothstep(70.,120.,z)),z,0.,1.);}`, { tD: null, iP: new THREE.Matrix4(), cW: new THREE.Matrix4(), P: new THREE.Matrix4(), cY: 2, px: S.clone() }, { defines: { N: touch ? 7 : 12 } });
  const mBright = pass('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(float(i-(i/2)*2)-.5,float(i/2)-.5)*2.;vec3 s=min(texture2D(t,u+o*px).rgb,vec3(14.));c+=s/(1.+max(s.r,max(s.g,s.b))*.4);}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.62,1.25,l),1.);}', { t: null, px: S.clone() });
  const mDown = pass('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,u).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(float(i-(i/2)*2)-.5,float(i/2)-.5)*2.;c+=texture2D(t,u+o*px).rgb*.125+texture2D(t,u+o.yx*px*vec2(1.,-1.)*.5).rgb*.0625;}gl_FragColor=vec4(c,1.);}', { t: null, px: S.clone() });
  const mUp = pass('uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=texture2D(t,u).rgb*4.;c+=(texture2D(t,u+vec2(px.x,0.)).rgb+texture2D(t,u-vec2(px.x,0.)).rgb+texture2D(t,u+vec2(0.,px.y)).rgb+texture2D(t,u-vec2(0.,px.y)).rgb)*2.;c+=texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u-px*vec2(1.,-1.)).rgb;gl_FragColor=vec4(c/16.*k,1.);}', { t: null, px: S.clone(), k: 1 }, { blending: THREE.AdditiveBlending, transparent: true });
  const mRay = pass(DEPTH + 'uniform sampler2D t;uniform vec2 s;uniform float k;void main(){vec2 d=(s-u)/22.*.72,c=u+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float f=1.,o=0.;for(int i=0;i<22;i++){vec2 q=clamp(c,0.,1.);float sk=step(1.,texture2D(tD,q).x)*step(0.,(cW*vec4(ray(q),0.)).y);float g=1.-smoothstep(.0,.62,distance(q,s)*1.15);o+=sk*g*g*f;f*=.95;c+=d;}gl_FragColor=vec4(vec3(o/22.*k),1.);}', { t: null, tD: null, iP: new THREE.Matrix4(), cW: new THREE.Matrix4(), cY: 2, s: S.clone(), k: 0 });
  const mOut = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, defines: { AO: 1 }, uniforms: Object.fromEntries(Object.entries({ t: null, tA: null, tB: null, tR: null, ap: S.clone(), bl: .5, sc: new THREE.Color(), n: 0, time: 0, hurt: 0, wet: 0 }).map(([k, v]) => [k, { value: v }])),
    fragmentShader: HEAD + `uniform sampler2D t,tA,tB,tR;uniform vec2 ap;uniform float bl,n,time,hurt,wet;uniform vec3 sc;
    void main(){vec3 c=texture2D(t,u).rgb;
      #if AO==1
      vec4 m=texture2D(tA,u);float a=0.,w=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec4 s=texture2D(tA,u+vec2(float(i),float(j))*ap*1.35);float k=exp(-abs(s.y-m.y)*(9./(1.+m.y*.35)));a+=s.x*k;w+=k;}
      a/=w;float lum=dot(c,vec3(.3,.5,.2));c*=mix(a*a,1.,smoothstep(1.2,3.,lum)*.6);c+=c*vec3(.05,.03,-.02)*(1.-a);
      #endif
      vec3 b=texture2D(tB,u).rgb;c+=b*bl;c+=sc*texture2D(tR,u).r;
      vec2 q=u-.5;c*=1.-dot(q,q)*mix(.42,.62,n);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      float l=dot(gl_FragColor.rgb,vec3(.3,.55,.15));gl_FragColor.rgb=mix(vec3(l),gl_FragColor.rgb,1.04-.06*wet);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,gl_FragColor.rgb*mix(vec3(.93,.99,1.09),vec3(1.05,1.005,.94),smoothstep(.03,.55,l)),.75);
      gl_FragColor.r+=hurt*dot(q,q)*.9;
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;}` });
  const draw = (m, t) => { quad.material = m; ren.setRenderTarget(t); ren.render(flat, oc); };
  function free() { main?.dispose(); main?.depthTexture?.dispose(); ao?.dispose(); rays?.dispose(); mips.forEach(m => m.dispose()); main = null; mips = []; }
  function size() {
    ren.getDrawingBufferSize(S); if (main && S.x === w && S.y === h) return; free(); w = S.x; h = S.y;
    const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); main = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: touch ? 2 : 4, depthTexture: dt, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    ao = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...half, minFilter: THREE.NearestFilter, magFilter: THREE.LinearFilter }); rays = new THREE.WebGLRenderTarget(w >> 2, h >> 2, half);
    for (let i = 1, a = w, b = h; i < (touch ? 6 : 7); i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); mips.push(new THREE.WebGLRenderTarget(a, b, half)); }
  }
  // Spiegelbild für Lack und Scheiben: Himmel, Boden, grobe Häuserzeile
  const pm = new THREE.PMREMGenerator(ren), es = new THREE.Scene(), city = new THREE.Group(); let env = null, envKey = '';
  const eg = new THREE.MeshBasicMaterial({ color: 0x55565a }), eb = new THREE.MeshBasicMaterial({ color: 0x6a5a50 }), dome = new THREE.Mesh(sky.geometry, sky.material); { const g = new THREE.Mesh(new THREE.CircleGeometry(600, 24).rotateX(-Math.PI / 2), eg); g.position.y = -1.4; es.add(dome, g, city); for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, b = new THREE.Mesh(new THREE.BoxGeometry(9, 5 + (i * 7 % 6), 9), eb); b.position.set(Math.cos(a) * 34, 1, Math.sin(a) * 34); b.rotation.y = -a; city.add(b); } }
  function reflect(scene, key, ground, night) { if (key === envKey) return; envKey = key; eg.color.copy(ground).multiplyScalar(.55); eb.color.copy(ground).multiplyScalar(.42); const fc = dome.frustumCulled; dome.frustumCulled = false; const t = pm.fromScene(es, 0, .1, 2000); dome.frustumCulled = fc; env?.dispose(); env = t; scene.environment = t.texture; scene.environmentIntensity = 1.05 - night * .35; }
  const sp = new THREE.Vector3();
  return {
    set level(v) { level = v; if (!v) free(); }, get level() { return level; }, reflect,
    render(scene, go, o) {
      if (!level) { ren.setRenderTarget(null); go(); return; }
      size(); ren.setRenderTarget(main); go(); const D = main.depthTexture, au = ren.shadowMap.autoUpdate, nu = ren.shadowMap.needsUpdate; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = false;
      const A = level > 1; mOut.defines.AO !== +A && (mOut.defines.AO = +A, mOut.needsUpdate = true);
      const cY = Math.max(.3, cam.position.y); for (const m of [mAO, mRay]) { m.uniforms.tD.value = D; m.uniforms.iP.value.copy(cam.projectionMatrixInverse); m.uniforms.cW.value.copy(cam.matrixWorld).setPosition(0, 0, 0); m.uniforms.cY.value = cY; }
      if (A) { mAO.uniforms.P.value.copy(cam.projectionMatrix); mAO.uniforms.px.value.set(1 / w, 1 / h); draw(mAO, ao); }
      mBright.uniforms.t.value = main.texture; mBright.uniforms.px.value.set(1 / w, 1 / h); draw(mBright, mips[0]);
      for (let i = 1; i < mips.length; i++) { mDown.uniforms.t.value = mips[i - 1].texture; mDown.uniforms.px.value.set(1 / mips[i - 1].width, 1 / mips[i - 1].height); draw(mDown, mips[i]); }
      const ac = ren.autoClear; ren.autoClear = false; for (let i = mips.length - 1; i > 0; i--) { mUp.uniforms.t.value = mips[i].texture; mUp.uniforms.px.value.set(1 / mips[i].width, 1 / mips[i].height); mUp.uniforms.k.value = .72; draw(mUp, mips[i - 1]); } ren.autoClear = ac;
      sp.copy(o.sun).multiplyScalar(500).add(cam.position).project(cam); const front = sp.z < 1 && Math.abs(sp.x) < 1.7 && Math.abs(sp.y) < 1.7, k = front && o.night < .9 ? (1 - o.night) * (1 - o.cloud) * Math.max(0, 1 - Math.max(Math.abs(sp.x), Math.abs(sp.y), .8) * 1.1 + .88) : 0;
      mRay.uniforms.s.value.set(sp.x * .5 + .5, sp.y * .5 + .5); mRay.uniforms.k.value = Math.min(1, k); draw(mRay, rays);
      const q = mOut.uniforms; q.t.value = main.texture; q.tA.value = ao.texture; q.tB.value = mips[0].texture; q.tR.value = rays.texture; q.ap.value.set(2 / w, 2 / h); q.bl.value = .26 + o.night * .34; q.sc.value.copy(o.color).multiplyScalar(.62); q.n.value = o.night; q.time.value = o.t % 10 * 60 | 0; q.hurt.value = o.hurt || 0; q.wet.value = o.wet || 0; draw(mOut, null);
      ren.shadowMap.autoUpdate = au; ren.shadowMap.needsUpdate = nu;
    }
  };
}
