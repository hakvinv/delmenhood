import * as THREE from 'three';
// Bäume: feine Laubtriebe mit weicher Kugelnormale, schlanke Stämme mit Rinde, in der Ferne Bildkarten statt Aufploppen.
export const LAUB = { uJ: { value: 0 }, uMe: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uZeit: { value: 0 } };
let seed = 4711; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, T2 = Math.PI * 2;

function blattBild(mobile) {
  const S = mobile ? 256 : 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), k = S / 512;
  g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a = rnd() * T2, r = (90 + rnd() * 120) * k; g.strokeStyle = '#6b5f47'; g.lineWidth = (1.5 + rnd() * 2.5) * k; g.beginPath(); g.moveTo(S / 2, S / 2); g.quadraticCurveTo(S / 2 + Math.cos(a + .4) * r * .5, S / 2 + Math.sin(a + .4) * r * .5, S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r); g.stroke(); }
  const n = mobile ? 1000 : 2100; for (let i = 0; i < n; i++) { const t = rnd() * T2, q = Math.pow(rnd(), .56), rand = .80 + .20 * Math.sin(t * 7 + 1) * Math.sin(t * 3), r = q * 236 * rand * k, x = S / 2 + Math.cos(t) * r, y = S / 2 + Math.sin(t) * r, l = (8 + rnd() * 7) * k * (mobile ? 1.35 : 1), v = 120 + 105 * i / n * (.55 + .45 * rnd()) + rnd() * 26 | 0; g.save(); g.translate(x, y); g.rotate(rnd() * T2); g.fillStyle = `rgb(${v},${v},${v * .84 | 0})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * .62, l, 0); g.quadraticCurveTo(0, l * .62, -l, 0); g.fill(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Kronenformen: Halbachsen, Mitte, Auswahl der Triebe
const ARTEN = [{ n: 'Linde', r: [1.85, 2.15, 1.85], m: 4.35, f: y => 1 - .16 * Math.max(0, y) }, { n: 'Eiche', r: [2.25, 1.85, 2.25], m: 4.55, f: y => 1 }, { n: 'Hainbuche', r: [1.45, 2.45, 1.45], m: 4.1, f: y => 1 - .3 * Math.max(0, y) }];
function krone(A, mobile) {
  const p = [], n = [], u = [], c = [], ix = [], N = mobile ? 26 : 62; const knoten = Array.from({ length: 7 }, (_, i) => { const a = i * 2.4, y = -.45 + i * .2; return [Math.cos(a) * .55, y, Math.sin(a) * .55]; });
  for (let i = 0; i < N; i++) { const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), t = i * 2.39996, k = (i % 4 === 0 ? .42 : .74) + rnd() * .22, f = A.f(y), d = [Math.cos(t) * r * f, y, Math.sin(t) * r * f], kn = knoten[i % 7], o = [(d[0] * k + kn[0] * .16) * A.r[0], A.m + (d[1] * k + kn[1] * .1) * A.r[1], (d[2] * k + kn[2] * .16) * A.r[2]], s = (mobile ? 1.02 : .74) + rnd() * .30, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(d[0] + rnd() * 1.3 - .65, d[1] * .7 + rnd() * 1.1 - .4, d[2] + rnd() * 1.3 - .65).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rnd() * T2)), b = p.length / 3;
    for (const [x, z, U, V] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { const v = new THREE.Vector3(x * s, z * s, 0).applyQuaternion(q), P = [o[0] + v.x, o[1] + v.y, o[2] + v.z], N_ = new THREE.Vector3(P[0] / A.r[0], (P[1] - A.m) / A.r[1] + .28, P[2] / A.r[2]), l = N_.length(), sh = .40 + .60 * Math.min(1, Math.max(0, l * .66 + (P[1] - A.m) / A.r[1] * .30)); N_.normalize(); p.push(...P); n.push(N_.x, N_.y, N_.z); u.push(U, V); c.push(sh, sh, sh); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g;
}
function stamm(A, mobile) {
  const p = [], n = [], ix = [], R = mobile ? 6 : 9, rohr = (P, r) => { const s = p.length / 3; P.forEach((q, j) => { const d = new THREE.Vector3(...P[Math.min(P.length - 1, j + 1)]).sub(new THREE.Vector3(...P[Math.max(0, j - 1)])).normalize(), a = new THREE.Vector3(d.z, 0, -d.x); if (a.lengthSq() < .001) a.set(1, 0, 0); a.normalize(); const b = new THREE.Vector3().crossVectors(d, a); for (let i = 0; i <= R; i++) { const t = i / R * T2, v = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)), w = r[j] * (j === 0 ? 1 + .16 * Math.sin(t * 5) : 1); p.push(q[0] + v.x * w, q[1] + v.y * w, q[2] + v.z * w); n.push(v.x, v.y, v.z); } }); for (let j = 0; j < P.length - 1; j++) for (let i = 0; i < R; i++) { const a = s + j * (R + 1) + i, b = a + R + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } };
  rohr([[0, -.05, 0], [0, .16, 0], [.015, 1.2, .01], [-.01, 2.4, .02], [.03, 3.6, -.02], [0, 5.1, 0]], [.235, .165, .135, .115, .085, .025]);
  if (!mobile) for (let i = 0; i < 7; i++) { const a = i * 2.4 + .3, y = 1.95 + i * .30, l = .95 + (i % 3) * .22, m = A.r[0] / 1.9; rohr([[Math.cos(a) * .07, y, Math.sin(a) * .07], [Math.cos(a) * l * .5 * m, y + .52, Math.sin(a) * l * .5 * m], [Math.cos(a + .2) * l * m, y + 1.25, Math.sin(a + .2) * l * m]], [.062, .040, .012]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g;
}
// Bildkarte für die Ferne: gleiche Farben, von oben beleuchtet
function fernBild(A) { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d'), Y = y => 192 - y * 27, X = x => 64 + x * 27; g.strokeStyle = '#5a5142'; g.lineWidth = 7; g.beginPath(); g.moveTo(64, 192); g.lineTo(64, Y(4)); g.stroke(); for (let i = 0; i < 900; i++) { const t = rnd() * T2, q = Math.sqrt(rnd()), dy = Math.sin(t) * q, f = A.f(dy), x = Math.cos(t) * q * f * (A.r[0] + .28), y = A.m + dy * (A.r[1] + .22), h = .30 + .55 * (dy * .5 + .5) + .12 * rnd() - .10 * Math.max(0, x / A.r[0]), v = 235 * h | 0; g.fillStyle = `rgb(${v},${v},${v * .86 | 0})`; g.beginPath(); g.ellipse(X(x), Y(y), 5 + rnd() * 3, 3.4 + rnd() * 2, rnd() * 3, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function fernGeo() { const p = [], n = [], u = [], ix = []; for (let i = 0; i < 2; i++) { const a = i * Math.PI / 2, b = p.length / 3; for (const [x, y, U, V] of [[-1, 0, 0, 0], [1, 0, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) { p.push(Math.cos(a) * x * 2.37, y * 7.11, Math.sin(a) * x * 2.37); n.push(0, 1, 0); u.push(U, V); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; }

const SCHNEE = 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.58,.63,.71)*(.55+.45*diffuseColor.g/(diffuseColor.r+diffuseColor.g+diffuseColor.b+.01)*2.4),uSnow*smoothstep(-.1,.75,vUp)*.82);';
// Nur was zwischen Kamera und Figur mitten im Bild hängt, wird durchscheinend; das Raster wandert je Bild und verschwimmt zeitlich
const FREI = `#include <clipping_planes_fragment>
  {float q=length(vViewPosition);if(q<uMe||q<1.8){vec2 m=(gl_FragCoord.xy/uRes-.5)*vec2(uRes.x/uRes.y,1.);float k=min(smoothstep(.5,1.6,q),max(smoothstep(.20,.46,length(m)),smoothstep(uMe-1.2,uMe,q))),n=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy)+uJ*5.588238,vec2(.06711056,.00583715))));if(n>k)discard;}}`;
export function laubMat(o, SNOW, NOISE, art = 'laub') {
  const m = new THREE.MeshLambertMaterial(o); m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uSnow: SNOW }, LAUB); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;varying vec3 vB;uniform float uZeit;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vUp=normal.y;vB=position;
      #ifdef USE_INSTANCING
      {vec2 w=instanceMatrix[3].xz;float a=${art === 'fern' ? '0.' : 'max(0.,position.y-1.8)*.012'};transformed.xz+=a*vec2(sin(uZeit*1.1+w.x*.21+position.y*.4)+.5*sin(uZeit*2.7+w.y*.4+position.x),cos(uZeit*.9+w.y*.17+position.y*.3));}
      #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;varying vec3 vB;uniform float uSnow,uJ,uMe;uniform vec2 uRes;' + NOISE).replace('#include <clipping_planes_fragment>', art === 'fern' ? '#include <clipping_planes_fragment>' : FREI)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (art === 'stamm' ? `{float px=max(length(dFdx(vB)),length(dFdy(vB))),a=atan(vB.z,vB.x),fd=1.-smoothstep(.01,.05,px);float r=ns(vec2(a*7.,vB.y*2.3))*.6+ns(vec2(a*15.,vB.y*6.))*.4;diffuseColor.rgb*=mix(.92,.55+.85*r,fd);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.13,.045),.35*smoothstep(.55,.9,ns(vec2(a*2.,vB.y*1.4)+3.))*smoothstep(1.8,.2,vB.y));}` : '') + SCHNEE)
      .replace('#include <normal_fragment_begin>', art === 'stamm' ? '#include <normal_fragment_begin>' : 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;');
    // Dünne Blätter im Gegenlicht. directLight enthält hier bereits
    // den Schatten der letzten (einzigen) gerichteten Lichtquelle.
    if (art !== 'stamm') s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `
      #include <lights_fragment_end>
      #if NUM_DIR_LIGHTS > 0
        float forwardLight=max(dot(normalize(-vViewPosition),directLight.direction),0.);
        float backLight=max(dot(-normal,directLight.direction),0.);
        float scatter=(.045+.32*pow(forwardLight,4.))*(.32+.68*backLight);
        reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*
          vec3(1.35,1.18,.38)*scatter*(1.-uSnow);
      #endif`);
  }; return m;
}
export function makeBaeume(tl, inst, mobile, SNOW, NOISE) {
  const map = blattBild(mobile), rinde = ['#5f564a', '#6a6153', '#574f45'], gruen = ['#5d7a38', '#6c8745', '#54703a', '#7b8f47', '#668041'].map(c => new THREE.Color(c)), je = ARTEN.map(() => []);
  for (const t of tl) { const i = t.s > 2.6 ? (t.r * 100 | 0) % 2 : (t.r * 77 | 0) % 3; t.a = i; t.w = Math.min(2.5, Math.max(.6, t.s * (.80 + .34 * (t.r * 31 % 1)))); je[i].push(t); }
  const setz = (d, q) => { d.rotation.y = q.r * 6.28; d.scale.set(q.w, q.s, q.w); d.position.set(q.x, 0, q.z); }, col = (d, q, im, i) => { setz(d, q); im.setColorAt(i, gruen[(q.r * 50 | 0) % 5]); };
  ARTEN.forEach((A, i) => { const l = je[i]; if (!l.length) return; inst(l, stamm(A, mobile), laubMat({ color: rinde[i] }, SNOW, NOISE, 'stamm'), setz, true, 190, mobile ? 260 : 380);
    inst(l, krone(A, mobile), laubMat({ vertexColors: true, map, alphaTest: .40, side: THREE.DoubleSide, forceSinglePass: true }, SNOW, NOISE), col, true, 190, mobile ? 260 : 380);
    inst(l, fernGeo(), laubMat({ map: fernBild(A), alphaTest: .5, side: THREE.DoubleSide, forceSinglePass: true }, SNOW, NOISE, 'fern'), col, false, 190, 1300, mobile ? 260 : 380); });
  return { map, gruen };
}
// Büsche: niedrige, dichte Kuppel aus denselben Trieben
export function strauch(mobile) { const g = krone({ r: [.62, .55, .62], m: 0, f: () => 1 }, mobile), p = g.attributes.position; for (let i = 0; i < p.count; i += 4) { const o = [0, 0, 0]; for (let j = 0; j < 4; j++) { o[0] += p.getX(i + j) / 4; o[1] += p.getY(i + j) / 4; o[2] += p.getZ(i + j) / 4; } for (let j = 0; j < 4; j++) p.setXYZ(i + j, o[0] + (p.getX(i + j) - o[0]) * .62, o[1] + (p.getY(i + j) - o[1]) * .62, o[2] + (p.getZ(i + j) - o[2]) * .62); } return g; }
