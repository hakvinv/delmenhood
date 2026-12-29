import * as THREE from 'three';

// Figuren aus einem Stück: ein Netz, elf Gelenke, weiche Übergänge an Knie und Ellbogen.
// Alle Maße in Metern, Blick nach +z. Die Personen sind erfunden.
const J = [['hips', 0, .94, 0, -1], ['spine', 0, 1.1, 0, 0], ['head', 0, 1.5, 0, 1],
  ['la', -.19, 1.405, 0, 1], ['lf', -.2, 1.125, 0, 3], ['ra', .19, 1.405, 0, 1], ['rf', .2, 1.125, 0, 5],
  ['ll', -.09, .9, 0, 0], ['ls', -.095, .5, 0, 7], ['rl', .09, .9, 0, 0], ['rs', .095, .5, 0, 9]];
const HIP = 0, SPINE = 1, HEAD = 2;
const C = new THREE.Color();

class Body {
  constructor() { this.p = []; this.c = []; this.si = []; this.sw = []; this.i = []; }
  v(x, y, z, col, shade, w) {
    this.p.push(x, y, z); C.set(col); this.c.push(C.r * shade, C.g * shade, C.b * shade);
    const [a, b = a, t = 0] = w; this.si.push(a, b, 0, 0); this.sw.push(1 - t, t, 0, 0); return this.p.length / 3 - 1;
  }
  // Schnitte: [y, Mitte x, Mitte z, Radius x, Radius z, Helligkeit]; e formt vom Oval zum Rechteck
  loft(S, n, col, weight, e = 1, caps = 3) {
    const base = this.p.length / 3;
    for (const [y, x, z, rx, rz, s = 1] of S) for (let k = 0; k < n; k++) {
      const a = k / n * 6.28318, c = Math.cos(a), q = Math.sin(a), X = Math.sign(c) * Math.abs(c) ** e, Z = Math.sign(q) * Math.abs(q) ** e;
      this.v(x + X * rx, y, z + Z * rz, col, s, weight(y));
    }
    const up = S[1][0] > S[0][0];
    for (let r = 0; r < S.length - 1; r++) for (let k = 0; k < n; k++) {
      const a = base + r * n + k, b = base + r * n + (k + 1) % n, c = a + n, d = b + n;
      up ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c);
    }
    for (const end of [0, 1]) if (caps & (end + 1)) {
      const s = S[end ? S.length - 1 : 0], m = this.v(s[1], s[0], s[2], col, s[5] ?? 1, weight(s[0])), o = base + (end ? (S.length - 1) * n : 0);
      for (let k = 0; k < n; k++) { const a = o + k, b = o + (k + 1) % n; (end ? up : !up) ? this.i.push(m, b, a) : this.i.push(m, a, b); }
    }
  }
  // Fertige Teilgeometrie an ein Gelenk hängen
  add(g, col, bone, shade = () => 1) {
    const base = this.p.length / 3, a = g.attributes.position, ix = g.index;
    for (let k = 0; k < a.count; k++) this.v(a.getX(k), a.getY(k), a.getZ(k), col, shade(a.getX(k), a.getY(k), a.getZ(k)), [bone]);
    if (ix) for (let k = 0; k < ix.count; k++) this.i.push(base + ix.getX(k)); else for (let k = 0; k < a.count; k++) this.i.push(base + k);
  }
  geo() {
    const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
    f('position', this.p, 3); f('color', this.c, 3); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4)); f('skinWeight', this.sw, 4); g.setIndex(this.i); g.computeVertexNormals(); return g;
  }
}
const ball = (x, y, z, a, b, c, n = 10, m = 8) => new THREE.SphereGeometry(1, n, m).scale(a, b, c).translate(x, y, z);
const bend = (up, lo, y, r = .055) => h => { const t = Math.min(1, Math.max(0, (y + r - h) / (2 * r))); return [up, lo, t * t * (3 - 2 * t)]; };

function build(o) {
  const B = new Body(), f = o.fem, W = o.wide, one = b => () => [b];
  const trunk = h => { const t = Math.min(1, Math.max(0, (h - .97) / .16)); return [HIP, SPINE, t]; };
  // Beine und Schuhe
  for (const [s, up, lo] of [[-1, 7, 8], [1, 9, 10]]) {
    const w = bend(up, lo, .5), x = s * .09, k = o.loose ? 1.22 : 1;
    if (o.shorts) {
      B.loft([[.93, x, 0, .088 * W, .098, .8], [.8, x * 1.05, 0, .088 * W, .095], [.56, x * 1.1, .004, .083, .086, 1.05], [.53, x * 1.1, .004, .08, .083, .6]], 12, o.pants, w, 1);
      B.loft([[.56, x * 1.08, 0, .055, .06], [.48, x * 1.06, .004, .05, .055], [.37, x * 1.06, -.012, .052, .06], [.2, x * 1.06, -.002, .036, .04], [.07, x * 1.06, 0, .034, .04]], 10, o.skin, w, 1);
    } else B.loft([[.94, x * .98, 0, .09 * W, .1, .72], [.84, x, -.004, .092 * W, .1, .92], [.68, x * 1.04, 0, .076 * k, .083 * k, 1], [.53, x * 1.06, .006, .062 * k, .066 * k, 1.04], [.47, x * 1.06, .004, .06 * k, .063 * k, .9], [.34, x * 1.06, -.01, .06 * k, .066 * k, 1], [.16, x * 1.06, -.002, .05 * k, .056 * k, .94], [.075, x * 1.06, .004, .055 * k, .062 * k, .7]], 12, o.pants, w, 1);
    const sx = x * 1.08;
    B.loft([[.0, sx, .045, .043, .128], [.028, sx, .045, .046, .133]], 14, o.sole, one(lo), .8);
    B.loft([[.028, sx, .042, .043, .127, .85], [.06, sx, .034, .042, .116], [.09, sx, .0, .04, .078, 1.05], [.125, sx, -.02, .038, .05, .8]], 14, o.shoe, one(lo), .85);
  }
  // Rumpf
  const sh = f ? .168 : .19, wa = f ? .118 : .14 * W, hp = f ? .158 : .15 * W, by = o.belly || 0;
  B.loft([[.86, 0, -.004, hp * .86, .1, .6], [.92, 0, -.006, hp, .112, .85], [1, 0, 0, hp * .97, .108 + by * .5, .95]], 16, o.pants, trunk, .86);
  const hem = o.top === 'coat' ? .62 : .9, T = [];
  if (o.top === 'coat') T.push([.62, 0, 0, .2, .165, .55], [.72, 0, 0, .19, .155, .9]);
  T.push([hem < .9 ? .9 : .9, 0, 0, hp + .022, .124 + by, o.top === 'coat' ? 1 : .6], [.95, 0, .002, hp + .02, .125 + by, 1], [1.08, 0, .006, wa + .03, .12 + by, .98], [1.2, 0, .008, sh * .93, f ? .13 : .126, 1.02], [1.3, 0, .004, sh * 1.02, f ? .134 : .124, 1.05], [1.385, 0, -.006, sh * .98, .102, 1.05], [1.43, 0, -.012, sh * .7, .078, 1.02], [1.465, 0, -.012, .074, .066, .82]);
  B.loft(T, 18, o.shirt, trunk, .84);
  if (o.top === 'jacket' || o.top === 'coat') { // offene Jacke: Pullover und Reißverschlusskante
    B.loft([[.96, 0, .112 + by, .03, .03, .8], [1.1, 0, .112 + by * .9, .034, .027], [1.28, 0, .114, .042, .026], [1.42, 0, .062, .05, .024, .85]], 8, o.under, trunk, .8);
    for (const s of [-1, 1]) B.loft([[1.32, s * .056, .108, .016, .02], [1.42, s * .06, .066, .018, .022], [1.475, s * .05, .02, .018, .04]], 6, o.trim, one(SPINE), 1);
  }
  if (o.top === 'hoodie') {
    B.loft([[1.4, 0, -.055, .125, .068, .8], [1.45, 0, -.07, .13, .074], [1.5, 0, -.075, .105, .06, .9], [1.52, 0, -.07, .07, .04, .55]], 14, o.shirt, one(SPINE), .9);
    B.loft([[.98, 0, .116 + by, .1, .016, .75], [1.1, 0, .118 + by, .082, .016, .92]], 10, o.shirt, trunk, .7);
    if (o.mark) B.add(new THREE.BoxGeometry(.13, .035, .012).translate(0, 1.255, .135), o.mark, SPINE);
    for (const s of [-1, 1]) B.loft([[1.27, s * .03, .132, .004, .004], [1.41, s * .035, .1, .004, .004]], 5, '#e9e6de', one(SPINE), 1);
  }
  if (o.pack) { B.loft([[1.0, 0, -.18, .13, .065, .7], [1.05, 0, -.19, .145, .085], [1.28, 0, -.185, .14, .08], [1.38, 0, -.165, .1, .055, 1.1]], 12, o.pack, one(SPINE), .7); for (const s of [-1, 1]) B.loft([[1.06, s * .12, .11, .018, .02], [1.3, s * .118, .124, .018, .014], [1.43, s * .105, .04, .02, .06]], 6, o.pack, one(SPINE), .8); }
  if (o.scarf) B.loft([[1.42, 0, -.004, .095, .092, .7], [1.46, 0, 0, .1, .096], [1.51, 0, .004, .082, .082, .8]], 14, o.scarf, one(SPINE), 1);
  // Arme und Hände
  for (const [s, up, lo] of [[-1, 3, 4], [1, 5, 6]]) {
    const w = bend(up, lo, 1.125), x = s * .19, r = f ? .86 : 1, bare = o.top === 'tee';
    const a = [[1.435, x * .82, -.006, .04 * r, .05 * r], [1.415, x * .98, -.004, .06 * r, .064 * r, 1.03], [1.36, x * 1.06, 0, .062 * r, .066 * r, 1.02], [1.24, x * 1.07, 0, .054 * r, .057 * r]];
    const d = bare ? 1 : 1.12;
    if (bare) { B.loft([...a, [1.21, x * 1.07, 0, .058 * r, .06 * r, .7]], 12, o.shirt, w); B.loft([[1.25, x * 1.07, 0, .042 * r, .045 * r], [1.13, x * 1.08, -.002, .038 * r, .04 * r], [1.05, x * 1.08, .004, .037 * r, .04 * r], [.89, x * 1.09, .008, .025, .028]], 10, o.skin, w); }
    else B.loft([...a, [1.13, x * 1.08, -.002, .046 * r * d, .05 * r * d, .93], [1.04, x * 1.08, .004, .044 * r * d, .048 * r * d], [.905, x * 1.09, .008, .036 * d, .04 * d, .95], [.885, x * 1.09, .008, .032 * d, .036 * d, .65]], 12, o.shirt, w);
    B.loft([[.9, x * 1.09, .008, .023, .028, .85], [.86, x * 1.09, .012, .023, .04], [.81, x * 1.08, .017, .021, .043], [.765, x * 1.05, .022, .017, .034, .92], [.745, x * 1.03, .024, .01, .02, .8]], 9, o.glove || o.skin, one(lo));
    B.loft([[.87, x * 1.07 - s * .01, .042, .011, .012], [.815, x * 1.03 - s * .012, .06, .01, .011, .9]], 6, o.glove || o.skin, one(lo));
  }
  // Hals und Kopf
  B.loft([[1.43, 0, -.012, .056, .058, .7], [1.49, 0, -.008, .048 * (f ? .9 : 1), .052, .78], [1.56, 0, 0, .047, .055, .8]], 12, o.skin, h => [SPINE, HEAD, h > 1.47 ? 1 : 0]);
  const hd = new THREE.SphereGeometry(1, 22, 18), a = hd.attributes.position, cy = 1.637;
  for (let k = 0; k < a.count; k++) {
    let x = a.getX(k), y = a.getY(k), z = a.getZ(k); const jaw = Math.max(0, -y), front = Math.max(0, z);
    x *= .077 * (1 - jaw * jaw * (f ? .42 : .3)); z = z * (z > 0 ? .092 : .1) * (1 - jaw * .22) + jaw * front * .02; if (z > 0 && y > -.35 && y < .28) z -= Math.max(0, .5 - Math.abs(Math.abs(x) - .031) / .03) * .012 * (1 - Math.abs(y - .02) * 2.4 > 0 ? 1 - Math.abs(y - .02) * 2.4 : 0);
    a.setXYZ(k, x, cy + y * .118, z + .008);
  }
  B.add(hd, o.skin, HEAD, (x, y, z) => .86 + .16 * Math.min(1, Math.max(0, (y - 1.52) / .16)) - (o.beard && z > .0 && y < 1.605 && y > 1.5 ? .42 : 0));
  B.loft([[1.665, 0, .094, .008, .008], [1.635, 0, .103, .011, .013], [1.612, 0, .1, .016, .013, .9], [1.603, 0, .092, .012, .008, .7]], 7, o.skin, one(HEAD));
  B.add(ball(0, 1.578, .0935, .023, .0055, .008, 8, 5), f ? '#a8504e' : '#9a5f50', HEAD);
  for (const s of [-1, 1]) {
    B.add(ball(s * .031, 1.654, .0855, .0145, .0085, .01, 9, 6), '#f3f0ea', HEAD); B.add(ball(s * .031, 1.654, .0925, .0066, .0072, .005, 8, 6), o.eye, HEAD);
    B.add(ball(s * .032, 1.6735, .0915, .0195, .0036, .007, 8, 4), o.hair, HEAD, () => .8); B.add(ball(s * .078, 1.638, .0, .011, .029, .018, 7, 6), o.skin, HEAD, () => .88);
  }
  if (o.glasses) for (const s of [-1, 1]) { B.add(new THREE.TorusGeometry(.021, .0025, 5, 14).translate(s * .031, 1.653, .104), '#22252a', HEAD); B.add(new THREE.BoxGeometry(.003, .004, .1).translate(s * .068, 1.66, .05), '#22252a', HEAD); }
  // Haare und Kopfbedeckung
  const cap = (k, low, dz = 0, n = 18) => { const g = new THREE.SphereGeometry(1, n, 10, 0, 6.2832, 0, low), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), lift = z > .25 && y < .52 ? (z - .25) * .075 : 0; q.setXYZ(i, x * .0815 * k, 1.64 + y * .124 * k + lift, z * .1 * k + dz + .002); } return g; };
  const tex = (x, y, z) => .82 + .3 * Math.abs(Math.sin(x * 160 + z * 90)) * (.6 + 3 * Math.max(0, y - 1.66));
  if (o.hat === 'beanie') { B.add(cap(1.1, 1.62, -.004), o.hatC, HEAD, (x, y) => y < 1.655 ? .72 : 1); B.add(ball(0, 1.785, -.01, .026, .024, .026, 8, 6), o.hatC, HEAD); }
  else if (o.hat === 'cap') { B.add(cap(1.09, 1.5, -.004), o.hatC, HEAD); const g = new THREE.CylinderGeometry(.075, .078, .008, 18, 1, false, -1.35, 2.7).scale(1, 1, 1.25).rotateX(.16).translate(0, 1.668, .075); B.add(g, o.hatC, HEAD, () => .8); B.loft([[1.6, 0, -.05, .074, .05], [1.66, 0, -.04, .08, .064]], 12, o.hair, one(HEAD)); }
  else if (o.style !== 'bald') {
    B.add(cap(1.045, o.style === 'long' ? 1.68 : 1.55), o.hair, HEAD, tex);
    B.loft(o.style === 'long' ? [[1.4, 0, -.075, .1, .038, .7], [1.5, 0, -.07, .098, .05, .9], [1.6, 0, -.045, .092, .062, 1], [1.7, 0, -.02, .083, .08, 1]] : [[1.55, 0, -.045, .056, .05, .75], [1.6, 0, -.036, .074, .066, .9], [1.68, 0, -.02, .081, .084, 1]], 14, o.hair, one(HEAD));
    if (o.style === 'long') for (const s of [-1, 1]) B.loft([[1.44, s * .078, -.01, .02, .035, .75], [1.56, s * .084, .0, .017, .04, .95], [1.68, s * .078, .012, .016, .045, 1.05]], 8, o.hair, one(HEAD));
    if (o.style === 'bun') B.add(ball(0, 1.735, -.095, .042, .04, .04, 9, 7), o.hair, HEAD, tex);
    if (o.style === 'top') B.loft([[1.72, 0, .014, .07, .08, .95], [1.765, 0, .018, .062, .072, 1.05], [1.79, 0, .006, .036, .046, 1.1]], 12, o.hair, one(HEAD), .85);
  }
  return B.geo();
}

const pick = a => a[Math.random() * a.length | 0], chance = p => Math.random() < p;
const SKIN = ['#e9b994', '#d9a57c', '#c98d63', '#8d5a3a', '#f0c8a6', '#a86f49'], HAIR = ['#2a1d16', '#4a3020', '#6e4a2a', '#c9a15a', '#17130f', '#8d8a86', '#8a3f22'];
const SHIRT = ['#2f4f7e', '#8e2f2a', '#d8d2c4', '#3f5b46', '#b98a2c', '#4d3a58', '#35383f', '#7d5566', '#6a7480', '#c7b299'], PANTS = ['#27303f', '#34353a', '#5e5340', '#1c1e22', '#4a5a72', '#7a756b'];
const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
let inverses = null;

export function makeFigure(o = {}) {
  const f = o.fem ?? (o.hood || o.shirt ? false : chance(.5)), given = !!o.shirt;
  const q = { fem: f, wide: o.wide || (f ? .95 : .96 + Math.random() * .14), belly: given ? 0 : chance(.22) ? .035 : 0, skin: o.skin || pick(SKIN), hair: o.hair || pick(HAIR), shirt: o.shirt || pick(SHIRT), pants: o.pants || pick(PANTS),
    under: pick(['#d9d5ca', '#7b8590', '#2d3036', '#a5533f']), trim: '#25272b', shoe: given ? '#e8e5dd' : pick(['#e8e5dd', '#24262a', '#5c3f2a', '#8f9499', '#7b2b2b']), sole: '#d9d6cd', eye: pick(['#3a2a1c', '#3f5a6e', '#4c5b3c']),
    top: o.top || (o.hood ? 'hoodie' : given ? 'jacket' : pick(['jacket', 'jacket', 'hoodie', 'coat', 'tee', 'jacket'])), style: o.style || (f ? pick(['long', 'long', 'bun', 'short']) : given ? 'top' : pick(['short', 'short', 'top', 'bald'])), mark: o.hood ? '#f7c800' : null, loose: given ? 0 : chance(.4) };
  if (!given) { if (chance(.2)) { q.hat = pick(['beanie', 'cap']); q.hatC = pick(SHIRT); } q.beard = !f && chance(.35); q.glasses = chance(.2); if (chance(.18)) q.pack = pick(['#2b3a4d', '#4b4338', '#6d2d2d']); if (chance(.15)) q.scarf = pick(SHIRT); if (q.top === 'tee' && chance(.4)) q.shorts = 1; }
  if (o.boss) { q.belly = .06; q.wide = 1.16; q.beard = 1; }
  const g = new THREE.Group(), G = new THREE.Group(), b = J.map(([n, x, y, z, p]) => { const k = new THREE.Bone(); const P = p < 0 ? [0, 0, 0, 0] : J[p]; k.name = n; k.position.set(x - P[1], y - P[2], z - P[3]); return k; });
  J.forEach(([, , , , p], i) => p < 0 ? G.add(b[i]) : b[p].add(b[i])); g.add(G); g.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(b, inverses || undefined); inverses ||= sk.boneInverses;
  const m = new THREE.SkinnedMesh(build(q), mat); m.castShadow = true; m.receiveShadow = true; m.bind(sk, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 1.6); G.add(m);
  g.userData = { G, mesh: m, B: b, L: [b[7], b[9]], K: [b[8], b[10]], A: [b[3], b[5]], E: [b[4], b[6]], ph: Math.random() * 6, t: Math.random() * 9 };
  if (!given) g.scale.setScalar(f ? .92 + Math.random() * .06 : .97 + Math.random() * .08); return g;
}
// Kleidung wechseln, Gelenke und Waffe bleiben
export function dress(g, o) { const n = makeFigure(o), u = g.userData; u.mesh.geometry.dispose(); u.mesh.geometry = n.userData.mesh.geometry; }

export function animFigure(g, v, dt, down) {
  const u = g.userData, [hips, spine, head] = u.B; u.t += dt; const go = v > .2, run = Math.min(1, Math.max(0, (v - 2.2) / 3)), a = go ? .3 + Math.min(.55, v * .1) : 0;
  if (go) u.ph += dt * v * 3.1416 / (1.76 * Math.sin(a)) * (1 - .22 * run);
  const e = Math.min(1, dt * 12), to = (b, k, t) => b.rotation[k] += (t - b.rotation[k]) * e, s = Math.sin(u.ph), c = Math.cos(u.ph), idle = Math.sin(u.t * 1.7);
  if (down) { for (const [i, k] of [[0, 1], [1, -1]]) { to(u.L[i], 'x', i ? -.35 : .1); to(u.L[i], 'z', k * -.16); to(u.K[i], 'x', i ? .7 : .15); to(u.A[i], 'x', -.3); to(u.A[i], 'z', k * -.9); to(u.E[i], 'x', -.5); } }
  else for (const [i, k] of [[0, 1], [1, -1]]) {
    const S = s * k, D = c * k;
    u.L[i].rotation.x = go ? S * a - .06 - run * .16 : u.L[i].rotation.x * (1 - e); u.L[i].rotation.z = k * -.02;
    u.K[i].rotation.x = go ? .1 + Math.max(0, -Math.cos(u.ph + .45) * k) * (.75 + run * .95) + run * .15 : u.K[i].rotation.x * (1 - e) + .03 * e;
    if (go) u.A[i].rotation.x = -S * a * (.85 + run * .25) + run * .1; else to(u.A[i], 'x', .03 + idle * .015);
    to(u.A[i], 'z', k * (-.07 - run * .06)); to(u.E[i], 'x', go ? -.28 - run * 1.25 - .12 * D : -.16);
  }
  const t = down ? -1.5 : 0; u.G.rotation.x += (t - u.G.rotation.x) * Math.min(1, dt * 9);
  to(spine, 'x', go ? .05 + run * .2 : .01 + idle * .012); to(spine, 'y', go ? s * (.1 + run * .1) : Math.sin(u.t * .43) * .04); hips.rotation.y = go ? -s * .07 : hips.rotation.y * (1 - e);
  to(head, 'x', go ? -run * .16 : 0); to(head, 'y', go ? -s * .06 : Math.sin(u.t * .31) * .28 * (Math.sin(u.t * .17) > 0 ? 1 : .2)); hips.position.y = .94 + (go ? Math.abs(c) * (.022 + run * .04) - .018 - run * .03 : idle * .0015);
  u.G.position.y = down ? .13 : 0;
}
// Arm mit Waffe gestreckt nach vorn
export function aim(g) { const u = g.userData; u.A[1].rotation.set(-1.5, 0, 0); u.E[1].rotation.x = 0; }
// Sitzhaltung auf dem Fahrrad, p ist der Kurbelwinkel
export function ride(g, p) { const u = g.userData, [, spine, head] = u.B; u.G.rotation.x = .04; u.G.position.y = .03; spine.rotation.set(.3, 0, 0); head.rotation.set(-.26, 0, 0); for (const [i, k] of [[0, 1], [1, -1]]) { u.L[i].rotation.x = -.98 + Math.sin(p) * k * .36; u.K[i].rotation.x = 1.15 + Math.cos(p) * k * .38 - Math.sin(p) * k * .2; u.A[i].rotation.x = -1.02; u.A[i].rotation.z = 0; u.E[i].rotation.x = -.32; } }
// Sitzen auf der Bank: atmen, umschauen, ab und zu das Gewicht verlagern
export function sit(g, dt, low = .47) { const u = g.userData, [hips, spine, head] = u.B; u.t += dt; const b = Math.sin(u.t * 1.35), e = Math.min(1, dt * 6), to = (o, k, v) => o.rotation[k] += (v - o.rotation[k]) * e; u.G.position.y += (-low - u.G.position.y) * e; u.G.rotation.x *= 1 - e; hips.position.y = .94; hips.rotation.y *= 1 - e;
  to(spine, 'x', -.1 + b * .014); to(spine, 'y', Math.sin(u.t * .21) * .05); to(head, 'x', .04 + Math.sin(u.t * .37) * .05); to(head, 'y', Math.sin(u.t * .23) * .5 * (Math.sin(u.t * .11) > -.3 ? 1 : .1)); for (const [i, k] of [[0, 1], [1, -1]]) { to(u.L[i], 'x', -1.46); to(u.L[i], 'z', k * -.09); to(u.K[i], 'x', 1.46 + (i ? .12 : -.1)); to(u.A[i], 'x', -.42); to(u.A[i], 'z', k * -.06); to(u.E[i], 'x', -.62); } }
// Angeln: Rute mit rechts, linke Hand an der Rolle; zug hebt die Rute
export function angel(g, dt, zug = 0) { animFigure(g, 0, dt); const u = g.userData; u.A[1].rotation.x = -.82 - zug * .75; u.E[1].rotation.x = -.35 - zug * .4; u.A[0].rotation.x = -.62 - zug * .5; u.A[0].rotation.z = .28; u.E[0].rotation.x = -.95; u.B[1].rotation.x = .04 - zug * .16; }
// Rudern: p läuft 0..2π je Schlag
export function ruder(g, p) { const u = g.userData, [, spine, head] = u.B, s = Math.sin(p), c = Math.cos(p); u.G.position.y = -.62; u.G.rotation.x = 0; spine.rotation.set(.02 + c * .34, 0, 0); head.rotation.set(-c * .16, 0, 0); for (const [i, k] of [[0, 1], [1, -1]]) { u.L[i].rotation.x = -1.32; u.L[i].rotation.z = k * -.08; u.K[i].rotation.x = .75 + s * .1; u.A[i].rotation.x = -1.05 - c * .42; u.A[i].rotation.z = k * -.12; u.E[i].rotation.x = -.85 + c * .72; } }
