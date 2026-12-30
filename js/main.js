import { streifzug } from './streifzug.js';
import { corridor, safeSpeed } from './mobility.js';
import { loadTerrain, renderTerrain, foothold } from './terrain.js';
import { makeStimmung } from './stimmung.js';
import { makeOptik } from './optik.js';
import { drivetrain, driverCamera, navigate } from './drive.js';
import * as THREE from 'three';
import { buildWorld, pick, clamp, wrap, glowTex, inPoly } from './world.js';
import { makeCar, makeFigure, animFigure, SPECS, COLORS } from './models.js';
import * as snd from './audio.js';
import { makeStory } from './story.js';
import { makeExtra } from './extra.js';
import { makeRuhe } from './ruhe.js';
import { makeLeben } from './leben.js';
import { makeAlltag } from './alltag.js';
import { makeStabil, holen, ladefehler, abgestuerzt } from './stabil.js';
let story = null, extra = null, ruhe = null, leben = null;

const $ = s => document.querySelector(s), R = Math.random, hyp = Math.hypot;
const touch = matchMedia('(pointer:coarse)').matches; if (touch) document.body.classList.add('touch');
let store = {}; try { store = JSON.parse(localStorage.getItem('delmenhood') || '{}'); } catch { }
Object.assign(store, window.claude?.hot?.data || {});
const save = () => { store.cash = G.cash; store.wool = [...G.wool]; store.done = G.done; store.q = G.q0 ?? G.q; store.save?.(); try { localStorage.setItem('delmenhood', JSON.stringify(store)); } catch { } };
const G = { cash: store.cash || 0, wool: new Set(store.wool || []), done: store.done || 0, q: store.q ?? (touch ? 1 : 2), hp: 100, heat: 0, cool: 0, bust: 0, hour: 19.1, state: 'menu', t: 0, muted: false };

// ---------- Bühne
const ren = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: !touch, powerPreference: 'high-performance' }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .3, 1400);
ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.35;
scene.fog = new THREE.Fog(0x888888, 60, 700); scene.background = null;
const sun = new THREE.DirectionalLight(0xffffff, 2), hemi = new THREE.HemisphereLight(0xffffff, 0x555544, 1), head = new THREE.SpotLight(0xffeecc, 0, 66, .375, .88, .92);
sun.castShadow = true; sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; scene.add(sun, sun.target, hemi, head, head.target);
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, s: { value: new THREE.Vector3() }, g: { value: new THREE.Color() }, n: { value: 0 } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;
    uniform vec3 a,b,s,g;
    uniform float n;
    float h(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5453);}
    float cloudNoise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(h(vec3(i,0.)),h(vec3(i+vec2(1.,0.),0.)),f.x),
                 mix(h(vec3(i+vec2(0.,1.),0.)),h(vec3(i+1.,0.)),f.x),f.y);
    }
    void main(){
      vec3 v=normalize(d);
      float t=pow(clamp(v.y,0.,1.),.54);
      vec3 c=mix(b,a,t);
      float k=max(dot(v,normalize(s)),0.);
      c+=g*(pow(k,9.)*.30+pow(k,1300.)*6.);
      vec2 p=v.xz*2.7/max(.09,v.y+.12);
      float clouds=cloudNoise(p)*.53+cloudNoise(p*2.27)*.26+cloudNoise(p*4.79)*.14+cloudNoise(p*9.8)*.07;
      float cover=smoothstep(.47,.69,clouds)*smoothstep(.0,.13,v.y);
      vec3 edge=mix(b,vec3(1.,.96,.89),.55+.36*k);
      c=mix(c,edge*(.68+.46*clouds)*(1.-n*.91),cover*.84);
      vec3 q=floor(v*420.);c+=step(.9992,h(q))*smoothstep(.6,1.,n)*.6*step(.05,v.y);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
let stimmung = null; const optik = makeOptik(ren, cam, sky, touch); let hurtF = 0; sky.renderOrder = -30; sky.frustumCulled = false; scene.add(sky);
const K = [ // Stunde, Himmel oben, Horizont, Sonne, Stärke, Umgebung, Nacht
  [0, '#0a1228', '#28304a', '#8fa8e0', .5, .62, 1], [5, '#141f40', '#4a4560', '#8fa8e0', .5, .65, 1], [6.5, '#4a6a9c', '#f0b48a', '#ffb070', 1.7, .9, .4], [9, '#337ac5', '#c8dcea', '#fff0d8', 2.7, 1.3, 0], [16.5, '#337ac5', '#d2dde2', '#ffeccc', 2.8, 1.3, 0], [19, '#4b6397', '#ffb27a', '#ff9d58', 2.6, 1.28, .25], [20.5, '#2b3a66', '#b27a6c', '#ff9a6a', 1, .8, .8], [22, '#0d1630', '#30344e', '#8fa8e0', .5, .62, 1], [24, '#0a1228', '#28304a', '#8fa8e0', .5, .62, 1]].map(k => k.map((v, i) => i > 0 && i < 4 ? new THREE.Color(v) : v));
const c1 = new THREE.Color(), sunV = new THREE.Vector3(); let W, night = 0, far = 700;
function daylight() {
  const h = G.hour % 24; let i = 0; while (h > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = (h - a[0]) / (b[0] - a[0]), u = sky.material.uniforms, L = n => a[n] + (b[n] - a[n]) * t;
  u.a.value.copy(a[1]).lerp(b[1], t); u.b.value.copy(a[2]).lerp(b[2], t); sun.color.copy(a[3]).lerp(b[3], t); sun.intensity = L(4) * (1.42 - .42 * L(6)); hemi.intensity = L(5) * (1.30 + 1.57 * L(6)); night = L(6); u.n.value = night;
  const day = h > 5.6 && h < 21.2, p = day ? (h - 5.6) / 15.6 : ((h + 24 - 21.2) % 24) / 8.4; sunV.set(-Math.cos(p * Math.PI) * -1, Math.max(.16, Math.sin(p * Math.PI) * .80), .58).normalize(); sunV.x *= -1; u.s.value.copy(sunV); u.g.value.copy(sun.color).multiplyScalar(day ? 1 : .25);
  hemi.color.copy(u.a.value).lerp(c1.set('#ffffff'), .5 + .24 * (1 - night)); hemi.groundColor.copy(u.b.value).lerp(c1.set('#8f98a8'), .6).multiplyScalar(.75); scene.fog.color.copy(u.b.value); scene.fog.far = far; scene.fog.near = far * .075;
  extra?.light(night);
  if (W) { W.laeden.night(night); W.maerkte?.nacht(night); W.autohaus?.nacht(night); W.wegweiser?.nacht(night); W.wache?.nacht(night); W.neubau?.nacht(night); W.treff?.nacht(night); W.night.value = night; W.glowMat.opacity = night * .62; W.lampMat.color.set(night > .3 ? 0xffd9a0 : 0x8a8a85); for (const g of W.glows) g.visible = g.visible && night > .05; }
}
// Auflösung passt sich an, bevor eine ganze Grafikstufe wegfällt: rs = Anteil der vollen Schärfe
let rs = 1, rAvg = .0167, rT = 0, rUp = 0, rTry = 0; const schaerfe = () => ren.setPixelRatio(Math.max(.75, Math.min(devicePixelRatio, (touch ? [1, 1.25, 1.75] : [1, 1.5, 2])[G.q]) * (G.q0 === undefined ? rs : 1)));
function takt(raw) { rAvg += (raw - rAvg) * .06; rT += raw; if (rT < 1.1) return; if (rAvg > .0225 && rs > .56) { if (rUp) rTry++; rUp = 0; rs = Math.max(.55, rs * Math.max(.8, Math.sqrt(.018 / rAvg))); } else if (rAvg < .0179 && rs < 1 && rTry < 2 && rT > 10) { rUp = 1; rs = Math.min(1, rs * 1.14); } else return; rT = 0; schaerfe(); resize(); }
function quality() { const q = G.q; schaerfe(); sun.castShadow = q > 0; far = (touch ? [285, 430, 650] : [380, 560, 850])[q]; const s = q > 1 ? 2048 : 1024, d = q > 1 ? 75 : 48; if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } sun.shadow.mapSize.set(s, s); Object.assign(sun.shadow.camera, { left: -d, right: d, top: d, bottom: -d, near: 10, far: 420 }); sun.shadow.camera.updateProjectionMatrix(); optik.level = touch ? [0, 1, 2][q] : [1, 2, 2][q]; if (W) W.spiegel.value = optik.level > 1 ? 1 : 0; $('#pQ').textContent = 'Grafik: ' + ['sparsam', 'mittel', 'schön'][q]; resize(); }
function resize() { const w = innerWidth, h = innerHeight; ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 74 : 60; cam.updateProjectionMatrix(); const c = $('#map canvas'); c.width = w * Math.min(2, devicePixelRatio); c.height = h * Math.min(2, devicePixelRatio); }
addEventListener('resize', resize);

// ---------- Eingabe
const keys = {}, inp = { x: 0, y: 0, go: 0, br: 0, hb: 0 }, look = { yaw: 0, pitch: .28, idle: 9 };
const MAPK = { KeyC:'cockpit', KeyL:'limiter', KeyE: 'use', KeyF: 'use', Enter: 'use', KeyM: 'map', KeyR: 'radio', KeyP: 'pause', Escape: 'pause', KeyH: 'horn' };
addEventListener('keydown', e => { if (['INPUT','SELECT'].includes(e.target.tagName) && !(e.target.type==='range' && ['KeyP','Escape'].includes(e.code))) return; if (e.target.closest?.('button') && (e.code === 'Enter' || e.code === 'Space') && G.state !== 'play') return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (!e.repeat && !e.metaKey && !e.ctrlKey && MAPK[e.code]) act[MAPK[e.code]](); keys[e.code] = 1; });
addEventListener('keyup', e => keys[e.code] = 0); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });
{ const v = $('#view'), P = new Map(); v.addEventListener('pointerdown', e => { v.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); }); v.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; look.yaw -= (e.clientX - p[0]) * .006; look.pitch = clamp(look.pitch + (e.clientY - p[1]) * .004, .04, 1.2); look.idle = 0; p[0] = e.clientX; p[1] = e.clientY; }); for (const t of ['pointerup', 'pointercancel']) v.addEventListener(t, e => P.delete(e.pointerId)); }
{ const s = $('#stick'), k = s.firstElementChild; s.style.pointerEvents = 'auto'; s.style.touchAction = 'none'; let id = null; const mv = e => { const r = s.getBoundingClientRect(); let x = (e.clientX - r.left - 64) / 50, y = (e.clientY - r.top - 64) / 50; const l = Math.max(1, hyp(x, y)); x /= l; y /= l; inp.x = x; inp.y = -y; k.style.transform = `translate(${x * 40}px,${y * 40}px)`; }; s.addEventListener('pointerdown', e => { id = e.pointerId; s.setPointerCapture(id); mv(e); }); s.addEventListener('pointermove', e => e.pointerId === id && mv(e)); for (const t of ['pointerup', 'pointercancel']) s.addEventListener(t, () => { id = null; inp.x = inp.y = 0; k.style.transform = ''; }); }
for (const [i, k] of [['#bGo', 'go'], ['#bBr', 'br'], ['#bHb', 'hb']]) { const b = $(i); b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); inp[k] = 1; b.classList.add('on'); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => { inp[k] = 0; b.classList.remove('on'); }); }
addEventListener('contextmenu', e => e.preventDefault());

// ---------- Oberfläche
const show = (s, v) => { const e = $(s); if (e.hidden === v) e.hidden = !v; }, text = (s, v) => { const e = $(s); if (e.textContent !== v) e.textContent = v; };
let msgT = 0, tipT = 0; const msg = (a, b = '', t = 3) => { const e = $('#msg'); e.textContent = a; if (b) { const s = document.createElement('small'); s.textContent = b; e.append(s); } show('#msg', true); msgT = t; }, tip = (a, t = 5) => { text('#tip', a); show('#tip', true); tipT = t; };
const task = (a, b) => { show('#task', !!a); if (a) { text('#task b', a); text('#task span', b || ''); } };
const eur = n => Math.round(n).toLocaleString('de-DE') + ' €', pay = n => { if (n > 0) snd.cash(); G.cash = Math.max(0, G.cash + n); save(); };

// ---------- Fahrzeuge
const cars = [], peds = [], me = { x: 0, z: 0, y: 0, vy: 0, yaw: 0, v: 0, car: null, fig: null, down: 0, safe: 0 };
const fwd = c => [Math.sin(c.yaw), Math.cos(c.yaw)];
function addCar(type, x, z, yaw, o = {}) { const S = SPECS[type], c = { type, S, x, z, yaw, vx: 0, vz: 0, steer: 0, thr: 0, brk: 0, hb: 0, hp: 100, roll: 0, pit: 0, spin: 0, stuck: 0, color: type === 'polizei' ? '#d5dbe0' : type === 'bus' ? '#e8e6df' : pick(COLORS), ...o }; c.mesh = makeCar(type, c.color); c.mesh.position.set(x, 0, z); c.mesh.rotation.y = yaw; scene.add(c.mesh); W.levels.update(c); cars.push(c); return c; }
function dropCar(c) { scene.remove(c.mesh); const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); }
const speed = c => hyp(c.vx, c.vz);
function hurt(c, k) { if (k < 3) return; if (c.type === 'rad') { if (c === me.car && k > 6.5) { const vx = c.vx, vz = c.vz; me.x = c.x; me.z = c.z; me.car = null; c.driver = null; c.vx = c.vz = 0; me.fig.visible = true; me.down = 1.5; me.kx = vx * .6; me.kz = vz * .6; snd.crash(.25); harm(k * 1.2); tip('Abgestiegen. Unfreiwillig.', 2.5); } return; } c.hp -= (k - 3) * (c === me.car ? 1.5 : 2.2); const d = hyp(c.x - cam.position.x, c.z - cam.position.z); if (d < 70) snd.crash(clamp(k / 22, .05, 1) * (1 - d / 80)); if (c === me.car) { G.shake = Math.min(1, k / 16); if (k > 14) harm((k - 14) * 1.3); } }
function stepCar(c, dt) {
  const S = c.S, [fx, fz] = fwd(c), rx = -fz, rz = fx; let f = c.vx * fx + c.vz * fz, r = c.vx * rx + c.vz * rz; const dead = c.hp <= 0, thr = dead ? 0 : c.thr;
  const driving=c===me.car && motorCar(c) && !dead;
  if(driving){
    drivetrain(c,dt,W.wet.value,limiter);
    if(Math.abs(f)>.15 || c.thr) f-=9.81*(c.grade||0)*dt;
    if(f<-.1 && c.thr)f=Math.min(0,f+8*dt);
    else if(c.brk && f<=.1){
      c.reverseDelay=(c.reverseDelay||0)+dt;
      f=c.reverseDelay>.36?Math.max(-7,f-3.1*dt):0;
    }else{
      c.reverseDelay=0;
      f+=c.driveForce*dt*Math.max(0,1-(f/S.max)**2);
      if(c.braking)f=Math.max(0,f-c.braking*dt);
    }
    const drag=.14+.00095*f*f+(c.off?1.6:0)+(c.thr?0:.32)+(c.hb?5.5:0);
    f-=Math.sign(f)*Math.min(Math.abs(f),dt*drag);
  }else{
  if (thr) f += thr * S.acc * dt * (f < 0 ? 2.2 : Math.max(0, 1 - (f / S.max) ** 2)); if (c.brk) f = c.driver==='ai' ? Math.max(0,f-10*c.brk*dt) : f > .6 ? Math.max(0, f - 17 * c.brk * dt) : dead ? f : Math.max(-9, f - S.acc * .7 * c.brk * dt);
  f -= f * (.05 + (c.off ? .75 : 0)) * dt; if (!thr && !c.brk) f -= Math.sign(f) * Math.min(Math.abs(f), 1.6 * dt); if (c.hb) f -= Math.sign(f) * Math.min(Math.abs(f), 5.5 * dt);
  }
  const g = (c.hb ? 1.7 : S.grip * .95) * (driving ? c.grip : c.off ? .6 : 1); r *= Math.exp(-g * dt); const lock = driving ? .59/(1+(f/11.8)**2) : .62/(1+(f/15)**2*.9); let yr = f * Math.tan(c.steer * lock) / (S.l * .62); const lim = (c.hb ? 17 : driving ? 9*c.grip : 12.5) / Math.max(3, Math.abs(f)); yr = clamp(yr, -lim, lim); c.spin *= Math.exp(-4 * dt); c.yaw += (-yr + c.spin) * dt;
  if (Math.abs(r) > 3.2 && c === me.car && !c.off) { snd.skid(); if (R() < .6) puff(c.x - fx * S.l * .35, .25, c.z - fz * S.l * .35, 0xcccccc, .8); }
  c.vx = fx * f + rx * r; c.vz = fz * f + rz * r; const v = hyp(c.vx, c.vz), n = v > 22 ? 3 : v > 9 ? 2 : 1;
  if (v > .05 || c.nudge) for (let i = 0; i < n; i++) { c.x += c.vx * dt / n; c.z += c.vz * dt / n; walls(c); } c.nudge = 0;
  const b = W.b; if (c.x < b.x0 + 4 || c.x > b.x1 - 4 || c.z < b.z0 + 4 || c.z > b.z1 - 4) { c.x = clamp(c.x, b.x0 + 4, b.x1 - 4); c.z = clamp(c.z, b.z0 + 4, b.z1 - 4); c.vx *= .3; c.vz *= .3; if (c === me.car) edge(); }
  const longitudinal=clamp((f-(c.f??f))/dt,-11,9);
  c.f=f;
  const lateral=clamp(yr*f*.0055,-.085,.085);
  c.roll+=(lateral-c.roll)*(1-Math.exp(-dt*6.4));
  c.pit+=(-longitudinal*.0046-c.pit)*(1-Math.exp(-dt*7));
}
const edge = () => { if (!(G.edgeT > G.t)) { G.edgeT = G.t + 8; tip('Hier endet die Karte. Der Rest von Delmenhorst kommt später.', 4); } };
function walls(c) {
  const rad = c.S.w / 2 + .04, n = c.S.l > 8 ? 4 : 2;
  for (let i = 0; i < n; i++) { const [fx, fz] = fwd(c), o = (i / (n - 1) * 2 - 1) * (c.S.l / 2 - rad), p = { x: c.x + fx * o, z: c.z + fz * o, deck:c.deck }, sx = p.x, sz = p.z; let imp = 0; W.push(p, rad, (nx, nz) => { const vn = c.vx * nx + c.vz * nz; if (vn < 0) { c.vx -= nx * vn * 1.25; c.vz -= nz * vn * 1.25; c.vx *= .985; c.vz *= .985; imp = Math.max(imp, -vn); c.spin += clamp((nx * fz - nz * fx) * o * -vn * .06, -2, 2); } },c.lift||0); c.x += p.x - sx; c.z += p.z - sz; if (imp > 2) { hurt(c, imp); c.hit = G.t; } }
}
function carPairs() {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j], m = (a.S.l + b.S.l) / 2; if (Math.abs(a.x - b.x) > m || Math.abs(a.z - b.z) > m || Math.abs(a.lift-b.lift)>2.3) continue;
    const circ = c => { const n = c.S.l > 8 ? 5 : 3, r = c.S.w / 2 + .05, [fx, fz] = fwd(c); return Array.from({ length: n }, (_, k) => { const o = (k / (n - 1) * 2 - 1) * (c.S.l / 2 - r); return [c.x + fx * o, c.z + fz * o, r, o]; }); };
    let B = null; for (const p of circ(a)) for (const q of circ(b)) { const dx = q[0] - p[0], dz = q[1] - p[1], d = hyp(dx, dz) || .01, o = p[2] + q[2] - d; if (o > 0 && (!B || o > B.o)) B = { o, nx: dx / d, nz: dz / d, pa: p[3], pb: q[3] }; } if (!B) continue;
    const { o, nx, nz } = B, ma = a.S.m, mb = b.S.m, s = ma + mb; a.x -= nx * o * mb / s; a.z -= nz * o * mb / s; b.x += nx * o * ma / s; b.z += nz * o * ma / s; a.nudge = b.nudge = 1;
    const vn = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (vn < 0) { const J = -vn * 1.25 / s; a.vx -= nx * J * mb; a.vz -= nz * J * mb; b.vx += nx * J * ma; b.vz += nz * J * ma; const fa = fwd(a), fb = fwd(b); a.spin += clamp(-(nx * fa[1] - nz * fa[0]) * B.pa * -vn * .05, -2, 2); b.spin += clamp((nx * fb[1] - nz * fb[0]) * B.pb * -vn * .05, -2, 2); if (-vn > 2) { hurt(a, -vn); hurt(b, -vn); if (-vn > 4) { a.hit = b.hit = G.t; } const o2 = a === me.car ? b : b === me.car ? a : null; if (o2 && -vn > 5) { if (o2.type === 'polizei') crime(1, 'Streifenwagen gerammt', 6); else if (o2.driver === 'ai' && -vn > 11) crime(1, 'Unfallflucht', 12); } } }
  }
}
function poseCar(c, dt) {
  const m = c.mesh, u = m.userData; m.visible = !(c===me.car && cockpit && motorCar(c)) && hyp(c.x - cam.position.x, c.z - cam.position.z) < far; m.position.set(c.x, c.lift, c.z); if(!c.deck) foothold(c,W.height); m.rotation.set(-Math.atan(c.grade),c.yaw,Math.atan(c.bank),'YXZ'); u.body.rotation.z = c.roll; u.body.rotation.x = c.pit; for (const w of u.wheels) { w.q.rotation.x += (c.f || 0) / u.wh * dt; if (w.front) w.h.rotation.y = -c.steer * .5; }
  if (u.lamps && m.visible) {
    const braking = c.standing || c.brk || c.hb || (c===me.car && c.braking>.45);
    u.lamps.geometry = u.lights[c.f<-.2 ? 2 : braking ? 1 : 0];
  }
  if (u.blue) { const on = c.driver === 'cop' && G.heat > 0, k = Math.floor(G.t * 5) % 2; u.blue.forEach((b, i) => b.material.color.set(on && i === k ? 0x5a9bff : 0x0a2a6a)); }
  if (c.hp < 35 && R() < (c.hp <= 0 ? .5 : .15) && m.visible) { const f = fwd(c); puff(c.x + f[0] * c.S.l * .36, 1, c.z + f[1] * c.S.l * .36, c.hp <= 0 ? 0x2a2a2a : 0x888888, 1.4); }
}

// ---------- Rauch
const puffs = [], puffT = glowTex(); function puff(x, y, z, col, s) { let p = puffs.find(q => q.l <= 0); if (!p) { if (puffs.length > 50) return; p = { m: new THREE.Sprite(new THREE.SpriteMaterial({ map: puffT, transparent: true, depthWrite: false })) }; scene.add(p.m); puffs.push(p); } p.l = 1; p.s = s; p.m.position.set(x, y, z); p.m.material.color.set(col); p.m.visible = true; }
const stepPuffs = dt => { for (const p of puffs) if (p.l > 0) { p.l -= dt * .9; p.m.position.y += dt * 1.1; p.m.scale.setScalar(p.s * (2 - p.l) * 1.3); p.m.material.opacity = Math.max(0, p.l) * .45; if (p.l <= 0) p.m.visible = false; } };

// ---------- KI folgt dem Straßennetz
function extend(f, adj, min, ok) { while (f.path.length - f.i < min) { const u = f.path.at(-1), v = f.path.at(-2); let o = adj[u].filter(e => e.to !== v && ok(e)); if (!o.length) o = adj[u].filter(e => e.to === v); if (!o.length) o = adj[u]; if (!o.length) return false; if (o.length > 1 && v !== undefined && R() < .55) { const N = W.nodes, a = Math.atan2(N[u].x - N[v].x, N[u].z - N[v].z); o = [o.reduce((p, e) => { const d = Math.abs(wrap(Math.atan2(N[e.to].x - N[u].x, N[e.to].z - N[u].z) - a)); return !p || d < p.d ? { e, d } : p; }, null).e]; } f.path.push(pick(o).to); } if (f.i > 6) { f.path.splice(0, f.i - 2); f.i = 2; } return true; }
function follow(f, x, z, ahead, adj, lane) { // Zielpunkt auf der Spur
  const N = W.nodes; let a, b, dx, dz, l, s; for (; ;) { a = N[f.path[f.i]]; b = N[f.path[f.i + 1]]; if (!b) return null; dx = b.x - a.x; dz = b.z - a.z; l = hyp(dx, dz) || .01; s = ((x - a.x) * dx + (z - a.z) * dz) / l; if (s > l - .5 && f.i + 2 < f.path.length) f.i++; else break; }
  s = clamp(s, 0, l) + ahead; let i = f.i; while (s > l && i + 2 < f.path.length) { s -= l; i++; a = N[f.path[i]]; b = N[f.path[i + 1]]; dx = b.x - a.x; dz = b.z - a.z; l = hyp(dx, dz) || .01; } s = Math.min(s, l);
  const e = adj[f.path[i]].find(e => e.to === f.path[i + 1]) || { w: 5, c: 2 }, o = lane(e); return { x: a.x + dx / l * s - dz / l * o, z: a.z + dz / l * s + dx / l * o, e };
}
const laneCar = e => e.o ? (e.w>=6.1 ? e.w*.24 : 0) : Math.min(2.4, e.w * .25);
function steerTo(c, tx, tz) { const d = wrap(Math.atan2(tx - c.x, tz - c.z) - c.yaw), t = clamp(-d * 2.1, -1, 1); c.steer += clamp(t - c.steer, -.14, .14); return Math.abs(d); }
function driveAI(c, dt) {
  if (c.hp <= 0) { c.thr = 0; c.brk = 1; if (speed(c) < .5) c.brk = 0; return; } if (c.hit && G.t - c.hit < 1.6) { c.thr = 0; c.brk = .5 * (c.f > 1); return; }
  if (!extend(c.fo, W.adj, 9, e => e.c <= 3)) { c.gone = 1; return; } const v = Math.abs(c.f || 0), T = follow(c.fo, c.x, c.z, 4.5 + v * .55, W.adj, laneCar); if (!T) return; const d = steerTo(c, T.x, T.z);
  let want = T.e.fast ? 24 : T.e.c <= 1 ? 13.5 : T.e.c === 2 ? 9 : 5;
  if(T.e.limit)want=Math.min(want,T.e.limit/3.6);
  c.pace ??= .89+R()*.11;
  want*=c.pace*(c.type==='bus'?.86:1)*(1-W.wet.value*.1);
  want*=1-Math.min(.72,d*1.15);
  const stop=W.stopDistance(c,G.t);
  if(stop<45)want=Math.min(want,Math.sqrt(6.6*Math.max(0,stop-3.3-c.S.l/2)));
  want=safeSpeed(c,cars,peds,me,v,want,W.wet.value);
  const waiting=want<.5 || stop<12;
  c.stuck = !waiting && v<.4 ? c.stuck+dt : Math.max(0,c.stuck-dt*2);
  if(c.stuck>14 && hyp(c.x-me.x,c.z-me.z)>70 && !inView(c.x,c.z))c.gone=1;
  // Leistungsanforderung gleitend nachführen. Bremslicht bleibt im Stand an.
  const gas=clamp((want-v)*.34+(.04*v+1.6)/c.S.acc,0,.83);
  c.thr+=((want<.2?0:gas)-c.thr)*(1-Math.exp(-dt*5));
  c.brk=v>want+.15?clamp((v-want)*.22,.07,.94):0;
  if(c.brk)c.thr=0;
  c.standing=waiting && v<.5;

}
const inView = (x, z) => { const a = x - cam.position.x, b = z - cam.position.z, d = new THREE.Vector3(); cam.getWorldDirection(d); return (a * d.x + b * d.z) / (hyp(a, b) || 1) > .45; };
function spawnRoad(r0, r1, maxC, hide = true) {
  const local=W.nearNodes(me.x,me.z,r1);
  if(!local.length)return;
  for (let k = 0; k < 40; k++) { const i = pick(local), n = W.nodes[i], d = hyp(n.x - me.x, n.z - me.z); if (d < r0 || d > r1 || (hide && d < 170 && inView(n.x, n.z))) continue; const e = pick(W.adj[i].filter(e => e.c <= maxC && e.len > 3)); if (!e) continue; const m = W.nodes[e.to], dx = (m.x - n.x) / e.len, dz = (m.z - n.z) / e.len, o = laneCar(e), x = n.x - dz * o, z = n.z + dx * o; if (cars.some(c => hyp(c.x - x, c.z - z) < 13)) continue; return { x, z, yaw: Math.atan2(dx, dz), fo: { path: [i, e.to], i: 0 } }; } return null; }
const LIM = () => [{ c: 9, p: 7, k: 6 }, { c: 13, p: 10, k: 8 }, { c: 24, p: 18, k: 14 }][G.q];
let popT = 0, parkSpots = [];
function populate(dt) {
  popT -= dt; if (popT > 0) return; popT = .25; const L = LIM(), R1 = Math.min(330, far * .75);
  for (const c of [...cars]) if (c !== me.car && !c.keep) { const d = hyp(c.x - me.x, c.z - me.z); if (c.gone || d > R1 + 60 + (c.driver === 'cop' ? 200 : 0) || (c.hp <= 0 && d > 90) || (c.spot && d > 190)) { if (c.spot) c.spot.used = 0; dropCar(c); } }
  if(G.fresh>0)G.fresh--;
  if(me.car && !me.car.trafficStarted){
    me.car.trafficStarted=true;
    for(const model of ['kombi','klein','limo','bulli']){
      const spot=corridor(W,me,cars,R1,true);
      if(!spot)break;
      const {x,z,yaw,fo,v}=spot;
      addCar(model,x,z,yaw,{driver:'ai',fo,vx:Math.sin(yaw)*v,vz:Math.cos(yaw)*v});
    }
  }
  if (cars.filter(c => c.driver === 'ai').length < L.c) { const s = (R()<.52 && corridor(W,me,cars,R1,false)) || spawnRoad(95,R1,3,true);
    if(s) addCar(R() < .05 ? 'bus' : pick(['klein', 'klein', 'kombi', 'kombi', 'limo', 'limo', 'bulli', 'sport']), s.x, s.z, s.yaw, {driver:'ai',fo:s.fo,vx:Math.sin(s.yaw)*(s.v||0),vz:Math.cos(s.yaw)*(s.v||0)}); }
  if (cars.filter(c => c.spot).length < L.k) { const s = parkSpots.find(s => !s.used && hyp(s.x - me.x, s.z - me.z) < 130 && (hyp(s.x - me.x, s.z - me.z) > 70 || !inView(s.x, s.z) || G.fresh > 0) && !cars.some(c => hyp(c.x - s.x, c.z - s.z) < 6)); if (s) { s.used = 1; addCar(s.type, s.x, s.z, s.yaw, { spot: s, color: s.color }); } }
  for (const p of [...peds]) if (hyp(p.x - me.x, p.z - me.z) > 150) { scene.remove(p.fig); peds.splice(peds.indexOf(p), 1); }
  if (peds.length < L.p) for (let k = 0; k < 15; k++) { const i = Math.random() * W.nodes.length | 0, n = W.nodes[i], d = hyp(n.x - me.x, n.z - me.z); if (d > 120 || d < 18 || (d < 70 && inView(n.x, n.z) && !(G.fresh > 0)) || !W.walk[i].length) continue; addPed(n.x, n.z, i); break; }
}
function addPed(x, z, i) { if(!W.walk[i]?.length)i=W.nearest(x,z,W.cop); const e = pick(W.walk[i]), p = { x, z, yaw: 0, v: 1.2 + R() * .5, side: R() < .5 ? 1 : -1, fo: { path: [i, e.to], i: 0 }, down: 0, run: 0, fig: makeFigure() }; const t = follow(p.fo, x, z, .5, W.walk, e => (e.c <= 2 ? e.w / 2 + 1.1 : e.w * .25) * p.side); if (t) { p.x = t.x; p.z = t.z; } scene.add(p.fig); peds.push(p); return p; }
function stepPeds(dt) {
  for (const p of peds) {
    if (p.talk > 0) { p.talk -= dt; p.cv = 0; }
    else if (p.down > 0) { p.down -= dt; p.x += p.kx * dt; p.z += p.kz * dt; p.kx *= Math.exp(-3 * dt); p.kz *= Math.exp(-3 * dt); W.push(p, .3); if (p.down <= 0) p.run = 7; }
    else {
      extend(p.fo, W.walk, 5, e => e.c !== 4 || R() < .3); const t = follow(p.fo, p.x, p.z, 2.5, W.walk, e => (e.c <= 2 ? e.w / 2 + 1.1 : e.w * .25) * p.side); let tx = t ? t.x : p.x, tz = t ? t.z : p.z, v = p.v; if (p.run > 0) { p.run -= dt; v = 4.6; }
      for (const c of cars) { const s = speed(c); if (s < 4) continue; const dx = p.x - c.x, dz = p.z - c.z, d = hyp(dx, dz); if (d < 5 + s * .5 && (dx * c.vx + dz * c.vz) / (d * s) > .75) { const q = Math.sign(dx * -c.vz + dz * c.vx) || 1; tx = p.x - c.vz / s * q * 3; tz = p.z + c.vx / s * q * 3; v = 5; if (p.run < .5 && c === me.car && d < 14) snd.scream(.7); p.run = Math.max(p.run, 1.5); } }
      const a = Math.atan2(tx - p.x, tz - p.z); p.yaw += wrap(a - p.yaw) * Math.min(1, dt * 7); p.x += Math.sin(p.yaw) * v * dt; p.z += Math.cos(p.yaw) * v * dt; W.push(p, .3); p.cv = v;
      for (const c of cars) { const s = speed(c), [fx, fz] = fwd(c), dx = p.x - c.x, dz = p.z - c.z, l = dx * fx + dz * fz, q = dx * -fz + dz * fx; if (Math.abs(c.lift-(p.lift||0))<2.3 && Math.abs(l) < c.S.l / 2 + .3 && Math.abs(q) < c.S.w / 2 + .3) { if (s > 3) { p.down = 3.5; p.kx = c.vx * .8; p.kz = c.vz * .8; if (c === me.car) { snd.crash(.12); snd.scream(1); crime(1, 'Fußgänger angefahren', 5); } } else { p.x += -fz * Math.sign(q) * .1; p.z += fx * Math.sign(q) * .1; } } }
    }
    W.levels.update(p); p.fig.position.set(p.x, p.lift, p.z); p.fig.rotation.y = p.yaw; animFigure(p.fig, p.down > 0 ? 0 : p.cv || 0, dt, p.down > 0);
  }
}

// ---------- Fahndung
let lastCrime = {}; function crime(n, why, cd = 4) { if (G.ruhe || story?.S.foes.some(f => f.hp > 0)) return; if ((lastCrime[why] || -99) > G.t - cd || G.state !== 'play') return; lastCrime[why] = G.t; G.heat = Math.min(5, G.heat + n); G.cool = 0; G.top = Math.max(G.top || 0, G.heat); tip(why + '. Die Polizei sucht dich.', 3); }
let copT = 0; function police(dt) {
  const cops = cars.filter(c => c.driver === 'cop'); let near = 1e9; for (const c of cops) if (c.hp > 0) near = Math.min(near, hyp(c.x - me.x, c.z - me.z)); snd.siren(G.heat ? near : 1e9);
  if (!G.heat) { G.bust = 0; for (const c of cops) { c.driver = 'ai'; const i = W.nearest(c.x, c.z), e = W.adj[i].find(e => e.c <= 3); if (e) c.fo = { path: [i, e.to], i: 0 }; else c.gone = 1; } return; }
  copT -= dt; if (cops.filter(c => c.hp > 0).length < [0, 1, 2, 3, 5, 6][G.heat] && copT <= 0) { copT = 2.2; const s = spawnRoad(90, 230, 3); if (s) addCar('polizei', s.x, s.z, s.yaw, { driver: 'cop', fo: s.fo, rt: 0 }); }
  const P = me.car || me, slow = me.car ? speed(me.car) < 2.2 : true; G.cool = near > 105 ? G.cool + dt : Math.max(0, G.cool - dt * 2); if (G.cool > 11) { G.heat--; G.cool = 0; if (!G.heat) { tip('Abgehängt.', 3); snd.jingle(true); } }
  if (near < (me.car ? 7.5 : 4.5) && slow && !me.safe) { G.bust += dt; if (G.bust > 2.4) return out('ERWISCHT'); } else G.bust = Math.max(0, G.bust - dt);
  for (const c of cops) {
    if (c.hp <= 0) { c.thr = 0; c.brk = +(c.f > .5); continue; } const d = hyp(P.x - c.x, P.z - c.z), v = Math.abs(c.f || 0); c.rt -= dt; let tx = P.x + (P.vx || 0) * Math.min(1, d / 30), tz = P.z + (P.vz || 0) * Math.min(1, d / 30), want = 17 + G.heat * 4;
    const sees = d < 45 && W.ray(c.x, c.z, P.x, P.z, 1) > .98; if (!sees) { if (c.rt <= 0 || !c.pt) { c.rt = 1.6 + R(); const r = W.route(W.nearest(c.x, c.z, W.cop), W.nearest(P.x, P.z, W.cop), W.walk, 5); c.pt = r && r.length > 1 ? { path: r, i: 0 } : null; } if (c.pt) { const t = follow(c.pt, c.x, c.z, 5 + v * .5, W.walk, () => .4); if (t) { tx = t.x; tz = t.z; } } } else c.pt = null;
    if (c.back > 0) { c.back -= dt; c.thr = 0; c.brk = 1; c.steer = c.bs; continue; } const a = steerTo(c, tx, tz); want *= 1 - Math.min(.8, a * .85); if (d < 13 && slow) want = d < 6 ? 0 : 4; c.thr = v < want ? 1 : 0; c.brk = v > want + 3 && c.f > 1 ? .8 : 0; c.off = 0;
    c.stuck = v < 1 && want > 2 ? c.stuck + dt : 0; if (c.stuck > 1.1) { c.back = 1.1; c.bs = R() < .5 ? 1 : -1; c.stuck = 0; } if (d > 380) c.gone = 1;
  }
}
function harm(n) { if (me.safe > 0 || G.ruhe) return; snd.ouch(); if (G.armor > 0) { const a = Math.min(G.armor, n * .75); G.armor -= a; n -= a; } G.hp -= n; G.hurtT = G.t; if (G.hp <= 0) out('ZERLEGT'); }
function out(k) { if (G.state !== 'play') return; G.state = 'out'; const fee = k === 'ERWISCHT' ? Math.min(G.cash, Math.max(30, G.cash * .1)) : Math.min(G.cash, 50); snd.jingle(false); snd.siren(1e9); msg(k, (k === 'ERWISCHT' ? 'Bußgeld: ' : 'Behandlung: ') + eur(fee), 3); if (job) endJob(false, ''); G.outT = 2.6; G.outF = () => { pay(-fee); G.hp = 100; G.heat = 0; G.bust = 0; for (const c of [...cars]) if (c.driver === 'cop') dropCar(c); if (me.car) { me.car.driver = null; me.car = null; } const L = k === 'ERWISCHT' ? W.land.Polizei : W.land['St. Marien']; place(L.x, L.z); G.state = 'play'; }; }
function place(x, z) { const n = W.nodes[W.nearest(x, z)], r = W.adj[W.nearest(x, z)][0], m = W.nodes[r.to]; const dx = (m.x - n.x) / r.len, dz = (m.z - n.z) / r.len; me.x = n.x - dz * (r.w / 2 + 1); me.z = n.z + dx * (r.w / 2 + 1); W.push(me, .4); me.yaw = look.yaw = Math.atan2(dx, dz); me.v = me.y = me.vy = 0; me.down = 0; me.safe = 3; G.fresh = 60; camP = null; }

// ---------- Spielfigur
function nearCar() { let b = null, d = 3.6; for (const c of cars) { const [fx, fz] = fwd(c), dx = me.x - c.x, dz = me.z - c.z, l = clamp(dx * fx + dz * fz, -c.S.l / 2, c.S.l / 2), e = hyp(dx - fx * l, dz - fz * l); if (e < d && c.hp > 0 && Math.abs(c.lift-(me.lift||0))<2.3) { d = e; b = c; } } return b || (W.parkautos?.nah(me.x, me.z, me.lift || 0) ?? null); }
function enter(c) {
  if (c.geparkt) { W.parkautos.nimm(c); c = addCar(c.type, c.x, c.z, c.yaw, { color: c.color }); if (c.type === 'polizei') crime(3, 'Streifenwagen geklaut', 0); }
  limiter=0;tipT=0;show('#tip',false);
  if (c.driver === 'ai' || c.driver === 'cop') { const [fx, fz] = fwd(c), i = W.nearest(c.x, c.z), p = addPed(c.x, c.z, i); p.x = c.x + fz * 2; p.z = c.z - fx * 2; p.run = 9; crime(c.driver === 'cop' ? 3 : 1, c.driver === 'cop' ? 'Streifenwagen geklaut' : 'Auto geklaut', 0); }
  c.type === 'rad' ? snd.bike() : snd.door(false); if (c.spot) { c.spot.used = 0; c.spot = null; } c.driver = 'me'; c.pt = null; c.stuck = 0; me.car = c; me.fig.visible = c.type === 'rad'; look.idle = 9; text('#sub', c.S.name); if (!G.tipC) { G.tipC = 1; tip(touch ? 'Links lenken, rechts Gas und Bremse. „Drift“ zieht die Handbremse.' : 'C Fahrerblick · L Begrenzer · W/S Gas und Bremse, A/D lenken, Leertaste Handbremse, E aussteigen.', 6); }
}
function leave() { const c = me.car; if (speed(c) > 7) { tip('Erst abbremsen.', 1.5); return; } const [fx, fz] = fwd(c); let ok = 0; for (const s of [1, -1]) { const p = { x: c.x + fz * s * (c.S.w / 2 + .6), z: c.z - fx * s * (c.S.w / 2 + .6) }, q = { ...p }; W.push(q, .35); if (hyp(q.x - p.x, q.z - p.z) < .3 && W.ray(c.x, c.z, p.x, p.z, 1) > .99) { me.x = p.x; me.z = p.z; ok = 1; break; } } if (!ok) { me.x = c.x - fx * (c.S.l / 2 + .7); me.z = c.z - fz * (c.S.l / 2 + .7); } me.yaw = c.yaw; me.v = 0; c.type === 'rad' || snd.door(true); me.fig.rotation.z = 0; me.car = null; c.driver = null; c.thr = c.brk = c.steer = c.hb = 0; me.fig.visible = true; look.yaw = c.yaw; text('#sub', ''); }
let cockpit=false, limiter=0;
const motorCar=c=>c && c.type!=='rad';
const act = {
  cockpit(){
    if(G.state!=='play'||!motorCar(me.car))return;
    cockpit=!cockpit;
    look.yaw=me.car.yaw;look.pitch=.24;look.idle=2;camP=null;
  },
  limiter(){
    if(G.state!=='play'||!motorCar(me.car))return;
    limiter=limiter ? 0 : (W.road(me.x,me.z,me)?.s.limit || Math.max(10,Math.round(speed(me.car)*.36)*10));
    tip(limiter?'Begrenzer auf '+limiter+' km/h':'Begrenzer aus',1.8);
  },
  use() { if (alltag?.steht) return; if (G.state === 'talk') return story.adv(); if (G.state !== 'play') return; if (ruhe?.busy) { const q = ruhe.nearBy(); if (q) return q[1](); ruhe.ende(); } if (me.car) leave(); else if (me.down <= 0) { const n = story.nearBy(), c = nearCar(), x = extra.nearBy(); if (n) n[1](); else if (c) enter(c); else if (x) x[1](); } }, horn() { if (me.car && G.state === 'play') { me.car.type === 'rad' ? snd.bike() : snd.horn(); for (const p of peds) if (hyp(p.x - me.x, p.z - me.z) < 18) p.run = 3; } }, radio() {
    if (G.state !== 'play') return;
    if (store.mus === false) return tip('Musik ist in der Pause ausgeschaltet.', 2);
    store.station = snd.nextStation();
    save();
    if (!store.station || !motorCar(me.car))
      tip(snd.stations[store.station] + (motorCar(me.car) ? '' : ' · im Auto'), 2);
   },
  pause() { if (!$('#map').hidden) return act.map(); if (G.state === 'play') { G.state = 'pause'; show('#pause', true); snd.pause(true); save(); } else if (G.state === 'pause') { G.state = 'play'; show('#pause', false); snd.pause(false); } },
  map() { if (G.state === 'play') { G.state = 'map'; show('#map', true); snd.pause(true); view = { x: me.x, z: me.z, s: Math.max(innerWidth, innerHeight) / 1500 }; drawMap(); } else if (G.state === 'map') { G.state = 'play'; show('#map', false); snd.pause(false); } },
};
let stepD = 0, wetO = false; function stepMe(dt) {
  if (alltag?.steht) { me.v = 0; return; } if (G.state !== 'talk' && ruhe?.step(dt)) return; me.safe = Math.max(0, me.safe - dt); if (G.state === 'talk') { me.safe = Math.max(me.safe, .5); me.v = 0; animFigure(me.fig, 0, dt); if (me.car) { me.car.thr = 0; me.car.brk = +(me.car.f > .5); me.car.steer = 0; } return; } if (G.hp < 100 && G.t - (G.hurtT || 0) > 6) G.hp = Math.min(100, G.hp + dt * 5); const kx = (keys.KeyD || keys.ArrowRight || 0) - (keys.KeyA || keys.ArrowLeft || 0), ky = (keys.KeyW || keys.ArrowUp || 0) - (keys.KeyS || keys.ArrowDown || 0);
  if (me.car) {
    const c = me.car, want = clamp(kx + inp.x, -1, 1); const returnWheel=want===0 || want*c.steer<0;
    const slew=dt*(returnWheel?5.7:2.55)/(1+speed(c)*.016);
    const target=want*(.56+.44*Math.abs(want));
    c.steer+=clamp(target-c.steer,-slew,slew); c.thr = Math.max(ky > 0 ? 1 : 0, inp.go); c.brk = Math.max(ky < 0 ? 1 : 0, inp.br); c.hb = keys.Space || inp.hb ? 1 : 0; me.x = c.x; me.z = c.z; me.v = 0;
    const r = W.road(c.x, c.z,c); c.cobbles=!!r?.s.cobbles; c.off = !r || r.d > 3.5 ? offAsphalt(c.x, c.z) : 0; if (!c.deck && W.inWater(c.x, c.z)) { c.keep = 0; me.car = null; snd.splash(); dropCar(c); me.fig.visible = true; msg('Baden gegangen', 'Das Auto ist weg.', 2.5); const n = W.nodes[W.nearest(c.x, c.z)]; place(n.x, n.z); if (job?.car === c) endJob(false, 'Die Ware liegt in der Graft.'); } else if (c.hp <= 0 && !c.told) { c.told = 1; tip('Der Wagen ist hin. Such dir einen neuen.', 4); if (job?.car === c) endJob(false, 'Die Ware ist Schrott.'); }
    return;
  }
  if (me.down > 0) { me.down -= dt; me.x += me.kx * dt; me.z += me.kz * dt; me.kx *= Math.exp(-3 * dt); me.kz *= Math.exp(-3 * dt); W.push(me, .35); }
  else {
    let x = clamp(kx + inp.x, -1, 1), y = clamp(ky + inp.y, -1, 1); const l = hyp(x, y); if (l > 1) { x /= l; y /= l; } const run = keys.ShiftLeft || keys.ShiftRight || (touch && l > .92), top = l > .1 ? (run ? 7.2 : 3.4) * Math.min(1, l) : 0; me.v += (top - me.v) * Math.min(1, dt * 9);
    if (l > .1) { const a = look.yaw + Math.atan2(-x, y); me.yaw += wrap(a - me.yaw) * Math.min(1, dt * 11); } if ((keys.Space || inp.hb) && me.y === (me.fl || 0)) { me.vy = 5.2; snd.jump(); } me.x += Math.sin(me.yaw) * me.v * dt; me.z += Math.cos(me.yaw) * me.v * dt; W.push(me, .38, null, me.y > 2 ? me.y : 0);
  }
  me.vy -= 14 * dt; const yo = me.y, fo = me.fl || 0, fl = me.fl = W.bahnhof.etage(me.x, me.z, me.y), stand = yo === fo && me.vy <= 0; me.y = stand && yo - fl < .6 ? fl : Math.max(fl, me.y + me.vy * dt); if (!stand && yo > fl && me.y === fl) snd.land(); if (me.y === fl && me.down <= 0 && (stepD += me.v * dt) > (me.v > 5 ? 1.5 : .85)) { stepD = 0; const r = W.road(me.x, me.z,me); snd.foot(!me.y && !W.bahnhof.drin(me.x, me.z) && (!r || r.d > 3.5), me.v > 5); } if (me.y === fl) me.vy = Math.max(0, me.vy); const b = W.b; if (me.x < b.x0 + 3 || me.x > b.x1 - 3 || me.z < b.z0 + 3 || me.z > b.z1 - 3) edge(); me.x = clamp(me.x, b.x0 + 3, b.x1 - 3); me.z = clamp(me.z, b.z0 + 3, b.z1 - 3);
  for (const c of cars) { const s = speed(c), [fx, fz] = fwd(c), dx = me.x - c.x, dz = me.z - c.z, a = dx * fx + dz * fz, q = dx * -fz + dz * fx, hl = c.S.l / 2 + .32, hw = c.S.w / 2 + .32; if (Math.abs(c.lift-(me.lift||0))<2.3 && me.y < 1 && Math.abs(a) < hl && Math.abs(q) < hw) { if (s > 5 && me.down <= 0 && !me.safe) { me.down = 1.6; me.kx = c.vx * .9; me.kz = c.vz * .9; harm(s * 2.6); snd.crash(.3); } if (hw - Math.abs(q) < hl - Math.abs(a)) { const o = (hw - Math.abs(q)) * Math.sign(q || 1); me.x += -fz * o; me.z += fx * o; } else { const o = (hl - Math.abs(a)) * Math.sign(a || 1); me.x += fx * o; me.z += fz * o; } } }
  W.levels.update(me); const wet = !me.deck && W.inWater(me.x, me.z); if (wet && !wetO) snd.splash(); wetO = wet; if (wet) me.v *= .9; me.fig.position.set(me.x, me.y + me.lift - (wet ? .75 : 0), me.z); me.fig.rotation.y = me.yaw; animFigure(me.fig, me.down > 0 ? 0 : me.v, dt, me.down > 0);
}
let hard; const offAsphalt = (x, z) => { hard ||= W.polys.filter(r => r.t === 'a' && 'pid'.includes(r.k)).map(r => { const o = []; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (let i = 0; i < r.p.length; i += 2) { const q = r.p[i] / 10, w = r.p[i + 1] / 10; o.push([q, w]); a = Math.min(a, q); b = Math.max(b, q); c = Math.min(c, w); d = Math.max(d, w); } return { o, a, b, c, d }; }); return hard.some(h => x > h.a && x < h.b && z > h.c && z < h.d && inPoly(h.o, x, z)) ? 0 : 1; };

// ---------- Kamera
let camP = null, camS = 0; const camL = new THREE.Vector3(); function camera(dt) {
  const c = me.car, v = c ? speed(c) : me.v; look.idle += dt; if (alltag?.camera(dt) || ruhe?.camera(dt)) return;
  if(cockpit && motorCar(c)){
    if(look.idle>.8)look.pitch+=(.24-look.pitch)*Math.min(1,dt*5);
    driverCamera(cam,c,dt,look);cam.position.y+=c.lift;return;
  }
  if (c && look.idle > 1) { const t = v > 6 && c.f > 0 ? c.yaw + wrap(Math.atan2(c.vx, c.vz) - c.yaw) * .4 : c.yaw; look.yaw += wrap(t - look.yaw) * Math.min(1, dt * 3.6); look.pitch += (.24 - look.pitch) * Math.min(1, dt * 2); }
  let D = c ? 5.2 + c.S.l * .42 + v * .055 : 4.6; const H = c ? 1.3 + (c.S.l > 8 ? 1.4 : 0) : 1.6, cp = Math.cos(look.pitch), sp = Math.sin(look.pitch), bx = -Math.sin(look.yaw) * cp, bz = -Math.cos(look.yaw) * cp, t = W.ray(me.x, me.z, me.x + bx * D, me.z + bz * D, H + .3 + (me.lift||0) + (!c && me.y > 2 ? me.y : 0)); D = Math.max(1.6, D * t - (t < 1 ? .5 : 0));
  camP = camP === null ? D : D < camP ? D : camP + (D - camP) * Math.min(1, dt * 4); const dk = c ? 0 : W.bahnhof.decke(me.x, me.z, me.y), y = Math.min(dk ? dk - .15 : 1e9, H + me.y + sp * camP + .35); cam.position.set(me.x + bx * camP, Math.max(.6, y), me.z + bz * camP); if (G.shake > 0) { G.shake = Math.max(0, G.shake - dt * 2.5); cam.position.x += (R() - .5) * G.shake * .5; cam.position.y += (R() - .5) * G.shake * .4; } camL.set(me.x, H + me.y, me.z); { const k = story?.S.out && !c ? .75 : 0; camS += (k - camS) * Math.min(1, dt * 8); const rx = -Math.cos(look.yaw) * camS, rz = Math.sin(look.yaw) * camS; cam.position.x += rx; cam.position.z += rz; camL.x += rx; camL.z += rz; } const rise=me.lift||0;
  cam.position.y+=rise;camL.y+=rise;
  if(!me.deck){
    const floor=W.height(me.x,me.z);
    for(const t of [0,.5,1]){
      const roof=W.levels.ceiling(me.x+(cam.position.x-me.x)*t,me.z+(cam.position.z-me.z)*t);
      cam.position.y=Math.min(cam.position.y,roof-floor-.22);
    }
  }
  cam.lookAt(camL); const f = (innerWidth < innerHeight ? 74 : 60) + clamp(v - 12, 0, 40) * .32; if (Math.abs(f - cam.fov) > .1) { cam.fov += (f - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }
}

// ---------- Aufträge
let job = null, target = null, way = null, route = null, routeT = 0, spots = [], wools = [];
const beam = (col, r = 1.6) => { // Zielmarke: Ring am Boden und ein weicher Schein, der nach oben ausläuft
  const g = new THREE.Group(), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: { c: { value: new THREE.Color(col) } }, vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float h;void main(){float k=1.-h;gl_FragColor=vec4(c,k*k*k*.55);}' });
  const a = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 4.6, 32, 1, true).translate(0, 2.3, 0), m), b = new THREE.Mesh(new THREE.TorusGeometry(r, .06, 6, 40).rotateX(Math.PI / 2).translate(0, .1, 0), new THREE.MeshBasicMaterial({ color: col })), k = new THREE.Mesh(new THREE.ConeGeometry(.28, .5, 4).rotateX(Math.PI).translate(0, 3.1, 0), new THREE.MeshBasicMaterial({ color: col })); g.add(a, b, k); scene.add(g); return g; };
let tBeam; const near = (o, d) => hyp(o.x - me.x, o.z - me.z) < d, rn = (a, b, from = me) => { for (let k = 0; k < 200; k++) { const i = pick(W.main), n = W.nodes[i], d = hyp(n.x - from.x, n.z - from.z); if (d > a && d < b) return { x: n.x, z: n.z, i }; } const i = pick(W.main); return { ...W.nodes[i], i }; }, onRoad = n => { const L = W.land[n], i = W.nearest(L.x, L.z); return { x: W.nodes[i].x, z: W.nodes[i].z, i, n }; };
const street = o => { const r = W.roads.at(o.x, o.z).filter(s => s.n && hyp(s.x1 - o.x, s.z1 - o.z) < .2 || s.n && hyp(s.x2 - o.x, s.z2 - o.z) < .2)[0]; return r ? r.n : (W.road(o.x, o.z)?.s.n || 'der Seitenstraße'); }, dist = (a, b) => W.route(W.nearest(a.x, a.z), b.i)?.len || hyp(a.x - b.x, a.z - b.z) * 1.4;
const JOBS = {
  ...streifzug({scene,me,store,aim,onRoad,endJob,snd,pay,tip,speed}),
  doener: { t: 'Döner-Express', at: 'Bahnhof', col: 0xf7c600, go() { return { n: 4, k: 0, left: 0, sum: 0, next() { const p = rn(280, 750); this.left += dist(me, p) / 9.5 + 14; aim(p); this.txt = `Lieferung ${this.k + 1} von ${this.n}: ${street(p)}`; }, hit() { const m = 35 + Math.min(30, this.left) | 0; this.sum += m; pay(m); snd.blip(); if (++this.k >= this.n) endJob(true, 'Trinkgeld inklusive: ' + eur(this.sum)); else this.next(); } }; }, need: 'Bring vier Tüten Döner weg, bevor sie kalt werden.' },
  taxi: { t: 'Nachttaxi', at: 'City-Center', col: 0xf7c600, go() { const L = ['Bahnhof', 'GraftTherme', 'Nordwolle', 'Stadion', 'Kleines Haus', 'Jahnhalle', 'Feuerwehr', 'Villa Lahusen', 'Stadtkirche', 'Max-Planck-Gymnasium'].filter(n => W.land[n]); return { n: 3, k: 0, left: 0, sum: 0, stage: 0, fare() { this.stage = 0; const p = rn(120, 420); this.left += dist(me, p) / 9 + 18; aim(p); this.txt = `Fahrgast abholen: ${street(p)}`; }, next() { this.fare(); }, hit() { if (!me.car || speed(me.car) > 3) { this.hint = me.car ? 'Anhalten' : 'Du brauchst ein Auto'; return; } this.hint = ''; if (!this.stage) { this.stage = 1; const o = L.map(onRoad).filter(p => hyp(p.x - me.x, p.z - me.z) > 300), p = pick(o.length ? o : L.map(onRoad)); this.len = dist(me, p); this.left += this.len / 10 + 10; aim(p); this.txt = 'Fahrgast will zu: ' + p.n; snd.blip(); } else { const m = 20 + this.len * .08 | 0; this.sum += m; pay(m); snd.blip(); if (++this.k >= this.n) endJob(true, 'Schichtende. Verdient: ' + eur(this.sum)); else this.fare(); } } }; }, need: 'Drei Fahrten, dann ist Feierabend. Ein Auto brauchst du selbst.' },
  runde: { t: 'Die Delme-Runde', at: 'Wasserturm am Rathaus', col: 0xf7c600, go() { const P = ['Polizei', 'GraftTherme', 'Kleines Haus', 'Stadtkirche', 'Villa Lahusen', 'Nordwolle', 'Bahnhof', 'Wasserturm am Rathaus'].filter(n => W.land[n]).map(onRoad); return { n: P.length, k: 0, left: 0, used: 0, next() { const p = P[this.k]; this.left += dist(me, p) / 12.5 + 7; aim(p); this.txt = `Kontrollpunkt ${this.k + 1} von ${this.n}: ${p.n}`; }, hit() { snd.blip(); if (++this.k >= this.n) { const m = 250 + this.left * 4 | 0; pay(m); endJob(true, `Zeit: ${Math.round(this.used)} s, Preisgeld: ${eur(m)}`); } else this.next(); } }; }, need: 'Straßenrennen gegen die Uhr, einmal um die Innenstadt.' },
  ware: { t: 'Heiße Ware', at: 'Nordwolle', col: 0xf7c600, go() { return { stage: 0, left: 1e9, next() { const s = spawnRoad(350, 900, 2, false) || spawnRoad(60, 1500, 3, false); const c = this.car = addCar('sport', s.x, s.z, s.yaw, { color: '#d9a521', keep: 1 }); aim({ x: c.x, z: c.z, i: W.nearest(c.x, c.z) }); this.txt = `Hol den gelben Delme GT: ${street(target)}`; }, tick() { if (!this.stage && me.car === this.car) { this.stage = 1; G.heat = Math.max(2, G.heat); G.cool = 0; const p = onRoad('Feuerwehr'), q = rn(700, 1500); aim(hyp(p.x - me.x, p.z - me.z) > 700 ? q : rn(600, 1600)); this.txt = 'Häng die Polizei ab und bring ihn zu: ' + street(target); } }, hit() { if (!this.stage) return; if (me.car !== this.car) { this.hint = 'Ohne den GT gibt es kein Geld'; return; } if (G.heat) { this.hint = 'Erst die Polizei abhängen'; return; } this.hint = ''; const m = 300 + this.car.hp * 3 | 0; pay(m); this.car.keep = 0; endJob(true, 'Abgeliefert: ' + eur(m)); } }; }, need: 'Ein auffälliger Wagen muss unauffällig den Besitzer wechseln.' },
};
function aim(p) { target = p; route = null; routeT = 0; tBeam.position.set(p.x, 0, p.z); }
function startJob(k) { const J = k === 'story' ? { ...story.JOB(), go: story.go } : JOBS[k]; J.t ??= ''; job = J.go(); job.J = J; msg(J.t, J.need || '', 4); snd.jingle(true); job.next(); }
function endJob(ok, t) { const j = job; job = null; j?.stop?.(); target = null; route = null; if (j.car && j.car !== me.car) j.car.keep = 0; if (ok) { G.done++; save(); snd.jingle(true); msg('Auftrag erledigt', t, 4); } else if (t) { snd.jingle(false); msg('Auftrag geplatzt', t, 3.5); } G.jobT = G.t + 5; }
function stepJobs(dt) {
  const inside = p => near(p, me.car ? 5.5 : 2.4);
  for (const s of spots) { const v = s.paint ? true : !job && !(s.k === 'story' && story.done); s.b.visible = v && !G.ruhe && near(s, 420); s.b.rotation.y += dt; if (!v || G.ruhe || !inside(s)) { s.in = 0; continue; } if (s.in) continue; if (s.paint) { s.in = 1; if (!me.car || me.car.type === 'rad') tip('Lackbude: Komm mit dem Auto wieder. 100 €, neue Farbe, keine Fragen.', 4); else if (!G.heat && me.car.hp > 95) tip('Lackbude: Der Wagen ist noch gut.', 3); else if (G.cash < 100) tip('Lackbude: Das kostet 100 €. So viel hast du nicht.', 4); else { pay(-100); const c = me.car, n = addCar(c.type, c.x, c.z, c.yaw, { driver: 'me', keep: c.keep, vx: c.vx, vz: c.vz }); if (job?.car === c) job.car = n; dropCar(c); me.car = n; G.heat = 0; snd.jingle(true); tip('Frisch lackiert und repariert. Die Polizei sucht jemand anderen.', 4); } } else if ((G.jobT || 0) < G.t && (!me.car || speed(me.car) < 9)) { s.in = 1; startJob(s.k); } }
  tBeam.visible = !!target && (me.car || !near(target, 7)) && !(job?.car && !job.stage && me.car); if (way && near(way, 14)) { way = null; route = null; tip('Ziel erreicht.', 2); }
  if (job) { job.tick?.(dt); if (job && target && near(target, me.car ? 6.5 : 3)) job.hit(); else if (job?.story) job.hint = ''; else if (job) job.hint = ''; if (job) { job.used = (job.used || 0) + dt; job.left -= dt; if (job.left <= 0) endJob(false, 'Zu langsam.'); } }
  if (job) task(job.txt, job.hint || (job.left < 1e6 ? `Noch ${Math.ceil(job.left)} Sekunden` : target ? `${Math.round(hyp(target.x - me.x, target.z - me.z))} m Luftlinie` : '')); else task('');
  for (const w of wools) { if (w.m.visible = !G.wool.has(w.id) && near(w, 200)) { w.m.rotation.y += dt * 1.6; w.m.position.y = 1 + Math.sin(G.t * 2 + w.id) * .14; if (near(w, me.car ? 3 : 1.6)) { G.wool.add(w.id); pay(25); snd.blip(); msg('Wollknäuel gefunden', `${G.wool.size} von ${wools.length}`, 2.5); if (G.wool.size === wools.length) { pay(2000); msg('Alle Wollknäuel!', 'Die Nordwolle dankt mit 2.000 €', 5); } } } }
  const T = target || way; routeT -= dt; if (T && routeT <= 0) { routeT = 1.7; route = W.route(W.nearest(me.x, me.z), T.i); } if (!T) route = null;
}

// ---------- Karte
let base, MS = .25, view; function prerender() {
  const b = W.b, c = base = document.createElement('canvas'); MS=Math.min(.45,3950/Math.max(b.x1-b.x0,b.z1-b.z0),Math.sqrt(10000000/((b.x1-b.x0)*(b.z1-b.z0))));
  c.width = (b.x1 - b.x0) * MS; c.height = (b.z1 - b.z0) * MS; const g = c.getContext('2d'); g.fillStyle = '#39402f'; g.fillRect(0, 0, c.width, c.height); g.scale(MS / 10, MS / 10); g.translate(-b.x0 * 10, -b.z0 * 10); g.lineCap = g.lineJoin = 'round';
  const P = (p, close) => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (close) g.closePath(); }, A = { w: '#3f7f9b', f: '#33502b', s: '#4f7a3f', l: '#8c5a44', y: '#7a7048', p: '#4a4c50', d: '#6b6258', g: '#456a35', i: '#4b4a46' };
  for (const k of 'igfpdslyw') for (const r of W.polys) if (r.t === 'a' && r.k === k) { g.fillStyle = A[k]; g.beginPath(); P(r.p, 1); for (const h of r.i || []) P(h, 1); g.fill('evenodd'); }
  g.strokeStyle = A.w; for (const r of W.polys) if (r.t === 'v') { g.lineWidth = Math.max(20, r.w * 10); g.beginPath(); P(r.p); g.stroke(); } g.fillStyle = '#75675b'; for (const r of W.polys) if (r.t === 'b') { g.beginPath(); for (const R of r.r) { const a = R[0]; for (let i = 0; i < a.length; i += 3) i ? g.lineTo(r.o[0] + a[i], r.o[1] + a[i + 1]) : g.moveTo(r.o[0] + a[0], r.o[1] + a[1]); g.closePath(); } g.fill('nonzero'); }
  g.strokeStyle = '#222'; g.lineWidth = 22; for (const r of W.polys) if (r.t === 't') { g.beginPath(); P(r.p); g.stroke(); } for (let k = 6; k >= 0; k--) for (const r of W.polys) if (r.t === 'r' && r.c === k && !r.u) { g.strokeStyle = ['#ffe9a8', '#fff', '#e8e5dc', '#cfc9bd', '#9d9a92', '#b79c8b', '#7d8a68'][k]; g.lineWidth = [120, 100, 72, 60, 38, 60, 16][k]; g.beginPath(); P(r.p); g.stroke(); }
}
function mapScale(){
  return Math.min(innerWidth/(W.b.x1-W.b.x0),(innerHeight-78)/(W.b.z1-W.b.z0))*.96;
}
$('#mapall').onclick=()=>{
  view={x:(W.b.x0+W.b.x1)/2,z:(W.b.z0+W.b.z1)/2+34/mapScale(),s:mapScale()};
  drawMap();
};
const dot = (g, x, y, r, c) => { g.fillStyle = c; g.strokeStyle = '#14130f'; g.lineWidth = r * .35; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); }, arrow = (g, x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#fff'; g.strokeStyle = '#14130f'; g.lineWidth = s * .25; g.beginPath(); g.moveTo(0, -s); g.lineTo(s * .7, s * .8); g.lineTo(0, s * .4); g.lineTo(-s * .7, s * .8); g.closePath(); g.stroke(); g.fill(); g.restore(); };
const line = (g, f, w) => { if (!route) return; g.strokeStyle = '#ff5a36'; g.lineWidth = w; g.lineJoin = 'round'; g.beginPath(); route.forEach((i, k) => { const [x, y] = f(W.nodes[i]); k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
function mini() {
  const g = $('#mini').getContext('2d'), S = 264, z = me.car ? 1.05 - clamp(speed(me.car), 0, 30) * .013 : 1.35, a = look.yaw, cs = Math.cos(a), sn = Math.sin(a), f = o => { const dx = (o.x - me.x) * z, dz = (o.z - me.z) * z; return [S / 2 - dx * cs + dz * sn, S / 2 - dx * sn - dz * cs]; };
  g.save(); g.fillStyle = '#2b3026'; g.fillRect(0, 0, S, S); g.beginPath(); g.arc(S / 2, S / 2, S / 2, 0, 7); g.clip(); g.save(); g.translate(S / 2, S / 2); g.rotate(a + Math.PI); g.scale(z / MS, z / MS); const r = 200 / z, X = me.x - W.b.x0, Z = me.z - W.b.z0; const sx = Math.max(0, X - r), sz = Math.max(0, Z - r), ex = Math.min(W.b.x1 - W.b.x0, X + r), ez = Math.min(W.b.z1 - W.b.z0, Z + r); if (ex > sx && ez > sz) g.drawImage(base, sx * MS, sz * MS, (ex - sx) * MS, (ez - sz) * MS, (sx - X) * MS, (sz - Z) * MS, (ex - sx) * MS, (ez - sz) * MS); g.restore();
  line(g, f, 9); const edgeDot = (o, r, c) => { let [x, y] = f(o); const d = hyp(x - S / 2, y - S / 2), m = S / 2 - 16; if (d > m) { x = S / 2 + (x - S / 2) * m / d; y = S / 2 + (y - S / 2) * m / d; } dot(g, x, y, r, c); };
  if (myCar && myCar !== me.car && cars.includes(myCar)) edgeDot(myCar, 9, '#ff4d3d'); for (const s of spots) if (s.paint ? G.heat || hyp(s.x - me.x, s.z - me.z) < 120 : !job) edgeDot(s, 9, s.paint ? '#4aa3ff' : s.k === 'story' ? '#5fd06a' : JOBS[s.k]?.col===0x50e3d4 ? '#50e3d4' : '#f7c600'); for (const w of wools) if (!G.wool.has(w.id) && near(w, 90)) { const [x, y] = f(w); dot(g, x, y, 6, '#f4a7c0'); } for (const p of places) edgeDot(p, 8, '#ff8fb8'); for (const o of story.S.foes) if (o.hp > 0) edgeDot(o, o.boss ? 11 : 8, '#e23b2e'); for (const c of cars) if (c.driver === 'cop') { const [x, y] = f(c); dot(g, x, y, 8, Math.floor(G.t * 4) % 2 ? '#2f7dff' : '#fff'); } if (target || way) edgeDot(target || way, 11, '#ff5a36'); arrow(g, S / 2, S / 2, -(me.car ? me.car.yaw : me.yaw) + a, 15); g.restore();
}
const districts=new Set(), mapRoads=[];
$('#district').onchange=e=>{
  const name=e.target.value;
  e.target.value='';e.target.blur();
  if(!name)return;
  if(job)return text('#mapt','Während eines Auftrags ist das Ziel festgelegt.');
  const {x,z}=W.land[name],i=W.nearest(x,z);
  way={...W.nodes[i],i};
  route=W.route(W.nearest(me.x,me.z),i);
  if(!route){way=null;text('#mapt','Keine Straßenverbindung gefunden.');return;}
  const points=route.map(j=>W.nodes[j]), xs=points.map(p=>p.x), zs=points.map(p=>p.z);
  const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...zs),d=Math.max(...zs);
  const s=Math.min(1,(innerWidth-85)/(b-a+220),(innerHeight-186)/(d-c+220));
  view={x:(a+b)/2,z:(c+d)/2+8/s,s:Math.max(mapScale(),s)};
  const gap=Math.round(hyp(x-way.x,z-way.z));
  text('#mapt',name+' · '+(route.len/1000).toFixed(1).replace('.',',')+' km'+(gap>100?' · '+gap+' m bis zur Ortsmarke':''));
  drawMap();
};
function drawMap() {
  const c = $('#map canvas'), g = c.getContext('2d'), k = c.width / innerWidth, s = view.s * k, f = o => [(o.x - view.x) * s + c.width / 2, (o.z - view.z) * s + c.height / 2]; g.fillStyle = '#23271f'; g.fillRect(0, 0, c.width, c.height); const [x, y] = f({ x: W.b.x0, z: W.b.z0 }); g.drawImage(base, x, y, base.width / MS * s, base.height / MS * s); line(g, f, 6 * k); g.textAlign = 'center'; g.font = `700 ${15 * k}px "Barlow Condensed",sans-serif`; g.lineJoin = 'round';
  const border=W.border;
  g.save();g.strokeStyle='#fff4c999';g.lineWidth=k*1.6;g.setLineDash([6*k,5*k]);g.beginPath();
  for(let i=0;i<border.length;i+=2){
    const p=f({x:border[i]/10,z:border[i+1]/10});
    if(i) g.lineTo(...p); else g.moveTo(...p);
  }
  g.stroke();g.restore();
  const used=[];
  if(view.s>.10){
    g.save();
    g.font='bold '+13*k+'px sans-serif';g.lineWidth=4*k;g.strokeStyle='#182326';g.fillStyle='#ffdc87';
    for(const road of mapRoads){
      const [x,y]=f(road);
      if(x<40*k||y<30*k||x>c.width-40*k||y>c.height-40*k)continue;
      if(used.some(([u,v])=>Math.abs(x-u)<145*k&&Math.abs(y-v)<54*k))continue;
      used.push([x,y]);g.save();g.translate(x,y);g.rotate(road.angle);
      g.strokeText(road.n,0,0);g.fillText(road.n,0,0);g.restore();
    }
    g.restore();
  }
  const lab = (o, t, col) => { const [x, y] = f(o); g.lineWidth = 4 * k; g.strokeStyle = '#14130f'; g.strokeText(t, x, y - 12 * k); g.fillStyle = col; g.fillText(t, x, y - 12 * k); }; for (const n in W.land) {
    const [u,v]=f(W.land[n]);
    if(u<0 || v<0 || u>c.width || v>c.height)continue;
    if(view.s<.28){
      if(!districts.has(n))continue;
      if(used.some(([x,y])=>Math.abs(x-u)<112*k && Math.abs(y-v)<31*k)) continue;
      used.push([u,v]);
    }
    dot(g, ...f(W.land[n]), 3.5 * k, '#fff'); lab(W.land[n], n, '#fff'); } if (view.s > 1.1) { g.font = `600 ${12 * k}px "Barlow Condensed",sans-serif`; const bel = []; for (const q of W.laeden.list) { const [u, v] = f(q); if (u < 0 || v < 0 || u > c.width || v > c.height || bel.some(b => Math.abs(b[0] - u) < 74 * k && Math.abs(b[1] - v) < 15 * k)) continue; bel.push([u, v]); dot(g, u, v, 2.4 * k, '#ffd9a0'); g.lineWidth = 3 * k; g.strokeStyle = '#14130f'; g.strokeText(q.n, u, v + 13 * k); g.fillStyle = '#ffe3b8'; g.fillText(q.n, u, v + 13 * k); } g.font = `700 ${15 * k}px "Barlow Condensed",sans-serif`; } if(view.s>=.28) for (const p of spots) { if (p.k === 'story' && story.done) continue; dot(g, ...f(p), 7 * k, p.k === 'story' ? '#5fd06a' : p.paint ? '#4aa3ff' : JOBS[p.k]?.col===0x50e3d4 ? '#50e3d4' : '#f7c600'); const [x, y] = f(p); g.lineWidth = 4 * k; g.strokeStyle = '#14130f'; const t = p.paint ? 'Lackbude' : p.k === 'story' ? 'Story: ' + story.JOB().t.slice(3) : JOBS[p.k].t; g.strokeText(t, x, y + 22 * k); g.fillStyle = p.paint ? '#9ccbff' : '#ffdf5e'; g.fillText(t, x, y + 22 * k); } for (const p of places) { dot(g, ...f(p), 7 * k, '#ff8fb8'); lab(p, p.n, '#ffc4da'); } if (target || way) dot(g, ...f(target || way), 9 * k, '#ff5a36'); arrow(g, ...f(me), -(me.car ? me.car.yaw : me.yaw) + Math.PI, 11 * k);
}
{ const c = $('#map canvas'), P = new Map(); let moved = 0, pd = 0; c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 1) moved = 0; else moved = 99; pd = 0; });
  c.addEventListener('pointermove', e => { const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); view.x -= dx / view.s / P.size; view.z -= dy / view.s / P.size; if (P.size === 2) { const [a, b] = [...P.values()], d = hyp(a[0] - b[0], a[1] - b[1]); if (pd) view.s = clamp(view.s * d / pd, mapScale(), 4); pd = d; } drawMap(); });
  const up = e => { if (P.delete(e.pointerId) && moved < 8 && e.type === 'pointerup') { const x = (e.clientX - innerWidth / 2) / view.s + view.x, z = (e.clientY - innerHeight / 2) / view.s + view.z; if (job) text('#mapt', 'Während eines Auftrags zeigt das Navi zum Auftragsziel.'); else { const i = W.nearest(x, z); way = { ...W.nodes[i], i }; route = W.route(W.nearest(me.x, me.z), i); text('#mapt', `Ziel: ${street(way)}${route ? `, ${(route.len / 1000).toFixed(1).replace('.', ',')} km` : ''}`); } drawMap(); } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', e => { e.preventDefault(); view.s = clamp(view.s * Math.exp(-e.deltaY * .0015), mapScale(), 4); drawMap(); }, { passive: false }); }

// ---------- Zug und Straßenschilder
let train = null; function makeTrain() {
  const r = W.rail; if (!r) return; const D = [0]; r.p.forEach((q, i) => i && D.push(D[i - 1] + hyp(q[0] - r.p[i - 1][0], q[1] - r.p[i - 1][1]))); let st = 0, bd = 1e9; r.p.forEach((q, i) => { const d = hyp(q[0] + 45, q[1] + 308); if (d < bd) { bd = d; st = D[i]; } });
  const M = c => new THREE.MeshLambertMaterial({ color: c }), white = M('#e9e9e4'), blue = M('#2458a8'), glass = new THREE.MeshLambertMaterial({ color: '#1c2832', emissive: '#ffd890', emissiveIntensity: 0 }), yel = M('#f0c419'), cars = []; for (let i = 0; i < 4; i++) { const g = new THREE.Group(), b = (w, h, l, y, m, z = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); q.position.set(0, y, z); q.castShadow = true; g.add(q); }; b(2.8, 2.9, 17.6, 2.35, white); b(2.84, .8, 17, 1.3, blue); b(2.86, .85, 16, 2.6, glass); b(2.4, .7, 16, .55, M('#30343a')); if (i === 0 || i === 3) b(2.86, 1.9, .5, 2, yel, i ? -8.7 : 8.7); scene.add(g); cars.push(g); }
  train = { r, D, st, s: 40, v: 0, dir: 1, wait: 0, cars, glass };
}
function stepTrain(dt) {
  if (!train) return; const T = train, L = T.r.len, at = s => { s = clamp(s, 0, L); let i = 1; while (i < T.D.length - 1 && T.D[i] < s) i++; const t = (s - T.D[i - 1]) / (T.D[i] - T.D[i - 1] || 1), a = T.r.p[i - 1], b = T.r.p[i]; return [a[0] + (b[0] - a[0]) * t, T.r.y[i - 1] + (T.r.y[i] - T.r.y[i - 1]) * t, a[1] + (b[1] - a[1]) * t]; };
  if (T.ride) { /* Fahrgast: ruhe.js fährt */ } else if (T.wait > 0) T.wait -= dt; else { const d = (T.st - T.s) * T.dir, want = d > 0 && !T.done ? Math.min(24, Math.sqrt(Math.max(.05, 1.6 * d))) : 24; T.v += clamp(want - T.v, -2 * dt, .9 * dt); T.s += T.v * T.dir * dt; if (d > 0 && d < .6 && !T.done) { T.done = 1; T.v = 0; T.wait = 18; } if (T.s > L + 60 || T.s < -60) { T.dir *= -1; T.done = 0; T.wait = 25; T.v = 0; } }
  T.glass.emissiveIntensity = night * .9; T.cars.forEach((g, i) => { const c = T.s - (i - 1.5) * 18.2, a = at(c - 7), b = at(c + 7); g.visible = c > 8 && c < L - 8; g.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .35, (a[2] + b[2]) / 2); g.rotation.y = Math.atan2(b[0] - a[0], b[2] - a[2]); });
}
let signs = [], pool = [], signT = 0; const signTex = new Map(); function makeSigns() {
  const at = new Map(); for (const r of W.polys) if (r.t === 'r' && r.n && r.c <= 5 && !r.u) for (let i = 0; i < r.p.length; i += 2) { const k = r.p[i] + ',' + r.p[i + 1]; let m = at.get(k); if (!m) at.set(k, m = new Map()); if (!m.has(r.n)) { const j = i + 2 < r.p.length ? i + 2 : i - 2, dx = (r.p[j] - r.p[i]) / 10, dz = (r.p[j + 1] - r.p[i + 1]) / 10, l = hyp(dx, dz) || 1; m.set(r.n, { dx: dx / l, dz: dz / l, w: r.w }); } }
  for (const [k, m] of at) { if (m.size < 2) continue; const [x, z] = k.split(',').map(v => v / 10), e = [...m.entries()].slice(0, 2), [a, b] = [e[0][1], e[1][1]], q = { x: x + a.dx * (b.w / 2 + 1.6) + b.dx * (a.w / 2 + 1.6), z: z + a.dz * (b.w / 2 + 1.6) + b.dz * (a.w / 2 + 1.6) }; if (Math.abs(a.dx * b.dz - a.dz * b.dx) < .35) { q.x = x - a.dz * (a.w / 2 + 1.6); q.z = z + a.dx * (a.w / 2 + 1.6); } if (signs.some(s => hyp(s.x - q.x, s.z - q.z) < 14)) continue; signs.push({ ...q, n: e.map(([n, d]) => ({ n, a: Math.atan2(d.dx, d.dz) + Math.PI / 2 })) }); }
  const pg = new THREE.CylinderGeometry(.04, .04, 2.9, 6).translate(0, 1.45, 0), pm = new THREE.MeshLambertMaterial({ color: 0x8a8f92 }), bg = new THREE.BoxGeometry(1.5, .27, .03); for (let i = 0; i < 12; i++) { const g = new THREE.Group(); g.add(new THREE.Mesh(pg, pm)); const b = [0, 1].map(j => { const m = new THREE.Mesh(bg, new THREE.MeshLambertMaterial({ color: 0xffffff })); m.position.y = 2.72 - j * .3; g.add(m); return m; }); g.visible = false; scene.add(g); pool.push({ g, b }); }
}
function stepSigns(dt) { if ((signT -= dt) > 0) return; signT = .6; const l = signs.map(s => [hyp(s.x - me.x, s.z - me.z), s]).filter(e => e[0] < 90).sort((a, b) => a[0] - b[0]).slice(0, pool.length), keep = new Set(l.map(e => e[1])); for (const p of pool) if (p.s && !keep.has(p.s)) { p.s.on = 0; p.s = null; p.g.visible = false; } for (const [, s] of l) { if (s.on) continue; const p = pool.find(p => !p.s); if (!p) break; p.s = s; s.on = 1; p.g.visible = true; p.g.position.set(s.x, 0, s.z); s.n.forEach((e, j) => { let t = signTex.get(e.n); if (!t) signTex.set(e.n, t = W.sign(e.n, 1.5, .27, '#f7f7f2', '#16181c')); p.b[j].material.map = t; p.b[j].material.needsUpdate = true; p.b[j].rotation.y = e.a; }); } }

// ---------- Eigene Orte: nur im Browser dieses Geräts, nie in den Spieldaten
let places = []; try { places = JSON.parse(localStorage.getItem('delmenhood-orte') || '[]'); } catch { } const savePlaces = () => { try { localStorage.setItem('delmenhood-orte', JSON.stringify(places)); } catch { } drawPlaces(); };
function drawPlaces() { const e = $('#plist'); e.textContent = ''; places.forEach((p, i) => { const d = document.createElement('div'), n = document.createElement('span'), a = document.createElement('button'), b = document.createElement('button'); n.textContent = p.n; a.textContent = 'Hinspringen'; b.textContent = 'Löschen'; a.onclick = () => { if (job) endJob(false, ''); if (me.car) { me.car.driver = null; me.car = null; me.fig.visible = true; } me.x = p.x; me.z = p.z; me.yaw = look.yaw = p.a || 0; me.v = me.y = me.vy = 0; me.safe = 3; G.fresh = 60; camP = null; act.pause(); }; b.onclick = () => { places.splice(i, 1); savePlaces(); }; d.append(n, a, b); e.append(d); }); }

// ---------- Schleife
const auge = new THREE.Vector3(); let alltag = null, stabil = null, bildF = null;
let shadowX, shadowZ;
let last = 0, fr = 0, slowT = 0, hudT = 0; function world(dt) {
  G.t += dt; G.hour += dt / 45 * (alltag?.zeit() ?? ruhe?.zeit() ?? 1); stepMe(dt); police(dt); for (const c of cars) { if (c.driver === 'ai') driveAI(c, dt); if (c.driver || speed(c) > .05 || c.nudge) stepCar(c, dt); W.levels.update(c); } carPairs(); if (me.car) { me.lastX=me.x = me.car.x; me.lastZ=me.z = me.car.z; me.lift=me.car.lift; me.deck=me.car.deck; } stepPeds(dt); W.bahnhof.step(dt, [me, ...peds], night); W.jute.step(night); populate(dt); stepPuffs(dt); stepTrain(dt); stepSigns(dt); W.traffic(me.x,me.z,G.t); if (G.state === 'play') stepJobs(dt); story.step(dt); extra.step(dt); leben.step(dt); alltag?.step(dt);
}
function frame(ts) {
  requestAnimationFrame(bildF); const raw = (ts - last) / 1000, dt = Math.min(.05, raw || .016); last = ts; if (!W || G.state === 'pause' || G.state === 'map') return; if (alltag?.innen) { alltag.bild(dt); return; }
  if (G.state === 'menu') { G.t += dt; const a = G.t * .06 + 2.2, L = W.land['Wasserturm am Rathaus']; me.x = L.x; me.z = L.z; cam.position.set(L.x + Math.cos(a) * 88, 34, L.z + Math.sin(a) * 88); cam.lookAt(L.x, innerWidth < innerHeight ? 14 : 12, L.z); populate(dt); for (const c of cars) if (c.driver === 'ai') { driveAI(c, dt); stepCar(c, dt); W.levels.update(c); } carPairs(); stepPeds(dt); }
  else { const n = ruhe.S.halt ? 0 : dt > .026 ? 2 : 1; for (let i = 0; i < n; i++) world(dt / n); camera(dt); story.camera(); if (G.state === 'out') { G.outT -= dt; if (G.outT <= 0) G.outF(); } hud(dt); }
  for (const c of cars) poseCar(c, dt); W.parkautos?.update(me.car ? me.car.x : me.x, me.car ? me.car.z : me.z); if (fr % 4 === 0) W.stream(me.car ? me.car.x : me.x, me.car ? me.car.z : me.z, far); if (fr++ % 12 === 0) for (const c of W.chunks) { const d = hyp(c.x - cam.position.x, c.z - cam.position.z); c.o.visible = d < Math.min(far + (c.pad ?? 190), c.far || 1e9) && d >= (c.near || 0); } if (fr % 12 === 1) stabil.nachSicht(); daylight(); sky.position.copy(cam.position);
  const gx = Math.round(me.x / 4) * 4, gz = Math.round(me.z / 4) * 4; sun.target.position.set(gx, 0, gz); sun.position.set(gx, 0, gz).addScaledVector(sunV, 200); const c = me.car; head.intensity = c && c.hp > 0 ? Math.max(0,night-.32) * 195 : 0; if (c) { const [fx, fz] = fwd(c); head.position.set(c.x + fx * 1.65, 1.35+c.lift, c.z + fz * 1.65); head.target.position.set(c.x + fx * 22, c.lift-.6, c.z + fz * 22); }
  // Auf Touchgeräten die Sonnenkarte seltener erneuern. Kamera und
  // Fahrphysik laufen weiter in jedem Frame. Beim Sprung sofort aktualisieren.
  if (touch) {
    ren.shadowMap.autoUpdate = false;
    ren.shadowMap.needsUpdate = !sun.shadow.map || fr%2===0 || shadowX!==gx || shadowZ!==gz;
    shadowX=gx; shadowZ=gz;
  }
  { const rn = extra?.E?.rain || 0, wx = Math.round(rn * 4); optik.reflect(scene, (G.hour * 1.34 | 0) + '|' + wx, hemi.groundColor, night); hurtF += ((G.hp < 45 ? (45 - G.hp) / 45 : 0) - hurtF) * Math.min(1, dt * 4);
    stimmung.step(cam.position.x, cam.position.z, look.yaw, night, G.t, dt, G.q); optik.render(scene, () => renderTerrain(ren,scene,cam,sky,W.height,me), { sun: sunV, night, cloud: Math.min(1, rn * 1.5), color: sun.color, t: G.t, hurt: hurtF, wet: W.wet.value, look: ruhe.S.look, spiegel: 1, h: W.height(me.x, me.z), raster(n, w, h) { const l = W.laub; l.uJ.value = n; l.uRes.value.set(w, h); l.uZeit.value = G.t % 600; l.uMe.value = me.car || G.state === 'menu' ? 0 : Math.max(0, cam.position.distanceTo(auge.set(me.x, (me.y || 0) + 1.2, me.z)) - .4); } }); ruhe.nachBild(ren.domElement); alltag?.nachBild(ren.domElement); }
  if (G.state === 'play' && raw < .5 && G.q0 === undefined) {
    takt(raw); slowT = raw > .036 && rs < .6 ? slowT + raw : Math.max(0, slowT - raw * 1.5);
    if (slowT > (touch ? 2.4 : 5) && G.q > 0) {
      slowT = 0;
      G.q--; rs = .8;
      quality();
      tip('Grafik eine Stufe reduziert, damit es flüssig läuft.', 3);
    }
  }
}
function hud(dt) {
  if (msgT > 0 && (msgT -= dt) <= 0) show('#msg', false); if (tipT > 0 && (tipT -= dt) <= 0) show('#tip', false); const c = me.car; snd.engine(motorCar(c) && c.hp>0 ? c : null,W.wet.value,cockpit); const song = snd.radio(!!motorCar(c), G.state === 'talk');
  snd.traffic(cars,me,look.yaw,cockpit);
  { const L = W.land.Stadtkirche, q = me, park = q.x > -520 && q.x < -100 && q.z > 290 && q.z < 660, tr = train?.cars[1]; snd.score({ heat: G.heat, fight: story.S.foes.some(f => f.hp > 0), beer: story.S.beer, night, park, car: !!c && c.type !== 'rad', talk: G.state === 'talk', ruhe: G.ruhe || ruhe.busy }); ruhe.hud(); snd.ambient({ hour: G.hour, night, park, car: !!c, church: hyp(L.x - q.x, L.z - q.z), train: tr?.visible ? hyp(tr.position.x - q.x, tr.position.z - q.z) : 1e9, trainV: train?.v || 0 }, dt); } if ((hudT -= dt) > 0) return; hudT = .045; mini(); if (!c) text('#sub', story.info()); text('#cash', eur(G.cash)); [...$('#heat').children].forEach((e, i) => e.classList.toggle('on', i < G.heat)); $('#hp b').style.width = (c ? Math.max(0, c.hp) : G.hp) + '%';
  const motor=!!motorCar(c) && G.state==='play';
  const playing = motor && song && !G.muted && snd.levels.music > 0;
  show('#nowPlaying',!!playing);
  if (playing) {
    text('#nowPlaying span',snd.stations[snd.station()]);
    text('#nowPlaying b',song);
  }
  const cue = motor && !job && navigate(W,route,c);
  show('#navi',!!cue);
  if (cue) {
    text('#navi b',cue.turn);
    text('#navi span',cue.dist<8 ? 'Jetzt' : Math.round(cue.dist/5)*5+' m');
    text('#navi small',cue.street);
  }
  show('#driveBtns',motor);
  show('#dashboard',motor&&cockpit);
  show('#driveInfo',motor);
  if(!motor) $('#speed').classList.remove('over');
  if(motor){
    const limit=W.road(c.x,c.z,c)?.s.limit;
    text('#elevation',Math.round(W.height(c.x,c.z)+c.lift)+' m NHN · '+((c.grade||0)*100).toFixed(1).replace('.',',')+' %');
    show('#limit',!!limit);if(limit)text('#limit',String(limit));
    text('#gear',(c.reverse?'R':'D'+(c.gear||1))+(limiter?' · LIM '+limiter:''));
    $('#rpm').style.transform='scaleX('+Math.min(1,(c.rpm||800)/7000)+')';
    $('#cab').setAttribute('aria-pressed',String(cockpit));
    $('#lim').setAttribute('aria-pressed',String(!!limiter));
    if (cockpit) text('#digit',String(Math.round(speed(c)*3.6)));
    $('#speed').classList.toggle('over',!!limit && Math.round(speed(c)*3.6)>limit);
    if(cockpit)$('#wheel').style.transform='rotate('+c.steer*106+'deg)';
  }
  show('#speed', !!c); if (c) { const e = $('#speed'), v = Math.round(speed(c) * 3.6) + ''; if (e.dataset.v !== v) { e.dataset.v = v; e.innerHTML = v + '<small>km/h</small>'; } } const r = W.road(me.x, me.z,me), n = me.deck?.road.n || (r && r.d < 9 ? W.roads.at(me.x, me.z).filter(s => s.n && !s.bridge).reduce((b, s) => { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, t = clamp(((me.x - s.x1) * dx + (me.z - s.z1) * dz) / (dx * dx + dz * dz), 0, 1), d = hyp(me.x - s.x1 - dx * t, me.z - s.z1 - dz * t); return d < b[0] ? [d, s.n] : b; }, [16, ''])[1] : ''); show('#street', !!n); if (n) text('#street', n);
  if (touch) { const nc = !c && !ruhe.busy && nearCar(), nb = !ruhe.busy && story.nearBy() || !nc && extra.nearBy(); show('#bUse', !!c || !!nc || !!nb); text('#bUse', c ? 'Raus' : nb ? nb[0] : 'Rein'); show('#bGo', !!c); show('#bBr', !!c); text('#bHb', c ? 'Drift' : 'Sprung'); } else if (!c && !(tipT > 0)) { const nb = !ruhe.busy && story.nearBy() || (ruhe.busy || !nearCar()) && extra.nearBy(); if (nb) tip('E: ' + nb[0], .3); else if (!ruhe.busy && nearCar()) { tip('E: Einsteigen', .3); } } if (G.bust > .5 && G.state === 'play') { tip('Fahr los, sonst haben sie dich!', .3); }
}

// ---------- Eigener Wagen: steht beim Start neben dir und kommt auf Zuruf
let myCar = null; function callCar() {
  const ok = (x, z, yaw) => { for (const o of [-1.5, 0, 1.5]) { const p = { x: x + Math.sin(yaw) * o, z: z + Math.cos(yaw) * o }, q = { ...p }; W.push(q, 1.15); if (hyp(q.x - p.x, q.z - p.z) > .02 || W.inWater(p.x, p.z) || hyp(p.x - me.x, p.z - me.z) < 2) return false; } return !cars.some(c => c !== myCar && hyp(c.x - x, c.z - z) < 4.5); };
  let b = null; W.nodes.forEach((n, i) => { if (hyp(n.x - me.x, n.z - me.z) > 90) return; for (const e of W.adj[i]) { if (e.c > 3) continue; const m = W.nodes[e.to], dx = (m.x - n.x) / e.len, dz = (m.z - n.z) / e.len, yaw = Math.atan2(dx, dz), o = laneCar(e); for (let d = 1; d < e.len; d += 2.5) { const x = n.x + dx * d - dz * o, z = n.z + dz * d + dx * o, q = hyp(x - me.x, z - me.z); if (q < 45 && (!b || q < b.q) && ok(x, z, yaw)) b = { x, z, yaw, q }; } } });
  if (!b || b.q > 16) for (let r = 3.5; r < 12 && !(b?.q <= 16); r += 1.5) for (let k = 0; k < 16; k++) { const a = me.yaw + k / 16 * 6.283, x = me.x + Math.sin(a) * r, z = me.z + Math.cos(a) * r; if (ok(x, z, me.yaw)) { b = { x, z, yaw: me.yaw, q: r }; break; } }
  if (!b) return false; if (myCar && cars.includes(myCar) && myCar !== me.car) dropCar(myCar); myCar = addCar('sport', b.x, b.z, b.yaw, { keep: 1, color: '#c8372d' }); return true;
}

// ---------- Start
async function boot() {
  const bar = $('#bar b');
  const load = file => holen(file);
  const [core,region,height,tiles,laeden,moebel,bridges,hot]=await Promise.all([load('city.json'),load('region.json'),loadTerrain(),load('ground/index.json'),load('laeden.json'),load('moebel.json'),load('bridges.json'),load('hotspots.json').catch(()=>null),...['500','600','700'].map(w=>document.fonts?.load(w+' 40px "Barlow Condensed"').catch(()=>0))]);
  height.underpasses(bridges.cut);
  const replaced=new Set(region[0].replaced);
  const data=core.filter((r,i)=>r.t!=='r' && r.t!=='m' && !(r.t==='b' && replaced.has(i))).concat(region);
  for(const r of data){
    if(r.t==='l' && r.ort && !r.n.includes('/') && !['Wasserturm Nordwolle','Heilig Geist','Delme Klinikum','Lutherkirche','St. Johannes','Graftanlagen'].includes(r.n))districts.add(r.n);
    if(r.t!=='r'||r.c>1||!r.n)continue;
    for(let i=2;i<r.p.length;i+=2){
      const x=r.p[i-2],z=r.p[i-1],dx=r.p[i]-x,dz=r.p[i+1]-z;
      if(Math.hypot(dx,dz)<260) continue;
      const X=(x+dx/2)/10,Z=(z+dz/2)/10;
      if(mapRoads.some(p=>p.n===r.n && hyp(X-p.x,Z-p.z)<440))continue;
      mapRoads.push({x:X,z:Z,n:r.n,angle:Math.atan(dz/(dx||.001))});
    }
  }
  bar.style.width='65%';
  text('#play', 'Häuser werden gebaut'); await new Promise(r => setTimeout(r, 40)); W = buildWorld(scene, data, touch, height, tiles, laeden, moebel, bridges.spans, hot); bar.style.width = '90%'; await new Promise(r => setTimeout(r, 20)); prerender();
  for (const r of data) if (r.t === 'r' && r.c === 2 && !r.u && r.w <= 7) for (let i = 0; i < r.p.length - 2; i += 2) { const ax = r.p[i] / 10, az = r.p[i + 1] / 10, dx = r.p[i + 2] / 10 - ax, dz = r.p[i + 3] / 10 - az, l = hyp(dx, dz); for (let d = 9; d < l - 8; d += 7) if (R() < .47) { const o = r.w / 2 + .67, s = r.o ? 1 : R() < .5 ? 1 : -1; parkSpots.push({ x: ax + dx * d / l - dz / l * o * s, z: az + dz * d / l + dx / l * o * s, yaw: Math.atan2(dx * s, dz * s), type: pick(['klein', 'klein', 'kombi', 'limo', 'limo', 'bulli', 'sport']), color: pick(COLORS) }); } }
  parkSpots.sort(() => R() - .5); parkSpots = parkSpots.filter(s => [-1.6,0,1.6].every(d => {
    const x=s.x+Math.sin(s.yaw)*d, z=s.z+Math.cos(s.yaw)*d, p={x,z};
    W.push(p,1.1);
    return hyp(p.x-x,p.z-z)<.05 && !W.inWater(x,z);
  }));
  me.fig = makeFigure({ shirt: "#2b3038", pants: "#36455e", hair: "#2a1d16", hood: 1, skin: "#e9b994" }); me.fig.visible = false; scene.add(me.fig); tBeam = beam(0xff5a36, 2.4); for (const k in JOBS) { const p = onRoad(JOBS[k].at); spots.push({ ...p, k, b: beam(JOBS[k].col) }); } { const p = onRoad('Feuerwehr'), e = W.adj[p.i][0]; spots.push({ ...p, paint: 1, b: beam(0x4aa3ff, 2.4) }); } for (const s of spots) s.b.position.set(s.x, 0, s.z);
  const moveStory = () => { }; story = makeStory({ G, me, cars, peds, W: () => W, scene, cam, snd, look, inp, keys, touch, tip, msg, pay, crime, harm, aim, puff, store, speed, save, endJob, moveStory, addCar, spawnRoad, party: () => extra.party(), follow(x, z) { if (!target) aim({ x, z, i: W.nearest(x, z) }); target.x = x; target.z = z; target.i = W.nearest(x, z); tBeam.position.set(x, 0, z); }, noAim() { target = null; route = null; } });
  extra = makeExtra({ G, me, cars, peds, W: () => W, scene, cam, snd, tip, msg, pay, store, save, story, addCar, speed, ren, sun, hemi, sky, touch, ruhe: () => ruhe, leben: () => leben, busy: () => msgT > 0 || G.state === 'talk', night: () => night });
  if (!story.done) { const s = { ...story.start, k: 'story', b: beam(0x5fd06a) }; s.b.position.set(s.x, 0, s.z); spots.push(s); }
  for(const name of Object.keys(W.land).sort((a,b)=>a.localeCompare(b,'de'))){
    $('#district').add(new Option(name,name));
  }
  stimmung = makeStimmung(W, scene, touch); makeTrain(); ruhe = makeRuhe({ leben: () => leben, G, me, cars, scene, cam, snd, tip, msg, store, save, keys, inp, look, touch, W, pay, extra, story, driveAI, enter, motorCar, laneCar, speed, spawnRoad, callCar, endJob, myCar: () => myCar, train: () => train, route: () => way ? route : null, job: () => job, camReset() { camP = null; }, scharf(v) { if (v) { G.q0 = G.q; G.q = 2; quality(); optik.level = 2; W.spiegel.value = 1; } else if (G.q0 !== undefined) { G.q = G.q0; G.q0 = undefined; quality(); } }, cockpit(v) { if (cockpit !== v) act.cockpit(); } }); leben = makeLeben({ G, me, peds, scene, cam, ren, snd, tip, msg, store, save, touch, W, extra, story, pay, night: () => night }); if (!W.hotspots) makeSigns(); drawPlaces();
  alltag = makeAlltag({ G, me, cars, scene, cam, ren, optik, snd, tip, msg, store, save, keys, inp, look, touch, W, pay, addCar, dropCar, enter, callCar, onRoad, story, extra, ruhe, myCar: () => myCar, places: () => places,
    heimSetzen(p) { const i = places.findIndex(q => /zuhause|daheim|home/i.test(q.n)); if (i >= 0) places[i] = p; else places.unshift(p); places = places.slice(0, 8); savePlaces(); },
    ziel(p) { if (p) aim(p); else { target = null; route = null; } }, strecke: () => target && route ? route.len : 0,
    aussteigen() { if (me.car) { me.car.vx = me.car.vz = me.car.f = 0; cockpit = false; leave(); } me.v = 0; }, camReset() { camP = null; }, schatten() { ren.shadowMap.autoUpdate = true; ren.shadowMap.needsUpdate = true; },
    beginnen() { if (job) endJob(false, ''); if (ruhe.busy) ruhe.ende(true); G.ruhe = true; G.heat = 0; G.hp = 100; if (story.S) story.S.out = false; }, beenden() { G.ruhe = ruhe.S.on; },
    loslegen() { show('#start', false); show('#pause', false); show('#hud', true); if (G.state === 'pause') snd.pause(false); G.state = 'play'; }, pauseZu() { show('#pause', false); }, weiter() { if (G.state === 'pause') { G.state = 'play'; snd.pause(false); } } });
  // Wollknäuel: fest verteilt auf Fuß- und Nebenwegen
  const cand = W.nodes.map((n, i) => ({ ...n, i })).filter(n => W.walk[n.i].length && W.walk[n.i].every(e => e.c >= 4) && n.x > W.b.x0 + 40 && n.x < W.b.x1 - 40 && n.z > W.b.z0 + 40 && n.z < W.b.z1 - 40), wg = new THREE.TorusKnotGeometry(.3, .13, 70, 6, 5, 7), wm = new THREE.MeshLambertMaterial({ color: 0xf08bb0, emissive: 0x7a2c4a }); let cur = cand[Math.floor(cand.length * .37)]; for (let k = 0; k < 20 && cur; k++) { const m = new THREE.Mesh(wg, wm); m.position.set(cur.x, 1, cur.z); scene.add(m); wools.push({ id: k, x: cur.x, z: cur.z, m }); let bd = -1, b = null; for (const q of cand) { const d = Math.min(...wools.map(w => hyp(w.x - q.x, w.z - q.z))); if (d > bd) { bd = d; b = q; } } cur = b; }
  text('#facts', `${W.count.toLocaleString('de-DE')} Gebäude. Straßen und Stadtgrenze aus OpenStreetMap (Geofabrik Niedersachsen). Im Kern stammen Gebäude, Gelände und Luftbilder aus LGLN-Daten. Außen sind Dächer, fehlende Höhen und Waldverteilung geschätzt. Im Spiel liegen Straßen weitgehend auf einer Ebene.`);
  G.fresh = 60; quality(); stabil = makeStabil({ G, W, scene, ren, touch, save, quality }); bildF = stabil.schutz(frame); if (abgestuerzt) tip('Zuletzt ist das Spiel abgestürzt. Es läuft jetzt im Sparmodus.', 8); bar.style.width = '100%'; show('#bar', false); const b = $('#play'); b.disabled = false; b.textContent = G.cash || G.done ? 'Weiterspielen' : 'Losgehen'; requestAnimationFrame(bildF);
  show('#drive',true);
  $('#drive').onclick = () => {
    snd.start();
    show('#start',false); show('#hud',true);
    G.state = 'play';
    // Freie Fahrt beginnt auf einem langen, geraden Stück Bremer Straße.
    let start;
    W.adj.forEach((edges,i)=>{
      for(const e of edges) {
        if (e.name!=='Bremer Straße' || e.c>3 || (start && start.len>=e.len)) continue;
        const a=W.nodes[i], b=W.nodes[e.to], dx=(b.x-a.x)/e.len,dz=(b.z-a.z)/e.len;
        const offset=laneCar(e);
        start={x:a.x+dx*e.len*.17-dz*offset,z:a.z+dz*e.len*.17+dx*offset,
               yaw:Math.atan2(dx,dz),len:e.len};
      }
    });
    if(!start) return b.onclick();
    const {x,z,yaw}=start;
    place(x,z);me.x=x;me.z=z;
    W.stream(x,z,far);
    myCar=addCar('sport',x,z,yaw,{keep:1,color:'#c8372d'});
    G.tipC=1;
    enter(myCar);
    act.cockpit();
    tip(touch ? 'Karte antippen und Ziel wählen.' : 'W/S Gas und Bremse · A/D lenken · M Ziel · R Radio · C Kamera',4);
  };
  show('#feier', true); $('#feier').onclick = () => { b.onclick(); G.hour = 18.6; ruhe.setOn(true); ruhe.TUN.bank(); };
  b.onclick = () => { snd.start(); show('#start', false); show('#hud', true); G.state = 'play'; if (places[0]) { place(places[0].x, places[0].z); me.x = places[0].x; me.z = places[0].z; look.yaw = me.yaw = places[0].a || 0; } else { place(-14, -262); me.x = -14; me.z = -268; look.yaw = me.yaw = Math.PI; } me.fig.visible = true; callCar(); if (myCar) look.yaw = Math.atan2(myCar.x - me.x, myCar.z - me.z); tip(touch ? 'Der rote Delme GT gehört dir: hingehen, „Rein“ tippen. Die Pistole ziehst du mit „Waffe“.' : 'Der rote Delme GT gehört dir, E steigt ein. Q zieht die Pistole, Mausklick schießt.', 8); };
}
$('#cab').onclick=act.cockpit; $('#lim').onclick=act.limiter;
snd.mix(store.levels,store.station);
for (const el of document.querySelectorAll('#mix input')) {
  const name=el.dataset.bus;
  el.value=snd.levels[name];
  el.nextElementSibling.value=el.value+' %';
  el.oninput=()=>{
    el.nextElementSibling.value=el.value+' %';
    snd.mix({[name]:el.valueAsNumber});
    store.levels={...snd.levels};
    save();
  };
}
$('#nowPlaying').onclick=act.radio;
$('#padd').onclick = () => { const n = $('#pname').value.trim().slice(0, 24) || 'Zuhause'; const o = me.car || me; places.push({ n, x: +o.x.toFixed(1), z: +o.z.toFixed(1), a: +look.yaw.toFixed(2) }); places = places.slice(-8); $('#pname').value = ''; savePlaces(); }; $('#mini').onclick = $('#mMap').onclick = $('#mapx').onclick = () => act.map(); $('#mRad').onclick = act.radio; $('#mPau').onclick = $('#pGo').onclick = act.pause; $('#bUse').onclick = act.use; $('#pQ').onclick = () => { G.q = (G.q + 1) % 3; quality(); save(); }; $('#pS').onclick = e => { G.muted = !G.muted; snd.mute(G.muted); e.target.textContent = G.muted ? 'Ton an' : 'Ton aus'; }; $('#pM').onclick = e => { store.mus = snd.music(); e.target.textContent = store.mus ? 'Musik aus' : 'Musik an'; save(); }; if (store.mus === false) { snd.music(false); $('#pM').textContent = 'Musik an'; } $('#pW').onclick = () => { tip('Wetter: ' + extra.nextW(), 3); act.pause(); }; $('#pA').onclick = () => { if (me.car) tip('Du sitzt schon in einem Fahrzeug.', 3); else if (callCar()) { look.yaw = Math.atan2(myCar.x - me.x, myCar.z - me.z); tip('Dein Delme GT steht bereit.', 3); } else tip('Hier ist kein Platz. Geh näher an eine Straße.', 3); act.pause(); }; $('#pT').onclick = () => { G.hour += 3; tip(`Es ist jetzt ${Math.floor(G.hour % 24)} Uhr.`, 3); act.pause(); }; $('#pR').onclick = () => { const p = { x: me.x, z: me.z }; if (me.car) { const c = me.car, i = W.nearest(p.x, p.z), n = W.nodes[i], e = W.adj[i][0], m = W.nodes[e.to]; c.x = n.x; c.z = n.z; c.vx = c.vz = 0; c.yaw = Math.atan2(m.x - n.x, m.z - n.z); } else place(p.x, p.z); act.pause(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') act.pause(); });
window.claude?.hot?.snapshot?.(() => ({ cash: G.cash, wool: [...G.wool], done: G.done, q: G.q }));
boot().catch(e => { $('#play').textContent = 'Laden fehlgeschlagen'; ladefehler(e); });
if (location.hostname === 'localhost') window.dbg = { get rs() { return rs; }, get ruhe() { return ruhe; }, get leben() { return leben; }, optik, get stimmung() { return stimmung; }, scene, sun, sunV, G, me, cars, peds, act, get W() { return W; }, look, keys, inp, enter, startJob, world, addCar, cam, ren, get job() { return job; }, get target() { return target; }, get route() { return route; }, get places() { return places; }, get train() { return train; }, get spots() { return spots; }, get story() { return story; }, get extra() { return extra; }, get alltag() { return alltag; }, callCar, get myCar() { return myCar; }, endJob, crime, place };
