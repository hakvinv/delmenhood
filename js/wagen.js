import * as THREE from 'three';

// Karosserien aus geschwungenen Querschnitten. Erfundene Modelle ohne echte Marken.
// Ein Material für alles: Rauheit und Metallanteil liegen je Eckpunkt in aS.
export const carMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1 });
carMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aS;varying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=aS;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vS.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vS.y;');
};
const LACK = [.24, .42], GLAS = [.05, .92], MATT = [.82, 0], CHROM = [.16, 1], GUMMI = [.93, 0], C = new THREE.Color();
const finish = (g, col, s, shade) => {
  g = g.index ? g.toNonIndexed() : g; const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), a = new Float32Array(n * 2); C.set(col);
  for (let i = 0; i < n; i++) { const k = shade ? shade(p.getX(i), p.getY(i), p.getZ(i)) : 1; c.set([C.r * k, C.g * k, C.b * k], i * 3); a.set(s, i * 2); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 2)); return g;
};
export const joinParts = L => { const g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['aS', 2]]) { const a = new Float32Array(L.reduce((n, q) => n + q.attributes[k].array.length, 0)); let o = 0; for (const q of L) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, s)); } return g; };
const box = (w, h, l, x, y, z, c, s = MATT) => finish(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c, s);
const blob = (a, b, c, x, y, z, col, s, rot = 0) => finish(new THREE.SphereGeometry(1, 14, 9).scale(a, b, c).rotateY(rot).translate(x, y, z), col, s);
const rod = (a, b, r, col, s = MATT, n = 6) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(); return finish(new THREE.CylinderGeometry(r, r, l, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), col, s); };

// Kurve durch Stützpunkte, weich ohne Überschwinger
const curve = K => z => { let i = 0; while (i < K.length - 2 && z > K[i + 1][0]) i++; const [a, u] = K[i], [b, v] = K[i + 1], t = Math.min(1, Math.max(0, (z - a) / (b - a))); const m = j => j <= 0 || j >= K.length - 1 ? 0 : ((K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]) + (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0])) / 2, flat = Math.abs(u - v) < 1e-6 ? 0 : 1, h = b - a, m0 = m(i) * flat * h, m1 = m(i + 1) * flat * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * u + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * v + (t3 - t2) * m1; };
// Halbprofil je Station wird gespiegelt und zu einer glatten Haut verbunden
function skin(zs, half, close = 3) {
  const p = [], ix = []; let n = 0; zs.forEach((z, k) => { const h = half(z, k), r = [...h, ...h.slice(0, -1).reverse().map(([x, y, dz = 0]) => [-x, y, dz])]; if (r.at(-1)[0] === 0 || Math.abs(r.at(-1)[0]) < 1e-6) r.pop(); n = r.length; for (const [x, y, dz = 0] of r) p.push(x, y, z + dz); });
  for (let k = 0; k < zs.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; ix.push(a, b, a + n, b, b + n, a + n); }
  for (const e of [0, 1]) if (close & (e + 1)) { const o = e ? (zs.length - 1) * n : 0; let y = 0, z = 0; for (let i = 0; i < n; i++) { y += p[(o + i) * 3 + 1]; z += p[(o + i) * 3 + 2]; } const m = p.length / 3; p.push(0, y / n, z / n); for (let i = 0; i < n; i++) { const a = o + i, b = o + (i + 1) % n; e ? ix.push(m, a, b) : ix.push(m, b, a); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);

const cache = {}, wheels = {};
function wheel(r, w, alloy) {
  const k = r + '|' + w + alloy; if (wheels[k]) return wheels[k]; const P = [], h = w / 2, L = [];
  const t = new THREE.LatheGeometry([[r * .66, -h * .86], [r * .8, -h], [r * .94, -h * .96], [r, -h * .7], [r, h * .7], [r * .94, h * .96], [r * .8, h], [r * .66, h * .86]].map(q => new THREE.Vector2(...q)), 26).rotateZ(Math.PI / 2); P.push(finish(t, '#141517', GUMMI));
  P.push(finish(new THREE.CylinderGeometry(r * .67, r * .67, w * .7, 22).rotateZ(Math.PI / 2), '#1a1c1f', [.6, .3]));
  for (const s of [-1, 1]) {
    P.push(finish(new THREE.TorusGeometry(r * .655, r * .035, 6, 26).rotateY(Math.PI / 2).translate(s * h * .84, 0, 0), '#c9ced2', CHROM), finish(new THREE.CylinderGeometry(r * .15, r * .17, .03, 12).rotateZ(Math.PI / 2).translate(s * h * .82, 0, 0), '#aab0b5', [.3, .9]));
    if (alloy) for (let i = 0; i < 5; i++) for (const d of [-.11, .11]) { const a = i / 5 * 6.2832; P.push(finish(new THREE.BoxGeometry(.024, r * .55, r * .1).translate(s * h * .74, r * .38, 0).rotateX(a + d), '#bfc5ca', [.28, .95])); }
    else P.push(finish(new THREE.CylinderGeometry(r * .5, r * .56, .025, 18).rotateZ(Math.PI / 2).translate(s * h * .76, 0, 0), '#8f959a', [.45, .8]));
  }
  return wheels[k] = joinParts(P);
}
// Radhaus: dunkle Scheibe mit Kante in Wagenfarbe
function arch(P, x, z, r, col) {
  for (const s of [-1, 1]) {
    P.push(finish(new THREE.CylinderGeometry(r, r, .02, 24).rotateZ(Math.PI / 2).translate(s * (x + .002), r - .08 + .03, z), '#08090a', GUMMI));
    P.push(finish(new THREE.TorusGeometry(r + .012, .021, 7, 22, Math.PI * 1.06).rotateZ(-.09).rotateY(Math.PI / 2).scale(1, 1, 1).translate(s * (x + .004), r - .05, z), col, LACK));
  }
}

export function carGeometry(type, color, S) {
  const id = type + color; if (cache[id]) return cache[id];
  const L = S.l / 2, W = S.w / 2, P = [], F = [], bus = type === 'bus', van = type === 'bulli', sp = type === 'sport';
  const wh = bus ? .48 : van ? .36 : sp ? .345 : .33, wz = bus ? [3.1, -3] : van ? [L * .64, -L * .56] : [L * .63, -L * .6], black = '#111316', seam = '#0a0b0c';
  let ly, noseLamp, rearLamp, plateY = .52;
  if (bus) {
    const H = 3, half = (z, k) => { const e = Math.abs(z) / L, q = e > .985 ? .94 : 1; return [[0, .3], [W * .9 * q, .3], [W * q, .42], [W * q, 1.2], [W * q, 2.55], [W * .97 * q, 2.82], [W * .86 * q, H - .03], [0, H]]; };
    P.push(finish(skin([-L, -L + .05, -L + .16, ...steps(-L + .8, L - .8, 6), L - .16, L - .05, L], half), color, LACK, (x, y) => y < .5 ? .5 : 1));
    for (const s of [-1, 1]) { P.push(box(.012, 1.02, 9.9, s * (W + .004), 1.93, -.25, '#1a2229', GLAS)); for (let i = 0; i < 7; i++) P.push(box(.016, 1.04, .05, s * (W + .006), 1.93, -4.6 + i * 1.48, black, [.4, .1])); P.push(box(.014, .17, 10.9, s * (W + .005), .82, 0, '#e9c21a', LACK), box(.012, .03, 10.9, s * (W + .006), .7, 0, seam)); }
    for (const z of [3.95, .35, -3.95]) { P.push(box(.02, 2.02, 1.12, W + .006, 1.42, z, '#18212a', GLAS), box(.024, 2.04, .035, W + .008, 1.42, z, black), box(.022, .05, 1.16, W + .007, 2.45, z, black)); }
    P.push(finish(skin([L - .02, L + .025], () => [[0, .98], [W * .9, .98], [W * .93, 1.1], [W * .9, 2.42], [0, 2.46]]), '#161d24', GLAS), box(W * 1.5, .3, .03, 0, 2.68, L + .012, '#0d0e10', [.3, .2]), box(1.7, .035, .03, 0, .92, L + .03, black));
    F.push([W * 1.05, .2, .02, 0, 2.68, L + .03, '#ffae2b']); for (const s of [-1, 1]) P.push(rod([s * W * .9, 2.7, L - .05], [s * (W + .16), 2.55, L + .32], .018, black), box(.17, .4, .08, s * (W + .17), 2.32, L + .34, black, [.4, .2]));
    P.push(box(W * 1.7, .75, .02, 0, 2.05, -L - .003, '#161d24', GLAS), box(1.7, .5, .02, 0, 1.05, -L - .004, '#33383c', [.6, .3])); ly = .74; noseLamp = [W - .38, .74, L - .005, .2, .085]; rearLamp = [W - .16, 1.02, -L - .005, .07, .24]; plateY = .62; P.push(box(4.6, .001, .001, 0, .01, 0, black));
  } else {
    const hood = sp ? .79 : type === 'klein' ? .95 : .92, H = van ? 2.12 : sp ? 1.24 : type === 'klein' ? 1.5 : 1.45, hatch = type === 'klein' || type === 'kombi' || type === 'polizei' || van;
    const nose = sp ? .56 : van ? .86 : .7, belt = van ? 1.18 : hood + .015, deck = sp ? .9 : hatch ? belt : hood + .05;
    const top = curve([[-L, van ? 1.1 : deck - .12], [-L + .1, deck], [-L * .3, belt], [L * .36, belt], [L * .62, belt - (sp ? .05 : .04)], [L * .86, nose + (hood - nose) * .55], [L, nose]]);
    const wid = curve([[-L, W * .86], [-L + .14, W * .955], [-L + .45, W], [0, W * (sp ? .965 : .99)], [L - .75, W], [L - .3, W * .955], [L - .08, W * .86], [L, W * .74]]), low = curve([[-L, .36], [-L + .3, .24], [L - .35, .22], [L, .3]]);
    const zs = [-L, -L + .035, -L + .1, -L + .2, -L + .36, ...steps(-L + .55, L - .8, 11), L - .62, L - .46, L - .32, L - .2, L - .11, L - .045, L];
    const half = z => { const w = wid(z), t = top(z), b = low(z), m = b + (t - b) * .52, fl = Math.min(1, Math.max(0, 1 - Math.min(Math.abs(z - wz[0]), Math.abs(z - wz[1])) / .62)) * .01; return [[0, b], [w * .84, b], [w * .95, b + .035], [w * .985 + fl, b + .13], [w + fl, m - .04], [w + fl * .7, m + .05], [w * .985, t - .115], [w * .955, t - .045], [w * .87, t - .006], [w * .5, t + (z > L * .3 ? .022 : .012)], [0, t + (z > L * .3 ? .03 : .015)]]; };
    P.push(finish(skin(zs, half), color, LACK, (x, y) => y < .27 ? .35 : y < .36 ? .75 : 1));
    // Fahrgastzelle
    const rb = hatch ? -L + (van ? .03 : .1) : -L + (sp ? .5 : .82), rt = hatch ? -L + (van ? .12 : type === 'klein' ? .52 : .62) : -L + (sp ? 1.42 : 1.42), fb = van ? L - .62 : L * (sp ? .4 : .43), ft = van ? L - 1.45 : sp ? -.02 : L * .06;
    const up = z => { const a = Math.min(1, Math.max(0, (z - rb) / (rt - rb))), b = Math.min(1, Math.max(0, (fb - z) / (fb - ft))); return Math.min(a, b); };
    const bow = z => H - .055 * ((z - (rt + ft) / 2) / ((ft - rt) / 2 + .001)) ** 2 * (van ? .3 : 1), bw = van ? W * .985 : W * .9, tw = van ? W * .9 : W * (sp ? .66 : .72);
    const roofAt = z => { const u = up(z); return belt - .03 + (bow(Math.min(ft, Math.max(rt, z))) - belt + .03) * u; }, wAt = (z, y) => bw + (tw - bw) * Math.max(0, (y - belt) / (H - belt)) ** 1.25;
    const cz = [rb, rb + (rt - rb) * .33, rb + (rt - rb) * .66, rb + (rt - rb) * .9, rt, ...steps(rt + .12, ft - .12, 7), ft, ft + (fb - ft) * .1, ft + (fb - ft) * .34, ft + (fb - ft) * .67, fb].filter((v, i, a) => !i || v > a[i - 1] + .004);
    const cabin = (g, lo) => z => { const t = roofAt(z) + g, y0 = Math.min(belt - .05, t - .01), q = i => y0 + (t - y0) * i, w = i => wAt(z, q(i)) + g; return [[0, y0], [w(0), y0], [w(.25), q(.25)], [w(.5), q(.5)], [w(.75), q(.75)], [w(.9), q(.9)], [w(.97) - .035, q(.975)], [w(1) * .72, q(.997)], [0, t + .012]]; };
    P.push(finish(skin(cz, cabin(0)), van ? color : '#1b242c', van ? LACK : GLAS));
    const strip = (pts, r, col = color, s = LACK) => { for (let i = 0; i < pts.length - 1; i++) P.push(rod(pts[i], pts[i + 1], r, col, s, 7)); }, side = (z, y, g = .004) => [wAt(z, y) + g, y, z];
    if (!van) { // Dachhaut, Säulen, Scheibenrahmen
      const rz = steps(rt - .02, ft + .02, 8), roof = z => { const t = bow(z) + .012; return [[0, t - .075], [wAt(z, t - .075) + .012, t - .075], [wAt(z, t - .03) - .004, t - .022], [wAt(z, t) - .06, t + .002], [tw * .55, t + .011], [0, t + .015]]; }; P.push(finish(skin(rz, roof), type === 'polizei' ? '#d5dbe0' : color, LACK));
      for (const s of [-1, 1]) {
        const M = q => [q[0] * s, q[1], q[2]], A = steps(0, 1, 5).map(t => { const z = ft + (fb - ft) * t; return M([wAt(z, roofAt(z)) - .012, roofAt(z) - .012, z]); }), D = steps(0, 1, 5).map(t => { const z = rt + (rb - rt) * t; return M([wAt(z, roofAt(z)) - .012, roofAt(z) - .014, z]); });
        strip(A, .031); strip(D, hatch ? .058 : .066); const bz = sp ? -.52 : -.24, yT = bow(bz) - .06; strip([M(side(bz, belt)), M(side(bz, (belt + yT) / 2)), M(side(bz, yT))], sp ? .06 : .034, sp ? color : black, sp ? LACK : [.4, .1]);
        if (hatch) { const z2 = -L + (type === 'klein' ? .95 : 1.2), y2 = bow(z2) - .07; strip([M(side(z2, belt)), M(side(z2, (belt + y2) / 2)), M(side(z2, y2))], .04); }
        strip(steps(rb + .12, fb - .06, 6).map(z => M([wAt(z, belt) + .012, belt + .012, z])), .011, '#b9bfc4', CHROM);
        if (type === 'kombi') strip([[tw * .93 * s, H + .015, rt + .1], [tw * .93 * s, H + .05, rt + .25], [tw * .93 * s, H + .05, ft - .2], [tw * .93 * s, H + .012, ft - .05]], .016, '#8d9398', CHROM);
      }
    } else for (const s of [-1, 1]) { // Transporter: Seitenscheiben, Frontscheibe
      P.push(box(.014, .5, .92, s * (W * .965), 1.5, L - 1.52, '#1b242c', GLAS), box(.012, .02, 2.6, s * (W * .99), 1.32, -.55, seam)); if (s > 0) P.push(finish(skin([ft - .01, ft + (fb - ft) * .5, fb - .03], z => { const t = roofAt(z) + .006, w = wAt(z, t) * .93; return [[0, t - .02], [w, t - .02], [w, t], [0, t + .012]]; }), '#1b242c', GLAS)); }
    // Fugen, Griffe, Spiegel, Schweller
    const doors = van ? [L - 1.0, L - 2.05, -L + 2.0] : sp ? [L * .32, -.55] : [L * .36, -.24, -L + 1.18];
    for (const s of [-1, 1]) {
      const wx = z => wid(z) + .003, line = (z, a, b) => P.push(box(.01, b - a, .011, s * (wx(z) - .001), (a + b) / 2, z, seam, GUMMI));
      doors.forEach((z, i) => { line(z, .34, belt - .05); if (i) P.push(box(.02, .026, .15, s * (wx(z) + .002), belt - .15, z + .16, van ? black : '#c3c9cd', van ? MATT : CHROM)); });
      P.push(box(.012, .012, Math.abs(doors[0] - doors.at(-1)), s * wx(0), .35, (doors[0] + doors.at(-1)) / 2, seam, GUMMI), box(.03, .075, wz[0] - wz[1] - wh * 2.3, s * (W * .965), .235, (wz[0] + wz[1]) / 2, black));
      const mz = fb - (van ? .32 : .3), my = belt + (van ? .22 : .085); P.push(rod([s * (wAt(mz, belt) - .02), belt + .03, mz], [s * (W + .05), my, mz], .016, black), blob(.095, .062, .062, s * (W + .1), my, mz, color, LACK), blob(.078, .047, .01, s * (W + .1), my, mz - .06, '#9fb0bb', CHROM));
      if (!van && !sp) P.push(box(.008, .035, wz[0] - wz[1] - 1, s * (wx(0) + .001), .47, .02, black));
    }
    // Front: Grill, Stoßfänger, Leuchten
    const gy = nose - (sp ? .2 : .13), w1 = wid(L - .05); P.push(blob(w1 * .62, sp ? .055 : .08, .05, 0, gy, L - .012, '#0b0c0e', [.5, .2]), blob(w1 * .78, .062, .06, 0, .33, L - .02, '#0c0d0f', MATT)); if (!sp) for (let i = 0; i < 3; i++) P.push(box(w1 * 1.02, .008, .02, 0, gy - .035 + i * .035, L + .034, '#9aa1a6', CHROM)); P.push(box(.52, .11, .018, 0, .455, L + .035, '#eef0ec', [.5, 0]), box(.05, .108, .02, -.236, .455, L + .036, '#1d4b8e', [.5, 0]));
    P.push(box(.92, .012, .22, 0, top(L * .5) + .004, fb + .1, black)); for (const s of [-1, 1]) P.push(rod([s * .12 + .1, top(fb) + .045, fb + .03], [s * .32 + .28, belt + (van ? .32 : .15), fb - (van ? .16 : .2)], .008, black));
    ly = nose - (sp ? -.005 : .012); noseLamp = [w1 * .8, ly, L - .115, sp ? .2 : .175, sp ? .045 : .075]; rearLamp = [W * .77, van ? 1.0 : deck - .17, -L + .02, van ? .06 : .2, van ? .2 : .055]; plateY = van ? .74 : sp ? .5 : hatch ? .62 : .58;
    P.push(blob(W * .8, .07, .05, 0, .35, -L + .005, '#0c0d0f', MATT)); for (const s of [-1, 1]) P.push(finish(new THREE.CylinderGeometry(.035, .035, .1, 12).rotateX(Math.PI / 2).translate(s * W * .55, .29, -L - .015), '#aeb4b9', CHROM));
    if (sp) { P.push(finish(skin([-L - .02, -L + .06, -L + .2, -L + .27], (z, k) => { const y = [1.055, 1.075, 1.06, 1.04][k], w = W * .9; return [[0, y - .012], [w, y - .02], [w + .01, y], [0, y + .012]]; }), color, LACK)); for (const s of [-1, 1]) P.push(box(.03, .19, .13, s * .62, .955, -L + .16, black, [.4, .1])); P.push(box(W * .5, .02, .5, 0, top(L * .62) + .035, L * .6, black, [.5, .1])); }
    if (hatch && !van) P.push(finish(skin([rt - .16, rt + .02], z => { const y = bow(rt) + .012 - (rt + .02 - z) * .16; return [[0, y - .03], [tw * .93, y - .035], [tw * .95, y - .012], [0, y + .008]]; }), type === 'polizei' ? '#d5dbe0' : color, LACK), rod([0, bow(rt) + .02, rt + .22], [0, bow(rt) + .14, rt + .08], .007, black));
    if (type === 'polizei') { for (const s of [-1, 1]) { P.push(finish(skin([-L + .5, L - .85], () => [[W + .004, .56], [W + .008, .57], [W + .008, .79], [W + .004, .8]].map(([x, y]) => [x, y]), 0).scale(1, 1, 1), '#1550b0', LACK)); } for (const s of [-1, 1]) P.push(box(.012, .23, S.l * .66, s * (W + .006), .68, -.05, '#1550b0', LACK), box(.013, .05, S.l * .66, s * (W + .006), .83, -.05, '#d9f04a', [.5, 0])); P.push(box(1.12, .05, .3, 0, H + .03, -.1, '#dfe6ee', [.3, .1])); }
  }
  for (const z of wz) arch(P, W, z, wh + .055, color);
  // Boden dunkel, Kennzeichen hinten
  P.push(box(S.w * .86, .05, S.l * .94, 0, bus ? .32 : .25, 0, '#0a0b0c', GUMMI), box(.52, .11, .018, 0, plateY, -L - (bus ? .015 : .012), '#eef0ec', [.5, 0]), box(.05, .108, .02, .236, plateY, -L - (bus ? .017 : .014), '#1d4b8e', [.5, 0]));
  for (const x of [-.17, -.12, -.08, .0, .05, .1, .15]) P.push(box(.024, .054, .02, x, plateY, -L - (bus ? .018 : .016), '#17191c'));
  const lampC = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); C.set(c); for (let i = 0; i < n; i++) a.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const join = Q => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(Q.reduce((n, q) => n + q.attributes[k].array.length, 0)); let o = 0; for (const q of Q) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return g; };
  const el = (a, b, c, x, y, z, col, rot = 0) => lampC(new THREE.SphereGeometry(1, 12, 8).scale(a, b, c).rotateY(rot).translate(x, y, z), col);
  { const [x, y, z, a, b] = noseLamp; for (const s of [-1, 1]) P.push(finish(new THREE.SphereGeometry(1, 14, 9).scale(a * 1.12, b * 1.2, .1).rotateY(s * (bus ? 0 : .42)).translate(s * x, y, z), '#1c2125', [.12, .7])); }
  const lamps = (brake, back) => {
    const Q = F.map(q => lampC(new THREE.BoxGeometry(q[0], q[1], q[2]).translate(q[3], q[4], q[5]), q[6])), [x, y, z, a, b] = noseLamp, [rx, ry, rz, ra, rb] = rearLamp;
    for (const s of [-1, 1]) {
      const r = s * (bus ? 0 : .42); Q.push(el(a * .42, b * .82, .1, s * (x - a * .3), y, z + .016, '#fff6e2', r), el(a * .3, b * .7, .1, s * (x + a * .42), y, z + .008 - (bus ? 0 : .03), '#dfe9f2', r), el(a * .16, b * .5, .1, s * (x + a * .86), y - b * .2, z - (bus ? 0 : .062), '#ff9d33', r));
      const q = s * (bus ? 0 : -.2); Q.push(el(ra, rb, .06, s * rx, ry, rz, brake ? '#ff3a26' : '#a30f1c', q), el(ra * .5, rb * .45, .06, s * (rx + (ra > .1 ? ra * .25 : 0)), ry - rb * .2, rz - .012, brake ? '#ffb08a' : '#d01f2a', q), el(ra * .3, rb * .34, .06, s * (rx - (ra > .1 ? ra * .62 : 0)), ry - (ra > .1 ? 0 : rb * .72), rz - .014, back ? '#fffbe6' : '#8c8782', q));
    }
    Q.push(lampC(new THREE.BoxGeometry(.36, .02, .02).translate(0, bus ? 2.8 : S.l > 5 ? 2.02 : ry + .1, -L - .004 + (bus ? 0 : .02)), brake ? '#ff4a34' : '#4a0d14')); return join(Q);
  };
  return cache[id] = { body: joinParts(P), lights: [lamps(0, 0), lamps(1, 0), lamps(0, 1)], wheel: wheel(wh, bus ? .3 : .215, !bus && !van), wh, wz };
}
