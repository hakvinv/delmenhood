// Autos und Figuren, komplett aus einfachen Formen gebaut.
import * as THREE from 'three';
import { carGeometry, carMat } from './wagen.js';
export { makeFigure, animFigure, dress, aim, ride, sit, angel, ruder } from './figur.js';
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
export const merge = list => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const n = list.reduce((s, q) => s + q.attributes[k].array.length, 0), a = new Float32Array(n); let o = 0; for (const q of list) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return g; };
const box = (w, h, l, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c);
export const SPECS = {
  klein: { name: 'Stadtflitzer', l: 3.7, w: 1.68, acc: 6, max: 42, grip: 9, m: 1 }, kombi: { name: 'Familienkombi', l: 4.7, w: 1.82, acc: 6.6, max: 50, grip: 9, m: 1.3 },
  limo: { name: 'Limousine', l: 4.6, w: 1.82, acc: 7.6, max: 55, grip: 9.5, m: 1.3 }, sport: { name: 'Delme GT', l: 4.4, w: 1.9, acc: 12, max: 72, grip: 11, m: 1.2 },
  bulli: { name: 'Transporter', l: 5.2, w: 2, acc: 5, max: 40, grip: 7.5, m: 2 }, polizei: { name: 'Streifenwagen', l: 4.7, w: 1.82, acc: 9.5, max: 60, grip: 10.5, m: 1.5 },
  rad: { name: 'Hollandrad', l: 1.8, w: .6, acc: 5.2, max: 11.5, grip: 10, m: .12 },
  bus: { name: 'Stadtbus', l: 11.4, w: 2.5, acc: 3.4, max: 26, grip: 7, m: 6 },
};
export const COLORS = ['#c8372d', '#e9e6df', '#23262b', '#8b9298', '#2f5f9e', '#3f6b4d', '#d9a521', '#6e2231', '#b8c4c9', '#4a5560'];
const tyre = '#17181a';
const bodyMat = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x555555 }), lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const tubeG = (a, b, r, c) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), g = new THREE.CylinderGeometry(r, r, l, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return paint(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c); };
function makeBike(color) {
  const o = new THREE.Group(), b = new THREE.Group(), r = .34; o.rotation.order = 'YXZ'; const m = new THREE.Mesh(merge([tubeG([0, r, -.55], [0, .36, -.08], .02, color), tubeG([0, .36, -.08], [0, .92, -.24], .02, color), tubeG([0, .36, -.05], [0, .82, .36], .024, color), tubeG([0, r, -.55], [0, .8, -.2], .014, color), tubeG([0, 1.06, .33], [0, r, .55], .02, color), tubeG([-.29, 1.08, .24], [.29, 1.08, .24], .016, '#b8bcbf'), box(.16, .07, .26, 0, .95, -.25, '#2b1d14'), box(.14, .02, .36, 0, .76, -.55, '#3a3d40'), box(.34, .2, .24, 0, .92, .55, '#8a6a48'), tubeG([-.14, .36, -.08], [.14, .36, -.08], .02, '#555')]), bodyMat); m.castShadow = true; b.add(m); b.add(new THREE.Mesh(merge([box(.06, .06, .04, 0, .74, .66, 0xfff3cf), box(.06, .05, .03, 0, .7, -.75, 0xb01818)]), lightMat)); o.add(b);
  const w = merge([paint(new THREE.TorusGeometry(r - .02, .022, 6, 20).rotateY(Math.PI / 2), tyre), ...[0, 1, 2, 3].map(i => box(.008, r * 1.9, .008, 0, 0, 0, '#c9cdd0').applyMatrix4(new THREE.Matrix4().makeRotationX(i * Math.PI / 4)))]), W = []; for (const z of [.55, -.55]) { const h = new THREE.Group(), q = new THREE.Mesh(w, bodyMat); h.position.set(0, r, z); h.add(q); o.add(h); W.push({ h, q, front: z > 0 }); }
  o.userData = { body: b, wheels: W, wh: r }; return o;
}
export function makeCar(type, color) {
  if (type === 'rad') return makeBike(color);
  const S = SPECS[type], g = carGeometry(type, color, S), o = new THREE.Group(), b = new THREE.Group(); o.rotation.order = 'YXZ';
  const m = new THREE.Mesh(g.body, carMat); m.castShadow = true; const lamps = new THREE.Mesh(g.lights[0], lightMat); b.add(m, lamps); o.add(b); const W = [];
  for (const z of g.wz) for (const s of [-1, 1]) { const h = new THREE.Group(), q = new THREE.Mesh(g.wheel, carMat); q.castShadow = true; h.position.set(s * (S.w / 2 - .078), g.wh, z); h.add(q); o.add(h); W.push({ h, q, front: z > 0 }); }
  const u = { body: b, wheels: W, wh: g.wh, lamps, lights:g.lights };
  if (type === 'polizei') { u.blue = [-.33, .33].map(x => { const q = new THREE.Mesh(new THREE.BoxGeometry(.4, .14, .26), new THREE.MeshBasicMaterial({ color: 0x0a2a6a })); q.position.set(x, 1.55, -.1); b.add(q); return q; }); }
  o.userData = u; return o;
}
