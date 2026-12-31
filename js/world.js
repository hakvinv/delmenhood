import { weatherRoof, roofShader } from './wetterdach.js';
import { bridges, groundRoads } from './bruecken.js';
import {curbs} from './bordstein.js';
import { fernschatten } from './fernschatten.js';
import { relief, facade, tiles, rooms } from './oberflaechen.js';
import { teileNetz } from './sichtweite.js';
import { rathaus, markthalle } from './rathaus.js';
import { gleisbau } from './bahn.js';
import { HEIM, KARTE, ebene, ersatzorte } from './karte.js';
import { campus } from './campus.js';
import { huchting } from './huchting.js';
import { bahnhof, ersetzt, imBahnhof, dammHoehe } from './bahnhof.js';
import { jutecenter, juteErsetzt, juteOhne, vorplatz, laedenNeu, ohneBaum } from './jute.js';
import { makeBaeume, laubMat, strauch, LAUB } from './baeume.js';
import { frontage } from './frontage.js';
import { liftGeometry, landTiles, terrainDepth } from './terrain.js';
import { ladenPlan, makeLaeden, kante } from './laeden.js';
import { hotspots, hotspotBoden, kreuzungsBoden, belagKarte, neuKarte } from './hotspots.js';
import { marktPlan, maerkte } from './maerkte.js';
import { parkautos } from './parkplatz.js';
import { autoPlan, autoBoden, autohaeuser } from './autohaus.js';
import { wegweiser } from './wegweiser.js';
import { wachePlan, wache } from './wache.js';
import { neubau } from './neubau.js';
import { treffPlan, treffBoden, treffpunkte } from './treffpunkte.js';
import { merge } from './models.js';
import { traffic } from "./traffic.js";
import { landmarks } from "./landmarks.js";
// Baut die Stadt aus city.json: Boden, Häuser, Bäume, Laternen, Straßennetz, Kollision.
import * as THREE from 'three';
export const seeded = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const rnd = seeded(27749);
export const pick = a => a[Math.random() * a.length | 0];
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

const CELL = 25, CH = 250;
const key = (x, z) => (Math.floor(x / CELL) + 500) * 1000 + Math.floor(z / CELL) + 500;
class Grid {
  constructor() { this.m = new Map(); }
  add(x, z, o) { const k = key(x, z); let a = this.m.get(k); a ? a.push(o) : this.m.set(k, [o]); }
  addSeg(s, pad) {
    const x0 = Math.min(s.x1, s.x2) - pad, x1 = Math.max(s.x1, s.x2) + pad, z0 = Math.min(s.z1, s.z2) - pad, z1 = Math.max(s.z1, s.z2) + pad;
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) this.add((x + .5) * CELL, (z + .5) * CELL, s);
  }
  at(x, z) { return this.m.get(key(x, z)) || []; }
}
const pts = (a) => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i] / 10, a[i + 1] / 10]); return r; };
const sarea = p => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };
export const inPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

// Sammelt Dreiecke mit Farbe (und optional UV)
class Buf {
  constructor(uv) { this.p = []; this.n = []; this.c = []; this.i = []; this.u = uv ? [] : null; this.k = uv ? [] : null; this.K = [0, -1, 0, -1]; this.g = []; this.roadUV=[]; }
  v(x, y, z, nx, ny, nz, c, u = 0, w = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c.r, c.g, c.b); if (this.u) { this.u.push(u, w); this.k.push(...this.K); } else this.g.push(c.k || 0); return this.p.length / 3 - 1; }
  tri(a, b, d, c) { // flache Fläche, Normale aus der Reihenfolge
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const i = this.v(...a, nx, ny, nz, c); this.v(...b, nx, ny, nz, c); this.v(...d, nx, ny, nz, c); this.i.push(i, i + 1, i + 2);
  }
  up(a, b, d, c) { ((b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2])) > 0 ? this.tri(a, b, d, c) : this.tri(a, d, b, c); }
  poly(outer, holes, y, c) {
    const V = q => q.map(p => new THREE.Vector2(p[0], p[1])), o = V(outer), h = holes.map(V);
    let f; try { f = THREE.ShapeUtils.triangulateShape(o, h); } catch { return; }
    const all = o.concat(...h), b = this.p.length / 3; for (const q of all) this.v(q.x, y, q.y, 0, 1, 0, c);
    for (const t of f) { const [A, B, C] = t.map(k => all[k]); (B.y - A.y) * (C.x - A.x) - (B.x - A.x) * (C.y - A.y) > 0 ? this.i.push(b + t[0], b + t[1], b + t[2]) : this.i.push(b + t[0], b + t[2], b + t[1]); }
  }
  strip(p, w, c, off = 0) { // Band entlang einer Linie mit Gehrung
    const n = p.length, L = [];
    for (let i = 0; i < n; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], d = p[Math.min(n - 1, i + 1)];
      let ax = b[0] - a[0], az = b[1] - a[1], bx = d[0] - b[0], bz = d[1] - b[1]; let l = Math.hypot(ax, az) || 1, m = Math.hypot(bx, bz) || 1; ax /= l; az /= l; bx /= m; bz /= m;
      if (i === 0) { ax = bx; az = bz; } if (i === n - 1) { bx = ax; bz = az; }
      let tx = ax + bx, tz = az + bz; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; const k = 1 / Math.max(.5, tx * ax + tz * az);
      L.push([b[0] - tz * (off + w / 2) * k, b[1] + tx * (off + w / 2) * k, b[0] - tz * (off - w / 2) * k, b[1] + tx * (off - w / 2) * k]);
    }
    const s = this.p.length / 3;
    if(c.k===1 && w>=3){
      while(this.roadUV.length<s*3)this.roadUV.push(0,0,0);
      let dist=0;
      for(let j=0;j<n;j++){
        if(j)dist+=Math.hypot(p[j][0]-p[j-1][0],p[j][1]-p[j-1][1]);
        this.roadUV.push(w/2,dist,w/2,-w/2,dist,w/2);
      }
    }
    for (const q of L) { this.v(q[0], 0, q[1], 0, 1, 0, c); this.v(q[2], 0, q[3], 0, 1, 0, c); }
    for (let i = 0; i < n - 1; i++) { const a = s + i * 2; this.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  disc(x, z, r, c, n = 10) { const s = this.v(x, 0, z, 0, 1, 0, c); for (let i = 0; i <= n; i++) this.v(x + Math.cos(i / n * 6.2832) * r, 0, z + Math.sin(i / n * 6.2832) * r, 0, 1, 0, c); for (let i = 1; i <= n; i++) this.i.push(s, s + i + 1, s + i); }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if(this.roadUV.length){
      const roadUV=new Float32Array(this.p.length);
      roadUV.set(this.roadUV);g.setAttribute('roadUV',new THREE.BufferAttribute(roadUV,3));
    }
    if (this.u) { g.setAttribute('aT', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 4)); } else if (this.g.some(v => v)) g.setAttribute('aG', new THREE.Float32BufferAttribute(this.g, 1)); g.setIndex(this.i); return g;
  }
}
const C = h => new THREE.Color(h);

// Fassaden-Atlas: 4×4 Felder, je Feld 3×3 m. Maske: Rot Glas, Grün Bauteil, Blau Werbeband.
function facadeAtlas() {
  const S = 1024, T = 256, a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = S;
  const g = a.getContext('2d'), m = b.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); m.fillStyle = '#000'; m.fillRect(0, 0, S, S);
  let ox = 0, oy = 0; const at = i => { ox = i % 4 * T; oy = (i / 4 | 0) * T; };
  const part = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(ox + x, oy + y, w, h); m.fillStyle = '#0f0'; m.fillRect(ox + x, oy + y, w, h); };
  const tint = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(ox + x, oy + y, w, h); };
  const glass = (x, y, w, h) => { const q = g.createLinearGradient(ox + x, oy + y, ox + x + w * .6, oy + y + h); q.addColorStop(0, '#56676f'); q.addColorStop(.45, '#27323a'); q.addColorStop(1, '#3b4a52'); g.fillStyle = q; g.fillRect(ox + x, oy + y, w, h); m.fillStyle = '#ff0'; m.fillRect(ox + x, oy + y, w, h); };
  const win = (x, y, w, h, c, cols, rows, f = 7, b = 4) => { tint(x - 8, y - 20, w + 16, 14, 'rgba(120,60,40,.22)'); tint(x - 4, y - 5, w + 8, h + 8, 'rgba(0,0,0,.4)'); part(x, y, w, h, c); const W = (w - f * 2 - b * (cols - 1)) / cols, H = rows.reduce((p, v) => p + v, 0), I = h - f * 2 - b * (rows.length - 1); for (let i = 0; i < cols; i++) { let Y = y + f; for (const r of rows) { const k = I * r / H; glass(x + f + i * (W + b), Y, W, k); Y += k + b; } } part(x - 9, y + h, w + 18, 8, '#c9c4ba'); tint(x - 9, y + h + 8, w + 18, 7, 'rgba(0,0,0,.35)'); };
  at(0); win(76, 48, 104, 146, '#f3f1ea', 2, [1, 2.3], 8, 7);                       // Altbau mit Kämpfer
  at(1); win(70, 56, 116, 134, '#f6f4ee', 4, [1, 1, 1, 1], 7, 4);                      // Sprossenfenster
  at(2); win(50, 62, 156, 120, '#eceae5', 2, [1], 8, 9); part(50, 52, 156, 12, '#d6d3cc'); // breites Fenster mit Rollladenkasten
  at(3); for (const x of [38, 146]) { tint(x - 4, 26, 78, 210, 'rgba(0,0,0,.45)'); part(x, 30, 70, 200, '#33363a'); glass(x + 6, 36, 58, 188); part(x + 6, 150, 58, 5, '#33363a'); } // schmale hohe Fenster
  at(4); { tint(64, 18, 128, 212, 'rgba(70,25,15,.35)'); const x = 76, w = 104; g.save(); g.beginPath(); g.moveTo(ox + x, oy + 220); g.lineTo(ox + x, oy + 80); g.arc(ox + x + w / 2, oy + 80, w / 2, Math.PI, 0); g.lineTo(ox + x + w, oy + 220); g.closePath(); m.save(); m.beginPath(); m.moveTo(ox + x, oy + 220); m.lineTo(ox + x, oy + 80); m.arc(ox + x + w / 2, oy + 80, w / 2, Math.PI, 0); m.lineTo(ox + x + w, oy + 220); m.closePath(); g.clip(); m.clip(); part(x, 20, w, 200, '#e4e0d6'); for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) glass(x + 5 + i * 24.5, 24 + j * 28, 20.5, 24); g.restore(); m.restore(); part(66, 220, 124, 8, '#b9b3a8'); } // Rundbogen
  at(5); win(22, 40, 212, 168, '#f5f4f0', 3, [1, 1.5, 1], 9, 8);                       // großes Schulfenster
  at(6); part(0, 70, 256, 118, '#e9e8e4'); for (let i = 0; i < 3; i++) glass(5 + i * 85, 78, 76, 100); tint(0, 188, 256, 6, 'rgba(0,0,0,.4)'); part(0, 0, 256, 16, '#cfccc4'); // Fensterband
  at(7); part(0, 76, 256, 112, '#2f3133'); glass(6, 82, 74, 100); glass(86, 82, 74, 100); part(166, 78, 90, 108, '#8a6446'); for (let i = 0; i < 9; i++) tint(166 + i * 10, 78, 2, 108, 'rgba(0,0,0,.35)'); // Neubau: dunkle Fenster, Holz
  at(8); part(0, 0, 256, 256, '#3a3b3e'); m.fillStyle = '#0ff'; m.fillRect(ox, oy, 256, 46); g.fillStyle = '#fff'; g.fillRect(ox, oy, 256, 46); tint(0, 42, 256, 6, 'rgba(0,0,0,.6)'); glass(7, 54, 242, 172); part(0, 226, 256, 30, '#5b5a59'); part(126, 54, 4, 172, '#4a4b4e'); // Schaufenster
  { const col = ['#c8504a', '#e2b04a', '#5b87a6', '#d9d3c5', '#6f8f62', '#b7749a']; const q = g.createLinearGradient(0, oy + 54, 0, oy + 226); q.addColorStop(0, 'rgba(255,232,190,.05)'); q.addColorStop(1, 'rgba(255,226,180,.32)'); g.fillStyle = q; g.fillRect(ox + 7, oy + 54, 242, 172); for (let i = 0; i < 7; i++) { const x = ox + 24 + i * 34 + rnd() * 8, h = 24 + rnd() * 66, f = g.createRadialGradient(x, oy + 214 - h / 2, 2, x, oy + 214 - h / 2, h * .62); f.addColorStop(0, col[i % 6]); f.addColorStop(1, 'rgba(60,60,60,0)'); g.globalAlpha = .5; g.fillStyle = f; g.beginPath(); g.ellipse(x, oy + 216 - h / 2, 11 + rnd() * 5, h / 2, 0, 0, 7); g.fill(); } g.globalAlpha = .5; g.fillStyle = '#fff1cf'; for (let i = 0; i < 6; i++) g.fillRect(ox + 20 + i * 40, oy + 64, 9, 4); g.globalAlpha = 1; tint(7, 204, 242, 22, 'rgba(40,36,32,.55)'); }
  at(9); part(0, 0, 256, 256, '#3a3b3e'); m.fillStyle = '#0ff'; m.fillRect(ox, oy, 256, 46); g.fillStyle = '#fff'; g.fillRect(ox, oy, 256, 46); tint(0, 42, 256, 6, 'rgba(0,0,0,.6)'); glass(66, 54, 58, 196); glass(132, 54, 58, 196); part(118, 140, 5, 40, '#c9c9c5'); part(133, 140, 5, 40, '#c9c9c5'); glass(7, 54, 48, 172); glass(201, 54, 48, 172); // Ladentür
  at(10); { tint(66, 30, 124, 226, 'rgba(0,0,0,.4)'); part(72, 36, 112, 220, '#efece4'); glass(80, 44, 96, 34); part(80, 84, 96, 166, '#4d5f55'); tint(90, 160, 34, 78, 'rgba(0,0,0,.22)'); tint(132, 160, 34, 78, 'rgba(0,0,0,.22)'); glass(92, 96, 30, 54); glass(134, 96, 30, 54); part(166, 166, 5, 16, '#d8c27a'); part(58, 246, 140, 10, '#a7a39b'); } // Haustür
  at(11); tint(20, 40, 216, 216, 'rgba(0,0,0,.35)'); part(26, 46, 204, 210, '#e3e1db'); for (let i = 0; i < 7; i++) tint(26, 46 + i * 30, 204, 3, 'rgba(0,0,0,.25)'); // Garagentor
  // Vier weitere Schaufenster: Bäckerei, Mode, Aktion, Krimskrams
  const laden = (i, wand, licht, f) => { at(i); part(0, 0, 256, 256, '#34363a'); m.fillStyle = '#0ff'; m.fillRect(ox, oy, 256, 46); g.fillStyle = '#fff'; g.fillRect(ox, oy, 256, 46); tint(0, 42, 256, 6, 'rgba(0,0,0,.6)'); glass(7, 54, 242, 172); const q = g.createLinearGradient(0, oy + 54, 0, oy + 226); q.addColorStop(0, licht); q.addColorStop(1, wand); g.fillStyle = q; g.fillRect(ox + 7, oy + 54, 242, 172); g.save(); g.beginPath(); g.rect(ox + 7, oy + 54, 242, 172); g.clip(); g.translate(ox, oy); f(); g.fillStyle = 'rgba(255,246,220,.85)'; for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(32 + j * 48, 62, 9, 3, 0, 0, 7); g.fill(); } g.restore(); part(0, 226, 256, 30, '#56565a'); part(126, 54, 4, 172, '#44464a'); };
  const R_ = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  laden(12, '#6e5236', '#c9a878', () => { for (const y of [104, 142, 182]) { R_(12, y, 232, 5, '#8a623a'); for (let x = 18; x < 236; x += 15) { g.fillStyle = ['#c98a42', '#a9642c', '#dba65a', '#8f5426'][(x * y) % 4]; g.beginPath(); g.ellipse(x + 6, y - 6, 7, 6 + (x % 3), 0, 0, 7); g.fill(); } } R_(7, 196, 242, 30, '#4b3423'); for (let x = 20; x < 240; x += 40) R_(x, 201, 28, 12, '#e8dcc0'); });
  laden(13, '#57524e', '#b9b3aa', () => { R_(7, 200, 242, 26, '#8b857c'); const k = ['#8c2f3a', '#2f4f7e', '#d8c9a8', '#3f5b46', '#22252b']; [36, 82, 164, 212].forEach((x, i) => { g.fillStyle = '#e2d5c4'; g.beginPath(); g.ellipse(x, 88, 7, 9, 0, 0, 7); g.fill(); g.fillStyle = k[i]; g.beginPath(); g.moveTo(x - 15, 102); g.lineTo(x + 15, 102); g.lineTo(x + 11, 142); g.lineTo(x + (i % 2 ? 20 : 11), 176); g.lineTo(x - (i % 2 ? 20 : 11), 176); g.lineTo(x - 11, 142); g.fill(); R_(x - 7, 176, 5, 24, '#3b3532'); R_(x + 2, 176, 5, 24, '#3b3532'); }); });
  laden(14, '#8d8f90', '#d4d6d6', () => { for (let i = 0; i < 3; i++) R_(20, 118 + i * 34, 216, 3, '#6a6c6e'); for (let x = 22; x < 230; x += 13) for (let i = 0; i < 3; i++) R_(x, 100 + i * 34, 10, 18, ['#d23b32', '#f2c43c', '#3a7fbf', '#eee9dd', '#3fa06a'][(x + i * 3) % 5]); R_(30, 74, 74, 46, '#e03a2f'); g.fillStyle = '#fff'; g.font = '800 38px "Barlow Condensed",sans-serif'; g.textAlign = 'center'; g.fillText('-50%', 67, 110); R_(150, 146, 80, 52, '#f6d13a'); g.fillStyle = '#222'; g.font = '800 26px "Barlow Condensed",sans-serif'; g.fillText('ALLES', 190, 168); g.fillText('MUSS', 190, 190); });
  laden(15, '#3f4a40', '#9fae98', () => { R_(7, 192, 242, 34, '#6b513a'); for (let i = 0; i < 9; i++) { const x = 20 + i * 26, h = 40 + (i * 37 % 55); R_(x - 7, 176, 15, 18, ['#b5654a', '#d9d3c5', '#5b87a6'][i % 3]); g.fillStyle = ['#4e7a3c', '#6d9148', '#35603a'][i % 3]; for (let j = 0; j < 9; j++) { g.beginPath(); g.ellipse(x + Math.sin(j * 2.1) * 12, 172 - h * (j + 1) / 9, 8, 4, j, 0, 7); g.fill(); } if (i % 2) { g.fillStyle = ['#e0567a', '#f0c23c', '#f4efe6'][i % 3]; g.beginPath(); g.arc(x, 170 - h, 6, 0, 7); g.fill(); } } });
  return [a, b].map((k, i) => { const t = new THREE.CanvasTexture(k); if (!i) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; });
}
// Dachfarben aus dem Luftbild: überstrahlte Senf- und Orangetöne zurück auf Ton, Braun und Schiefer holen
const dach = h => { const c = new THREE.Color('#' + h), q = {}; c.getHSL(q, THREE.SRGBColorSpace); if (q.h > .015 && q.h < .17 && q.s > .22) c.setHSL(q.h > .055 ? .045 + (q.h - .055) * .22 : q.h, Math.min(.46, q.s * .86), Math.min(.44, q.l * .84), THREE.SRGBColorSpace); return c; };
// Welche Auslage zu welcher Branche passt: 1 Bäckerei/Essen, 2 Mode, 3 Regalware, 4 Blumen/Deko, 5 neutral
const auslage = k => /bak|caf|rest|fast|food|ice|pastry|butch|deli|bar|pub|confect/.test(k) ? 1 : /cloth|shoe|fashion|bag|jewel|optic|tailor|boutique|sport|bed|fabric/.test(k) ? 2 : /super|conven|kiosk|chem|electr|phone|comput|book|statio|toy|tobac|variety|news|bever|hardw|doityour|pet|green|drug|health|medical/.test(k) ? 3 : /flor|gift|furni|decor|art|interior|garden|kitchen|house|second|antiq|frame|candle/.test(k) ? 4 : 5;
const brickish = c => { const h = c.getHex(), r = h >> 16, g = h >> 8 & 255; return r / (g + 1) > 1.33 || r < 86; };
const NOISE = 'float cov(float d,float hw,float p){return clamp((hw-d)/p+.5,0.,1.)*min(1.,2.*hw/p);}float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}';
// Klinker, Putz, Dachziegel, Fenster und Schaufenster entstehen im Shader; Feinheiten blenden mit der Entfernung aus
function wallMaterial(night,wet,mobile,far) {
  const [ta, tm] = facadeAtlas();
  const m = mobile ? new THREE.MeshLambertMaterial({vertexColors:true})
    : new THREE.MeshStandardMaterial({vertexColors:true,metalness:0,roughness:1});
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tA: { value: ta }, tM: { value: tm }, uN: night, uSnow: SNOW, uDamp:wet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLocalY;attribute vec2 aT;attribute vec4 aK;varying vec2 vT;varying vec4 vK;varying vec3 vP,vNn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=aT;vK=aK;vP=position;vP.y=aLocalY;vNn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tA,tM;uniform float uN,uSnow,uDamp;varying vec2 vT;varying vec4 vK;varying vec3 vP,vNn;' + NOISE).replace('#include <color_fragment>', `
      vec3 wc=vColor,N=normalize(vNn);int kd=int(vK.x+.5);float px=max(length(dFdx(vP)),length(dFdy(vP)));
      ${mobile ? "" : relief}
      if(kd==1||kd==2){
        if(kd==1)wc=mix(vec3(dot(wc,vec3(.3,.5,.2))),wc,.74)*vec3(1.16,1.08,.94)+.008;else wc*=.93;
        float h=dot(vP.xz,vec2(-N.z,N.x)),y=vP.y;
        if(kd==1){float fd=1.-smoothstep(.014,.046,px),r=floor(y/.083),q=h/.25+.5*mod(r,2.);vec2 e=vec2(fract(q)*.25,fract(y/.083)*.083);float mo=max(cov(min(e.x,.25-e.x),.006,px),cov(min(e.y,.083-e.y),.0065,px)),t=hs(vec2(floor(q),r));
          vec3 bc=wc*(.80+.36*t);bc=mix(bc,bc*vec3(.62,.60,.66),step(.9,hs(vec2(r,floor(q)+9.))));bc=mix(bc,vec3(dot(wc,vec3(.42))+.10),mo*.55);wc=mix(wc*(.93+.09*ns(vec2(h*1.3,y*1.9)))+.012,bc,fd);}
        else{float fd=1.-smoothstep(.008,.03,px);wc*=.96+.05*ns(vec2(h*.6,y*.6))+fd*.10*(ns(vec2(h,y)*34.)*.6+ns(vec2(h,y)*81.)*.4-.5);if(y<.45)wc=mix(vec3(.30,.29,.28),wc,.34);}
        wc*=mix(.74,1.,smoothstep(0.,1.1,y));
        float patina=ns(vec2(h*.21,y*.26)+3.)*.10+ns(vec2(h*1.3,y*.9))*.05-.07*smoothstep(.70,.96,ns(vec2(h*2.7,y*.10+7.)))*smoothstep(.01,.0,px-.1);
        wc*=.92+patina;
        wc*=1.-.07*(1.-smoothstep(.0,.05,abs(y-.38)));
        if(y<.37)wc=mix(wc,vec3(.16,.150,.138),.55);
        ${mobile ? "" : facade}
        int st=int(floor(vK.y+.5));
        if(st>=0 && y>=0.){
          vec2 ce=floor(vT),f=clamp(fract(vT),.006,.994);float bh=hs(floor(vColor.rg*913.)+vK.w+3.),rh=hs(ce*1.7+floor(vColor.gb*517.)+floor(N.xz*9.)+17.);
          bool shop=vK.z>.5&&ce.y<.5;
          if(shop){float sw=hs(vec2(floor(ce.x/3.)+bh*57.,bh*13.));int ty=int(vK.z-.5);st=mod(ce.x,3.)==1.?9:ty==5?8:ty>0?11+ty:sw<.24?12:sw<.48?13:sw<.70?14:sw<.86?15:8;}else if(ce.y<.5&&abs(ce.x-vK.w)<.4)st=10;
          if(rh>.5&&st!=10&&st<12)f.x=1.-f.x;
          vec2 o=vec2(mod(float(st),4.),floor(float(st)/4.)),uv=vec2(o.x+f.x,4.-o.y-1.+f.y)/4.,gx=dFdx(vT)/4.,gy=dFdy(vT)/4.;
          vec3 a=textureGrad(tA,uv,gx,gy).rgb,k=textureGrad(tM,uv,gx,gy).rgb;
          vec3 V=normalize(-vViewPosition * mat3(viewMatrix)),R=reflect(V,N);float fr=pow(1.-abs(dot(V,N)),3.);
          vec3 sk=mix(vec3(.34,.36,.36),vec3(.55,.68,.80),smoothstep(-.05,.35,R.y+.12*ns(R.xz*7.+ce)))*(1.-uN*.88);
          vec3 gl=a;if(!shop&&st!=10&&rh>.35)gl=mix(gl,vec3(.62,.60,.55),smoothstep(.10,.13,abs(f.x-.5))*.6);
          float horizon=smoothstep(.01,.08,R.y-.16*ns(R.xz*11.));
          sk*=mix(vec3(.24,.30,.21),vec3(.93,1.,1.07),horizon);
          gl=mix(gl,sk,shop?.10+.58*fr:.37+.47*fr);
          gl*=.62+.58*rh;
          if(!shop && st<3){
            float curtain=smoothstep(.13+.047*rh,.165+.047*rh,abs(f.x-.5));
            gl=mix(gl,vec3(.55,.51,.42)*(.68+.2*sin(f.x*128.)*(1.-smoothstep(.016,.05,px))),curtain*step(.52,rh)*.59);
            float deep=1.-smoothstep(.12,.36,abs(f.x-.5));
            gl*=.74+.26*deep;
          }
          // Teilweise geschlossene Rollläden und Schatten der Laibung.
          if(!shop && st<4 && rh<.23){
            float blind=smoothstep(.72-rh*1.6,.735-rh*1.6,f.y);
            gl=mix(gl,vec3(.46,.43,.38)*(.90+.10*cos(f.y*146.)*(1.-smoothstep(.016,.05,px))),blind);
          }
          gl*=.8+.2*smoothstep(.18,.42,1.-f.y);
          vec3 pc=a;if(st==10)pc*=mix(vec3(1.),vec3(.7+.6*bh,.9,1.25-.6*bh),step(a.r,.5)*.8);
          vec3 fa=.07+.30*vec3(hs(vec2(bh*91.,1.)),hs(vec2(bh*91.,2.)),hs(vec2(bh*91.,3.)));fa=mix(vec3(dot(fa,vec3(.33))),fa,.6);if(bh<.4)fa=vec3(.55,.53,.49);else if(bh<.6)fa=vec3(.05,.052,.058);
          wc=mix(wc*a,pc,k.g);wc=mix(wc,gl,k.r);wc=mix(wc,fa,k.b*(1.-k.r));
          float on=shop?.9:step(.60,hs(ce+rh*7.+bh))*(.45+.55*rh);
          ${mobile ? "" : rooms}
          totalEmissiveRadiance+=uN*on*k.r*(shop?vec3(1.,.86,.62)*(.16+a*1.25):mix(vec3(1.,.72,.36),vec3(.95,.86,.66),bh)*1.05);
          if(shop)totalEmissiveRadiance+=uN*.35*fa*k.b+a*a*k.r*.55*(1.-fr)*(1.-uN);
        }
      }else if(kd==3){
        vec2 g=normalize(N.xz+1e-5);float sl=dot(vP.xz,g)/max(N.y,.2),h=dot(vP.xz,vec2(-g.y,g.x)),fd=1.-smoothstep(.02,.07,px),r=sl/.34,c=h/.21;
        float w=sin(c*6.2832)*.5+.5,t=hs(floor(vec2(c,r)));wc*=mix(.83+.24*ns(vP.xz*.78),(.68+.45*w)*(.82+.35*t)*mix(1.,.48,step(.84,fract(r))),fd);
        ${mobile ? "" : tiles}
        wc*=.88+.2*ns(vP.xz*.34);wc=mix(vec3(dot(wc,vec3(.3,.5,.2))),wc,.80);
      }else if(kd==4){wc*=.86+.2*ns(vP.xz*.5)+.1*ns(vP.xz*9.)*(1.-smoothstep(.03,.1,px));}
      if(uSnow>.01&&kd!=1&&kd!=2)wc=mix(wc,vec3(.60,.65,.74)*(.9+.14*ns(vP.xz*1.7)),uSnow*smoothstep(.3,.7,N.y)*smoothstep(.12,.5,ns(vP.xz*.6)*.6+ns(vP.xz*3.1)*.25+uSnow*.35-.15));
      diffuseColor.rgb*=wc;`);
    far?.shader(s);
    if(!mobile) s.fragmentShader=s.fragmentShader
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        iblIrradiance*=.18;
        radiance*=mix(.78,.15,smoothstep(.25,.68,finish));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(finish,.14,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=normalize(normal+mat3(viewMatrix)*perturb*(1.-uSnow*.85));`);
  };
  return m;
}
// Schneedecke 0..1, gemeinsam für Boden, Dächer, Möbel und Laub
const SNOW = { value: 0 };
// Bodenbeläge: 1 Asphalt, 2 Klinker, 3 Kopfstein, 4 Platten, 5 Wassergebundener Weg; Grün bekommt Halme
const GROUND = `float rf=0.;float px=max(length(dFdx(vW)),length(dFdy(vW)));int gk=int(vG+.5);vec3 gc=diffuseColor.rgb;
  if(gk==1){
    float fd=1.-smoothstep(.008,.03,px);
    float grain=hs(floor(vW*44.));
    float roadPatch=ns(vW*.28)+.14*ns(vW*3.);
    gc*=.87+.22*roadPatch+fd*(.28*(grain-.5)+.17*(ns(vW*15.)-.5));
    if(vRoad.z>1.){
      float t=vRoad.y, edge=vRoad.z-abs(vRoad.x);
      float tyre=abs(abs(edge-min(vRoad.z*.5,1.94))-.79);
      float groove=(1.-smoothstep(.06,.43,tyre))*(.6+.4*ns(vec2(edge*2.,t*.13)));
      gc*=1.-.19*groove;
      float joint=abs(edge-.36+.012*ns(vW*5.));
      float side=1.-smoothstep(.34,.38,edge);
      gc=mix(gc,vec3(.132,.129,.114)*(.78+.46*grain*fd),side*.72);
      gc*=1.-.55*(1.-smoothstep(0.,.03+px,joint))-.24*side*step(.948,fract(t*2.));
      float drain=step(.02,edge)*step(edge,.34)*step(.25,mod(t+5.,31.))*step(mod(t+5.,31.),.84);
      gc=mix(gc,vec3(.028+.044*step(.52,fract(t*15.))),drain*fd);
      float seam=abs(vRoad.x+.08*(ns(vW*3.)-.5));
      gc*=1.-.31*(1.-smoothstep(.008,.025+px,seam));
      gc*=1.-.18*smoothstep(.72,.74,roadPatch);
    }
  }
  else if(gk==7){gc*=.82+.21*ns(vW*2.);}
  else if(gk==8){gc*=.84+.16*ns(vW*12.)-.37*step(.88,hs(floor(vW*35.)))*(1.-smoothstep(.02,.07,px));}
  else if(gk==2){float fd=1.-smoothstep(.016,.05,px);vec2 p=mat2(.7071,.7071,-.7071,.7071)*vW/.1;vec2 i=floor(p);float m=mod(i.x-i.y,4.);bool hz=m<2.;vec2 b=hz?vec2(i.x-m,i.y):vec2(i.x,i.y-(m<3.?1.:0.));vec2 q=p-b;if(!hz)q=q.yx;float e=min(min(q.x,2.-q.x),min(q.y,1.-q.y));gc*=mix(1.,(.84+.30*hs(b+(hz?0.:50.)))*(1.-.42*cov(e*.1,.005,px)),fd);}
  else if(gk==3){float fd=1.-smoothstep(.016,.05,px);float r=floor(vW.y/.11+.8*sin(vW.x*1.6));vec2 q=vec2(vW.x/.12+.5*mod(r,2.),vW.y/.11+.8*sin(vW.x*1.6));vec2 f=fract(q)-.5;float t=hs(floor(q));gc*=mix(1.,(.86+.26*t)*(1.05-.52*smoothstep(.34-px*2.,.5+px*2.,max(abs(f.x),abs(f.y)))),fd);}
  else if(gk==4){float fd=1.-smoothstep(.05,.14,px);float r=floor(vW.y/.3);vec2 q=vec2(vW.x/.45+.5*mod(r,2.),vW.y/.3),f=fract(q);gc*=mix(1.,(.93+.14*hs(floor(q)))*(1.-.36*cov(min(min(f.x,1.-f.x)*.45,min(f.y,1.-f.y)*.3),.005,px)),fd);}
  else if(gk==5){float fd=1.-smoothstep(.008,.028,px);gc*=(.9+.2*ns(vW*.7))*mix(1.,.86+.28*hs(floor(vW*45.)),fd);}
  float lu=dot(gc,vec3(.33,.45,.22));if(gk==0)gc=mix(gc,lu*vec3(1.04,1.,.92),smoothstep(-.02,.08,(gc.b-gc.r)/(lu+.001)));float gw=gk==0?smoothstep(-.06,.06,(gc.g-max(gc.r,gc.b))/(lu+.001)):0.;
  if(gw>0.){float fd=1.-smoothstep(.006,.03,px),fm=1.-smoothstep(.03,.2,px);float b=ns(vW*vec2(46.,19.))*.6+ns(vW.yx*vec2(38.,16.)+7.)*.6,m=ns(vW*1.7)*.5+ns(vW*5.3+9.)*.5;gc*=mix(1.,.80+.40*m,fm*gw);gc*=mix(1.,.66+.60*b,fd*gw);gc=mix(gc,vec3(.62,.62,.45),fd*gw*step(.9993,hs(floor(vW*34.))));}
  if(gk==0&&gw<1.){float r=floor(vW.y/.1),fd=1.-smoothstep(.016,.05,px),z=step(.52,ns(vW*.045+4.));vec2 q=vec2(vW.x/.2+.5*mod(r,2.),vW.y/.1),f=fract(q);float st=(.93+.14*hs(floor(q)))*(1.-.30*cov(min(min(f.x,1.-f.x)*.2,min(f.y,1.-f.y)*.1),.004,px));float er=smoothstep(1.4,2.,gc.r/(gc.b+.001)),fl=1.-smoothstep(.01,.05,px);vec3 er3=vec3(.86+.28*ns(vW*3.1))*mix(1.,.7+.6*hs(floor(vW*23.)),fl);er3*=mix(vec3(1.),vec3(1.35,1.05,.7),fl*step(.93,hs(floor(vW*13.)+3.)));gc*=mix(vec3(1.),mix(vec3(mix(.92+.16*ns(vW*9.),mix(1.,st,fd),z)*(.94+.12*ns(vW*.6))),er3,er),1.-gw);}
  if(gk==6){vec2 q=vW*.9;float a=ns(q+vec2(uTi*.5,uTi*.3)),b=ns(q*2.3-vec2(uTi*.6,-uTi*.4)),rp=(a*.6+b*.4)-.5;float up=abs(normalize(vViewPosition).y);float fr=pow(1.-clamp(up+rp*.2,0.,1.),2.4)*(.62+.38*smoothstep(.25,.75,ns(vW*vec2(.045,.06)+rp*.5)));gc=vec3(.035,.075,.065)*(.8+.7*a);totalEmissiveRadiance+=uWc*(.05+.52*fr+.10*smoothstep(.22,.36,rp)*(1.-smoothstep(.05,.5,px)));rf=.94;}
  float exposed=1.;
  if(gk==9)exposed=0.;
  else if((uWet>.01||uSnow>.01)&&gk!=6)exposed=1.-shelter(vec3(vW.x,vHeight,vW.y));
  if(uSnow>.01&&gk!=6&&exposed>.01){float sn=ns(vW*.13)*.5+ns(vW*.9)*.32+ns(vW*5.)*.18,c=gk==1?.62*smoothstep(.5,.78,sn)*uSnow:smoothstep(gk==0?.18:.5,gk==0?.55:.95,uSnow*(.5+sn));vec3 w=vec3(.60,.65,.74)*(.88+.16*ns(vW*11.)+.05*ns(vW*47.));w+=.5*step(.9988,hs(floor(vW*55.)))*(1.-smoothstep(.01,.04,px));gc=mix(gc,w,c*exposed);}
  if(uWet>.01&&gk!=6){float pu=smoothstep(.52,.72,ns(vW*.55)*.7+ns(vW*2.3)*.3),hd=gk>0?1.:.35,fr=pow(1.-abs(normalize(vViewPosition).y),3.);float k=uWet*hd*exposed;gc*=1.-.42*k;totalEmissiveRadiance+=uWc*k*(.05+.30*fr+pu*(.10+.38*fr));rf=k*(gk>0?.34+.62*pu:.5*pu);}
  diffuseColor.rgb=gc;`;
// Straßenmöbel und Schilder entlang der Einkaufsstraßen, dazu Markthalle und Kletterturm (Maße nach Fotos geschätzt)
function extras(W, scene, roads, plaza, laeden, mobile) {
  const D = new Buf(), box = (B, x, z, y0, y1, hx, hz, a, c) => { const s = Math.sin(a), k = Math.cos(a), P = (u, v, y) => [x + u * k + v * s, y, z - u * s + v * k], p = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]; for (let i = 0; i < 4; i++) { const q = p[i], r = p[(i + 1) % 4]; B.tri(P(...q, y0), P(...q, y1), P(...r, y1), c); B.tri(P(...q, y0), P(...r, y1), P(...r, y0), c); } B.up(P(...p[0], y1), P(...p[1], y1), P(...p[2], y1), c); B.up(P(...p[0], y1), P(...p[2], y1), P(...p[3], y1), c); };
  const tube = (B, x, z, r0, r1, y0, y1, n, c) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, r, y) => [x + Math.cos(t) * r, y, z + Math.sin(t) * r]; B.tri(p(a, r0, y0), p(a, r1, y1), p(b, r1, y1), c); if (r0 > .001) B.tri(p(a, r0, y0), p(b, r1, y1), p(b, r0, y0), c); } };
  const bar = (B, p, q, r, c) => { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d), u = Math.abs(d[1]) > l * .9 ? [1, 0, 0] : [0, 1, 0], x = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], m = Math.hypot(...x), X = x.map(v => v / m * r), y = [d[1] * X[2] - d[2] * X[1], d[2] * X[0] - d[0] * X[2], d[0] * X[1] - d[1] * X[0]].map(v => v / l), o = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [0, 1, 2].map(i => X[i] * a + y[i] * b)); for (let i = 0; i < 4; i++) { const a = o[i], b = o[(i + 1) % 4], P = (e, f) => e.map((v, j) => v + f[j]); B.tri(P(p, a), P(q, a), P(q, b), c); B.tri(P(p, a), P(q, b), P(p, b), c); B.tri(P(p, a), P(q, b), P(q, a), c); B.tri(P(p, a), P(p, b), P(q, b), c); } };
  const green = C('#2c4438'), wood = C('#8a6a48'), stone = C('#a9a59c'), steel = C('#767d81'), anth = C('#3c3f42'), hedge = C('#54733c'), lampC = C('#f2ead2');
  W.swan = []; W.park = []; W.bol = [];
  const along = (r, step, off, both, f) => { let acc = step / 2, side = 1; for (let i = 0; i < r.q.length - 1; i++) { const [ax, az] = r.q[i], [bx, bz] = r.q[i + 1], l = Math.hypot(bx - ax, bz - az); if (!l) continue; const dx = (bx - ax) / l, dz = (bz - az) / l; for (; acc < l; acc += step) { for (const s of both ? [1, -1] : [side]) { const x = ax + dx * acc - dz * off * s, z = az + dz * acc + dx * off * s; if (x > W.b.x0 && x < W.b.x1 && z > W.b.z0 && z < W.b.z1) f(x, z, Math.atan2(dz * s, -dx * s), s); } side = -side; } acc -= l; } };
  const free = (x, z, m) => { const p = { x, z }; let h = 0; const o = W.push(p, m, () => h = 1); return !h && Math.hypot(p.x - x, p.z - z) < .01; };
  const ok = (x, z, m) => { const r = W.road(x, z); return (!r || r.d > m) && !W.inWater(x, z); };
  for (const r of roads) {
    const bf = r.n === 'Bahnhofstraße', lg = r.c === 5;
    if (bf || lg) along(r, bf ? 24 : 30, r.w / 2 + (bf ? 1.5 : .6), 0, (x, z, a) => { if (ok(x, z, .3) && free(x, z, .5)) W.swan.push({ x, z, a }); });
    if (bf) along(r, 5, r.w / 2 + .55, 1, (x, z) => { if (ok(x, z, .2) && free(x, z, .4)) { tube(D, x, z, .11, .09, 0, .82, 7, stone); tube(D, x, z, .09, 0, .82, .9, 7, stone); } });
    if (lg) along(r, 26, r.w / 2 - .4, 0, (x, z, a) => { if (!free(x, z, 1.4)) return; if (rnd() < .5) { box(D, x, z, .38, .46, .95, .24, a, wood); for (const o of [-.7, .7]) box(D, x + Math.cos(a) * o, z - Math.sin(a) * o, 0, .38, .05, .2, a, anth); } else { box(D, x, z, 0, .62, .7, .7, a, anth); tube(D, x, z, .62, .75, .6, 1.05, 8, hedge); tube(D, x, z, .75, 0, 1.05, 1.75, 8, hedge); } });
    if (r.n === 'Bernhard-Sanders-Weg' && r.w < 3 || r.c === 6 && r.q.some(([x, z]) => x > -420 && x < -120 && z > 330 && z < 620)) along(r, 32, r.w / 2 + .9, 0, (x, z, a) => { if (ok(x, z, .4) && free(x, z, .5)) W.park.push({ x, z, a }); });
  }
  { // Kletterturm am Markt
    const X = -27, Z = 178, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (const [a, b] of P) { bar(D, [X + a, 0, Z + b], [X + a, 7.6, Z + b], .06, steel); bar(D, [X + a, 7.6, Z + b], [X, 11, Z], .035, steel); bar(D, [X + a * 1.7, 0, Z + b * 1.7], [X + a * 1.7, 4.4, Z + b * 1.7], .05, steel); } for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4]; for (let y = .6; y < 7.7; y += .55) bar(D, [X + a[0], y, Z + a[1]], [X + b[0], y, Z + b[1]], .022, steel); for (let t = .2; t < 1; t += .2) bar(D, [X + a[0] + (b[0] - a[0]) * t, 7.6, Z + a[1] + (b[1] - a[1]) * t], [X, 11, Z], .02, steel); }
    box(D, X, Z, 2.4, 2.5, 1, 1, 0, anth); box(D, X, Z, 4.9, 5, 1, 1, 0, anth); box(D, X + 1.1, Z, .9, 1.7, .04, .5, 0, C('#d8a92c')); let q = [X - 1, 4.6, Z]; for (let i = 1; i <= 9; i++) { const t = i / 9, n = [X - 1 - 4.2 * t, 4.6 * (1 - t) + .4 * t, Z + Math.sin(t * 4) * 1.6]; bar(D, q, n, .4, C('#7f8a62')); q = n; } W.walls.addSeg({ x1: X - 1, z1: Z - 1, x2: X + 1, z2: Z + 1, h: 8 }, 1.5); W.walls.addSeg({ x1: X - 1, z1: Z + 1, x2: X + 1, z2: Z - 1, h: 8 }, 1.5);
  }
  { // Weberstraße: Poller, Palmen vor dem Kino, Werbepylone ohne echte Marken, türkise Dachspitzen
    for (const r of roads) if (r.n === 'Weberstraße') along(r, 3, r.w / 2 + 4, 1, (x, z) => { if (x < 12 && x > -75 && z < -346 && z > -372 && ok(x, z, 1) && free(x, z, .4)) box(D, x, z, 0, 1, .06, .06, .1, anth); });
    const pyl = (x, z, a, w, h, c) => { const u = Math.cos(a), v = Math.sin(a), n = c.length, H = (h - 2) / n; for (const o of [-w * .32, w * .32]) box(D, x + u * o, z - v * o, 0, h, .12, .12, a, anth); c.forEach((k, i) => box(D, x, z, 2 + i * H + .06, 2 + (i + 1) * H - .06, w / 2, .16, a, C(k))); W.walls.addSeg({ x1: x - u * w * .32, z1: z + v * w * .32, x2: x + u * w * .32, z2: z - v * w * .32, h: 2 }, 1.5); };
    pyl(-72, -353.5, 1.45, 4, 10.5, ['#33363a', '#d9b62f', '#7fa33c', '#e8e6e0', '#8f2f3a', '#e8e6e0', '#24324f']); pyl(-147, -373.5, 1.3, 3.2, 7.2, ['#3a5f9e', '#eeece6', '#eeece6', '#eeece6']);
    const palm = C('#4f7a3a'); for (const [x, z] of [[-22, -367], [-28, -366]]) { tube(D, x, z, .5, .6, 0, .9, 10, anth); tube(D, x, z, .1, .08, .9, 2.4, 6, wood); for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28, y = 2.4 + (i % 3) * .25; bar(D, [x, y - .1, z], [x + Math.cos(a) * 1.1, y + .15, z + Math.sin(a) * 1.1], .035, palm); } }
    const tq = C('#4fa9ac'); for (const [x, z, y] of [[-172, -431, 11], [-196, -434, 11], [-219, -439, 11]]) { const q = [[-2.6, -2.6], [2.6, -2.6], [2.6, 2.6], [-2.6, 2.6]].map(([a, b]) => [x + a, y, z + b]); for (let i = 0; i < 4; i++) { D.tri(q[i], [x, y + 3.4, z], q[(i + 1) % 4], tq); D.tri(q[i], q[(i + 1) % 4], [x, y + 3.4, z], tq); } } }
  { // Max-Planck-Gymnasium: Schulschild, Fahrradbügel, Theaterschild
    const sgn = (t, w, h, x, y, z, a, bg, fg) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, .1), new THREE.MeshLambertMaterial({ map: W.sign(t, w, h, bg, fg) })); o.position.set(x, y, z); o.rotation.y = a; scene.add(o); };
    sgn('Max-Planck-Gymnasium', 4.4, .7, 127, 1.55, 760, .74, '#f1efe9', '#25364a'); for (const o of [-1.9, 1.9]) box(D, 127 + Math.cos(.74) * o, 760 - Math.sin(.74) * o, 0, 1.9, .05, .05, .74, anth);
    for (let i = 0; i < 9; i++) for (const k of [0, 1]) { const x = 113 + i * 1.05 + k * 5, z = 667 + i * 1.25 - k * 4.4; if (!free(x, z, .4)) continue; const u = [.72, -.62]; bar(D, [x, 0, z], [x, .8, z], .025, steel); bar(D, [x + u[0], 0, z + u[1]], [x + u[0], .8, z + u[1]], .025, steel); bar(D, [x, .8, z], [x + u[0], .8, z + u[1]], .025, steel); }
    box(D, 97.2, 785.6, 4.45, 5.3, 6.4, .22, .72, C('#5d5f68')); sgn('Theater Kleines Haus', 5, .6, 95.5, 4.9, 787.35, .72, '#5d5f68', '#e0382e'); }
  // Schulschilder am Grundstücksrand, zur nächsten Straße gedreht (Standort frei gewählt)
  for (const z of W.polys) if (z.t === 'z' && z.n !== 'Max-Planck-Gymnasium') { const q = pts(z.p); let b = null; for (let i = 0; i < q.length; i++) { const a = q[i], d = q[(i + 1) % q.length], l = Math.hypot(d[0] - a[0], d[1] - a[1]); for (let t = 3; t < l - 3; t += 4) for (const s of [1, -1]) { const nx = (d[1] - a[1]) / l * s, nz = -(d[0] - a[0]) / l * s, x = a[0] + (d[0] - a[0]) * t / l, y = a[1] + (d[1] - a[1]) * t / l, X = x - nx * 1.2, Z = y - nz * 1.2, r = W.road(X, Z), r2 = W.road(x + nx * 2, y + nz * 2); if (!r || !r2 || r2.d >= r.d || r.s.c > 4 || r.d < 1.6 || !free(X, Z, 1.2)) continue; if (!b || r.d < b.d) b = { d: r.d, x: X, z: Z, a: Math.atan2(nx, nz) }; } }
    if (!b) continue; const w = 3.6, o = new THREE.Mesh(new THREE.BoxGeometry(w, .6, .1), new THREE.MeshLambertMaterial({ map: W.sign(z.n, w, .6, '#f1efe9', '#25364a') })); o.position.set(b.x, 1.5, b.z); o.rotation.y = b.a; scene.add(o); for (const e of [-1.6, 1.6]) box(D, b.x + Math.cos(b.a) * e, b.z - Math.sin(b.a) * e, 0, 1.8, .05, .05, b.a, anth); (W.schild ||= []).push([z.n, b.x, b.z, b.a]); }
  { // Marktstände auf dem Rathausplatz
    for (const [x, z, a, c] of [[-54, 178, .35, '#e0b52c'], [-66, 186, .35, '#3fa7a4'], [-76, 214, .5, '#b8433a'], [-86, 226, .5, '#e9e4d6']]) { const c1 = C(c); box(D, x, z, .1, 1, 2.6, .9, a, C('#2f6a45')); box(D, x, z, 1, 1.15, 2.6, .9, a, wood); for (const u of [-2.5, 2.5]) for (const v of [-.8, .8]) { const X = x + u * Math.cos(a) + v * Math.sin(a), Z = z - u * Math.sin(a) + v * Math.cos(a); box(D, X, Z, 0, 2.5, .04, .04, a, steel); } box(D, x, z, 2.45, 2.62, 3.1, 1.7, a, c1); W.walls.addSeg({ x1: x - 2.6 * Math.cos(a), z1: z + 2.6 * Math.sin(a), x2: x + 2.6 * Math.cos(a), z2: z - 2.6 * Math.sin(a), h: 1.6 }, 1.5); }
  }
  if (HEIM) landmarks(W, scene, { THREE, Buf, box, tube, C });
  W.laeden = makeLaeden(W, scene, laeden, mobile, { box, D, C });
  { const o = new THREE.Mesh(D.geo(), W.plainMat); o.castShadow = o.receiveShadow = true; scene.add(o); }
  // Übrige Schaufenster im Kern ohne Laden in den Kartendaten: frei erfundene Namen
  const words = [['Brotzeitumstellung', '#6b3a1e', '#f4e6c8'], ['Hier war mal ein Laden', '#e9e4d6', '#39424f'], ['Neueröffnung seit 2019', '#b3202a', '#ffffff'], ['Räumungsverkauf Teil 7', '#e0b52c', '#222222'], ['Komme gleich wieder', '#22333f', '#ffffff'], ['Kurz mal weg', '#1f1f22', '#e5d3b0'], ['Dies & Jenes', '#7a2430', '#ffffff'], ['Zu vermieten. Bitte.', '#23405e', '#f2ead6'], ['Pop-up seit Jahren', '#c0392b', '#ffe9a8'], ['Schaufenster Kucken', '#eae6df', '#222222'], ['Laden 2.0 (Beta)', '#1e6f8e', '#ffffff'], ['Mittagspause', '#3a332c', '#d9bd7c'], ['Alles muss bleiben', '#2f6a45', '#ffffff'], ['Nur gucken', '#d8602c', '#ffffff']], T = words.map(() => ({ p: [], n: [], u: [], i: [] }));
  let w = 0; for (const q of W.shops) { const k = T[(w++ * 5) % words.length], L = Math.min(q.w, 4.2), t0 = .5 - L / q.l / 2, t1 = .5 + L / q.l / 2, P = (t, y) => [q.a[0] + q.dx * t + q.nx * .09, y, q.a[1] + q.dz * t + q.nz * .09], b = k.p.length / 3, H = L * .13; k.p.push(...P(t0, 3.02 - H / 2), ...P(t0, 3.02 + H / 2), ...P(t1, 3.02 + H / 2), ...P(t1, 3.02 - H / 2)); for (let i = 0; i < 4; i++) k.n.push(q.nx, 0, q.nz); q.s > 0 ? k.u.push(1, 0, 1, 1, 0, 1, 0, 0) : k.u.push(0, 0, 0, 1, 1, 1, 1, 0); q.s > 0 ? k.i.push(b, b + 1, b + 2, b, b + 2, b + 3) : k.i.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  T.forEach((k, i) => { if (!k.i.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(k.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(k.u, 2)); g.setIndex(k.i); const t = W.sign(words[i][0], 4.2, .55, words[i][1], words[i][2]); scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 }))); });
}
export function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

export function buildWorld(scene, data, mobile, height, tiles, laeden = [], moebel = {}, spans = [], hot = null) {
  if (hot?.bn) data = data.concat(hot.bn); if (hot) ({ laeden, data } = treffPlan(laeden, hot, data)); laeden = autoPlan(laeden, hot, data); wachePlan(hot); laeden = laedenNeu(marktPlan(laeden, hot, data)); const plan = ladenPlan(laeden);
  const first=scene.children.length;
  const W = { height, walls: new Grid(), roads: new Grid(), trees: new Grid(), nodes: [], adj: [], walk: [], land: {}, water: [], chunks: [], polys: data };
  attachQueries(W); W.nearRoad = (x, z) => { const r = W.road(x, z); return r && r.s.c <= 4 && r.d < .6; };
  const by = t => data.filter(r => r.t === t);
  W.border=by('m')[0].border;
  const mb = by('m')[0].b; W.b = { x0: mb[0] / 10, z0: mb[1] / 10, x1: mb[2] / 10, z1: mb[3] / 10 };
  const ml = by('m')[0].l || mb, luft = { x0: ml[0] / 10, z0: ml[1] / 10, x1: ml[2] / 10, z1: ml[3] / 10 };
  for (const l of by('l')) W.land[l.n] = { x: l.p[0] / 10, z: l.p[1] / 10 };

  if (!HEIM) { W.karte = KARTE; ersatzorte(W.land); }

  // --- Boden: eine einzige Fläche, in Malreihenfolge übereinander
  // Jede Ebene bleibt in Malreihenfolge. Die GPU bekommt nur sichtbare Kacheln.
  const surfaces = new Map();
  let layer = 0;
  function ground(x,z) {
    const key = layer + ':' + Math.floor(x/500) + ':' + Math.floor(z/500);
    if (!surfaces.has(key)) surfaces.set(key, {buf:new Buf(),layer});
    return surfaces.get(key).buf;
  }
  const G = {
    strip(p,...args) {
      const q=[p[0]];
      for(let i=1;i<p.length;i++){
        const [x,z]=p[i-1],[X,Z]=p[i],n=Math.ceil(Math.hypot(X-x,Z-z)/(mobile?7:4));
        for(let j=1;j<n;j++) q.push([x+(X-x)*j/n,z+(Z-z)*j/n]);
        q.push(p[i]);
      }
      ground(...p[0]).strip(q,...args);
    },
    poly(p,...args) { ground(...p[0]).poly(p,...args); },
    disc(x,z,r,c) { ground(x,z).disc(x,z,r,c,6); }
  }, col = { base: C('#667d49'), w: C('#33606b'), f: C('#4d6b38'), s: C('#5f9a48'), l: C('#b5563c'), y: C('#c9ae72'), p: C('#6d6d70'), d: C('#b3a08d'), g: C('#6f9a4a'), i: C('#97938a'), walk: C('#aaa196'), asph: C('#535556'), side: C('#5a5a5f'), foot: C('#b9aa8c'), ped: C('#b58f7c'), mark: C('#e9e6dc'), curb: C('#a59f94'), klink: C('#8a5a4e'), sett: C('#8f8b86'), slab: C('#a39f99'), dark: C('#57565a'), bal: C('#77695d'), rail: C('#b9b4ae') };
  col.w.k = 6; col.curb.k=7; col.mark.k=8; col.asph.k = col.side.k = 1; col.klink.k = 2; col.sett.k = 3; col.slab.k = col.walk.k = 4; col.foot.k = 5; col.ped = col.slab;
  const { x0, z0, x1, z1 } = W.b, M = 900;

  const areas = by('a');
  const crops=['#ac995e','#8d9752','#99a664'].map(C);
  for(const a of areas) if(a.k!=='w' && a.outer){
    G.poly(pts(a.p),(a.i||[]).map(pts),0,a.crop===undefined ? col[a.k] : crops[a.crop]);
  }
  layer++;
  for (const a of areas) if (a.k === 'w') { const o = pts(a.p), h = (a.i || []).map(pts); G.poly(o, h, 0, col.w); const xs=o.map(p=>p[0]), zs=o.map(p=>p[1]);
    W.water.push({o,h,left:Math.min(...xs),right:Math.max(...xs),top:Math.min(...zs),bottom:Math.max(...zs)}); }
  const bach = new Map(); for (const v of by('v')) { const p = pts(v.p); G.strip(p, v.w, col.w); for (let i = 0; i < p.length - 1; i++) { const [a, b] = p[i], [c, d] = p[i + 1], s = [a, b, c, d, v.w / 2 + .25], l = Math.hypot(c - a, d - b), n = Math.ceil(l / 20) + 1; for (let k = 0; k <= n; k++) { const q = Math.floor((a + (c - a) * k / n) / 40) + ',' + Math.floor((b + (d - b) * k / n) / 40), L = bach.get(q) || bach.set(q, new Set()).get(q); L.add(s); } } }
  W.belag = belagKarte(hot); const imNeubau = neuKarte(hot);
  // Wasser für Bewuchs und Tiere: Seen ohne Brückenregel, dazu Delme und Bäche
  W.nass = (x, z) => { for (const w of W.water) if (x >= w.left && x <= w.right && z >= w.top && z <= w.bottom && inPoly(w.o, x, z) && !w.h.some(h => inPoly(h, x, z))) return true; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const [a, b, c, d, r] of bach.get(Math.floor((x + i * 6) / 40) + ',' + Math.floor((z + j * 6) / 40)) || []) { const dx = c - a, dz = d - b, t = clamp(((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz || 1), 0, 1); if (Math.hypot(x - a - dx * t, z - b - dz * t) < r) return true; } return false; };
  const roads = by('r').filter(r => !r.u).map(r => ({ ...r, q: pts(r.p) }));
  const painted=groundRoads(roads,spans);
  layer++;
  // Fußgängerzone und Bahnhofstraße: Pflaster von Haus zu Haus
  for (const r of painted) if (r.c === 5 || r.n === 'Bahnhofstraße') { const c = r.n === 'Bahnhofstraße' ? col.sett : col.slab; G.strip(r.q, r.w + 9, c); for (const e of [r.q[0], r.q.at(-1)]) G.disc(...e, r.w / 2 + 4.5, c); }
  const plaza = [[-49, 139], [-29, 169], [-45.5, 205], [-62, 222], [-102, 288], [-184, 255], [-164, 225], [-118, 222], [-95, 174], [-128, 133], [-118, 123], [-88, 156]]; G.poly(plaza, [], 0, col.sett);
  layer++;
  const dk = C('#7d645b'); dk.k = 2;
  for(const r of painted)if(r.c<=2 && !r.fast){
    const we=r.n==='Weberstraße'||r.n==='Am Wehrhahn';
    const width=we?3.6:r.c===0?2.45:2.1;
    const track=r.bike==='track';
    if(r.walk!=='no' && r.walk!=='separate'){
      for(const side of [-1,1]){
        if((r.walk==='left' && side===1)||(r.walk==='right' && side===-1))continue;
        G.strip(r.q,width,we?dk:col.walk,side*(r.w/2+width/2+(track?1.55:0)));
      }
    }
    if(track)for(const side of [-1,1])G.strip(r.q,1.63,dk,side*(r.w/2+.92));
  }
  layer++;
  for (const r of painted) if (r.c <= 2) { G.strip(r.q, r.w + .5, col.curb); for (const e of [r.q[0], r.q.at(-1)]) G.disc(...e, r.w / 2 + .25, col.curb); }
  const pflaster = ['#6b6a66', '#756a63', '#81665b'].map(h => { const c = C(h); c.k = 2; return c; }); // Töne aus dem Luftbild, siehe hotspots.json „kl“
  for (const c of [6, 5, 4, 3, 2, 1, 0]) for (const r of painted) if (r.c === c) {
    layer = 11-c;
    const k = r.cycle ? col.klink : c === 6 ? col.foot : r.k ? pflaster[hot?.kl?.[r.n] ?? 1] : c === 5 ? col.ped : c >= 3 ? col.side : col.asph; G.strip(r.q, r.w, k); for (const e of [r.q[0], r.q.at(-1)]) G.disc(...e, r.w / 2, k);
  }
  layer=12;
  if (hot) { autoBoden(G, C, hot); hotspotBoden(G, C, col, hot); treffBoden(G, C, col, hot); }
  vorplatz(G, C, col); // Bahnhofsvorplatz und Platz am Jute-Center

  for (const r of painted) if (r.n === 'Lange Straße' && r.c === 5) G.strip(r.q, .55, col.dark);
  // --- Straßengraph
  const id = new Map(), node = (a, b) => { const k = a + ',' + b; let i = id.get(k); if (i === undefined) { i = W.nodes.length; id.set(k, i); W.nodes.push({ x: a / 10, z: b / 10 }); W.adj.push([]); W.walk.push([]); } return i; };
  for (const r of roads) for (let i = 0; i + 3 < r.p.length; i += 2) {
    const a = node(r.p[i], r.p[i + 1]), b = node(r.p[i + 2], r.p[i + 3]); if (a === b) continue;
    const A = W.nodes[a], B = W.nodes[b], len = Math.hypot(A.x - B.x, A.z - B.z), s = { x1: A.x, z1: A.z, x2: B.x, z2: B.z, bridge:r.bridge, w: r.w, n: r.n, c: r.c, limit:r.limit, cobbles:r.k, fast:r.fast, lanes:r.lanes, one:r.o }; W.roads.addSeg(s, r.w / 2 + 3);
    if(!r.fast) { W.walk[a].push({ to: b, len, w: r.w, c: r.c }); W.walk[b].push({ to: a, len, w: r.w, c: r.c }); }
    if (r.c <= 4 && !r.x) { if (r.o !== -1) W.adj[a].push({ to: b, len, w: r.w, c: r.c, o: r.o, name:r.n, limit:r.limit, fast:r.fast }); if (r.o !== 1) W.adj[b].push({ to: a, len, w: r.w, c: r.c, o: r.o, name:r.n, limit:r.limit, fast:r.fast }); }
  }
  // größtes zusammenhängendes Netz markieren, damit niemand auf einer Insel startet
  const comp = new Int32Array(W.nodes.length).fill(-1), und = W.nodes.map(() => []); W.adj.forEach((l, a) => l.forEach(e => { if (e.c <= 3) { und[a].push(e.to); und[e.to].push(a); } }));
  let best = 0, bi = 0; for (let i = 0; i < comp.length; i++) if (comp[i] < 0 && und[i].length) { let n = 0; const q = [i]; comp[i] = i; while (q.length) { const u = q.pop(); n++; for (const v of und[u]) if (comp[v] < 0) { comp[v] = i; q.push(v); } } if (n > best) { best = n; bi = i; } }
  W.main = []; for (let i = 0; i < comp.length; i++) if (comp[i] === bi && W.adj[i].some(e => e.c <= 3) && W.nodes[i].x > x0 + 20 && W.nodes[i].x < x1 - 20 && W.nodes[i].z > z0 + 20 && W.nodes[i].z < z1 - 20) W.main.push(i);

  // Ziele brauchen Hin- und Rückweg. Angeschnittene Autobahnäste sind keine Ziele.
  const reverse=W.nodes.map(()=>[]);
  W.adj.forEach((edges,i)=>edges.forEach(e=>reverse[e.to].push({to:i})));
  function reachable(graph) {
    const stack=[W.main.reduce((best,i)=>Math.hypot(W.nodes[i].x,W.nodes[i].z)<Math.hypot(W.nodes[best].x,W.nodes[best].z)?i:best)], seen=new Uint8Array(graph.length);
    while(stack.length){
      const i=stack.pop();
      if(seen[i])continue;
      seen[i]=1;
      for(const e of graph[i]) if(!seen[e.to])stack.push(e.to);
    }
    return seen;
  }
  const outward=reachable(W.adj), inward=reachable(reverse);
  W.main=W.main.filter(i=>outward[i] && inward[i]);
  // Lokale Verkehrssuche bleibt unabhängig von der Stadtgröße.
  const index = new Map();
  for(const i of W.main){
    const n=W.nodes[i], k=Math.floor(n.x/300)+','+Math.floor(n.z/300);
    if(!index.has(k))index.set(k,[]);
    index.get(k).push(i);
  }
  W.nearNodes=(x,z,r)=>{
    const a=[];
    for(let i=Math.floor((x-r)/300);i<=Math.floor((x+r)/300);i++)
      for(let j=Math.floor((z-r)/300);j<=Math.floor((z+r)/300);j++){
        const ids=index.get(i+','+j);if(ids)a.push(...ids);
      }
    return a;
  };
  // Einsatzfahrzeuge dürfen auch durch Fußgängerzone und Einbahnstraßen
  W.cop = W.nodes.map((n, i) => i).filter(i => W.walk[i].some(e => e.c <= 5));
  layer=13;
  for(const r of painted)if(r.bike==='lane')for(const side of [-1,1])
    G.strip(r.q,.13,col.mark,side*(r.w/2-1.42));
  for (const r of painted) if(r.c<=1) {
    if(r.fast || r.lanes>=3){
      for(const sign of [-1,1]) G.strip(r.q,.14,col.mark,sign*(r.w/2-.28));
    }
    const lanes=r.lanes || 1;
    if(lanes<2 || (!r.o && lanes<=2))continue;
    for(let i=1;i<r.q.length;i++){
      const [x,z]=r.q[i-1],[X,Z]=r.q[i],l=Math.hypot(X-x,Z-z);
      for(let j=1;j<lanes;j++){
        if(!r.o && j*2===lanes)continue;
        for(let d=0;d<l-1;d+=8){
          const point=m=>[x+(X-x)*m/l,z+(Z-z)*m/l];
          G.strip([point(d),point(Math.min(l,d+3))],.15,col.mark,(j/lanes-.5)*r.w);
        }
      }
    }
  }
  // Mittelstriche, an Kreuzungen ausgesetzt
  for (const r of painted) if (r.c <= 1 && !r.o && !(r.lanes>2 && r.lanes%2)) for (let i = 0; i < r.q.length - 1; i++) {
    const [ax, az] = r.q[i], [bx, bz] = r.q[i + 1], l = Math.hypot(bx - ax, bz - az), da = und[id.get(r.p[i * 2] + ',' + r.p[i * 2 + 1])]?.length > 3 ? 8 : 1, db = und[id.get(r.p[i * 2 + 2] + ',' + r.p[i * 2 + 3])]?.length > 3 ? 8 : 1;
    for (let d = da; d + 3 < l - db; d += 7) { const f = d / l, h = (d + 3) / l; G.strip([[ax + (bx - ax) * f, az + (bz - az) * f], [ax + (bx - ax) * h, az + (bz - az) * h]], .16, col.mark); }
  }
  layer=14;
  for(const island of by('island')){
    const ring=pts(island.p);
    G.poly(ring,[],0,col.g);
    G.strip([...ring,ring[0]],.38,col.curb);
  }
  traffic(W,scene,roads,G,col.mark);
  if (hot) kreuzungsBoden(G, C, col, hot);
  W.wet = { value: 0 }; W.time = { value: 0 }; W.wetCol = { value: new THREE.Color() };
  const far=mobile ? null : scene.userData.cityShadows=fernschatten(W);
  const gm = new THREE.MeshLambertMaterial({ vertexColors: true, depthTest: true, depthWrite: false });
  gm.defaultAttributeValues={aG:[0],roadUV:[0,0,0]};
  W.snow = SNOW; W.spiegel = { value: 0 };
  gm.onBeforeCompile = s => { far?.shader(s); Object.assign(s.uniforms,W.roof.uniforms); s.uniforms.uSnow = SNOW; s.uniforms.uRf = W.spiegel; s.uniforms.uWet = W.wet; s.uniforms.uTi = W.time; s.uniforms.uWc = W.wetCol;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHeight;attribute vec3 roadUV;varying vec3 vRoad;attribute float aG;varying float vG;varying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeight=position.y;vW=position.xz;vG=aG;vRoad=roadUV;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n'+roofShader+'varying float vHeight;varying vec3 vRoad;uniform float uWet,uTi,uSnow,uRf;uniform vec3 uWc;varying float vG;varying vec2 vW;float cov(float d,float hw,float p){return clamp((hw-d)/p+.5,0.,1.)*min(1.,2.*hw/p);}float hs(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <color_fragment>', '#include <color_fragment>\n#ifdef USE_MAP\n{float gx=diffuseColor.g-max(diffuseColor.r,diffuseColor.b)*.985;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11)))*vec3(.83,.82,.80),smoothstep(.012,-.03,gx)*.72);}\n#endif\ndiffuseColor.rgb*=.82+.22*ns(vW*.09)+.13*ns(vW*1.7);\n'+GROUND).replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=1.-rf*uRf;');
  };
  W.levels=bridges(W,scene,roads,spans,gm);
  W.roof=weatherRoof(W.levels);
  const lay = (geo, mat, o) => { const m = new THREE.Mesh(geo, mat); m.renderOrder = o; m.receiveShadow = true; m.frustumCulled = true; scene.add(m); };
  W.luft = luft; W.tiles = tiles; const tileUpdate=landTiles(scene,tiles,gm,height);
  const grass=gm.clone();
  grass.defaultAttributeValues=gm.defaultAttributeValues;grass.vertexColors=false;
  grass.color.copy(col.base);
  grass.onBeforeCompile=gm.onBeforeCompile;
  const depthUpdate=terrainDepth(scene,height,mobile);
  const tile=640;
  for(let x=x0-M;x<x1+M;x+=tile) for(let z=z0-M;z<z1+M;z+=tile){
    const g=new THREE.PlaneGeometry(tile,tile,20,20).rotateX(-Math.PI/2).translate(x+tile/2,0,z+tile/2);
    const m=new THREE.Mesh(g,grass);
    m.renderOrder=-13;m.receiveShadow=true;scene.add(m);
    W.chunks.push({x:x+tile/2,z:z+tile/2,o:m,pad:470});
  }
  for (const [key,{buf,layer}] of surfaces) {
    const geo=buf.geo();
    if(!geo.attributes.aG)geo.setAttribute('aG',new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count),1));
    geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,gm);
    m.renderOrder=-10+layer*.35;
    m.receiveShadow=true;
    scene.add(m);
    const {center,radius}=geo.boundingSphere;
    W.chunks.push({x:center.x,z:center.z,o:m,pad:radius+25});
    surfaces.delete(key);
  }
  W.photos = []; for (const a of HEIM ? [0, 1] : []) for (const b of [0, 1]) { const w = (luft.x1 - luft.x0) / 2, h = (luft.z1 - luft.z0) / 2, g = new THREE.PlaneGeometry(w, h, mobile ? 48 : 100, mobile ? 48 : 100).rotateX(-Math.PI / 2).translate(luft.x0 + w * (a + .5), 0, luft.z0 + h * (b + .5)), m = gm.clone(); m.defaultAttributeValues=gm.defaultAttributeValues; m.onBeforeCompile = gm.onBeforeCompile; m.vertexColors = false; const t = new THREE.TextureLoader().load(`luft_${a}${b}.jpg`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; lay(g, m, -12); }

  // --- Häuser
  W.night = { value: 0 }; W.wallMat = wallMaterial(W.night,W.wet,mobile,far);
  W.plainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  // Damm und Böschung: Grasnarbe statt glatter Flächen, Beton und Holz leicht fleckig
  W.plainMat.onBeforeCompile = s => { s.uniforms.uSnow = SNOW; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;vUp=normal.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;varying float vUp;uniform float uSnow;' + NOISE).replace('#include <color_fragment>', `#include <color_fragment>
    {vec3 k=diffuseColor.rgb;float gq=smoothstep(1.15,1.5,min(k.g/(k.b+.001),k.r/(k.b+.001)*1.1))*step(k.r*.86,k.g),px=max(length(dFdx(vQ)),length(dFdy(vQ))),fd=1.-smoothstep(.015,.09,px);vec2 p=vQ.xz+vQ.y*vec2(.6,.8);
    float a=ns(p*.35),b=ns(p*1.9),c=ns(vec2(p.x*24.,p.y*24.+vQ.y*9.))*.6+ns(p.yx*vec2(41.,17.))*.6;vec3 gr=k*mix(.62,1.18,a*.6+b*.4)*mix(vec3(1.),vec3(1.16,1.02,.78),smoothstep(.45,.8,a));gr*=mix(1.,.5+.85*c,fd)*vec3(.72,.97,.80);
    diffuseColor.rgb=mix(k*(.93+.1*b+.05*fd*(ns(p*30.)-.5)),gr,gq);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.65,.74)*(.9+.12*b),uSnow*smoothstep(.45,.8,vUp)*smoothstep(.1,.4,b*.6+uSnow*.35));}`); };
  const brick = ['#a65640', '#94493a', '#b0644b', '#875044', '#b8745a', '#9a6a55'].map(C), plaster = ['#ece4d3', '#e6d6b8', '#dcdcd6', '#e9d9c9', '#cfd6d2', '#efe0ae', '#f1efe8', '#d8c49c', '#bdb9b0'].map(C), roofc = ['#8e3b2a', '#a04a34', '#5a3b35', '#45444a', '#7b3327', '#3c3d44'].map(C), flat = ['#77757a', '#8a8780', '#69686c'].map(C), ind = ['#b9b6ad', '#a7aeb3', '#c9c1b0', '#8f3f31'].map(C);
  const rp = a => a[rnd() * a.length | 0], ch = new Map();
  const chunk = (x, z) => { const k = Math.floor(x / CH) + ',' + Math.floor(z / CH); let c = ch.get(k); if (!c) ch.set(k, c = { list: [], x: (Math.floor(x / CH) + .5) * CH, z: (Math.floor(z / CH) + .5) * CH }); return c; };
  const detail=frontage(W,scene,mobile), curbUpdate=curbs(W,painted,scene,mobile);
  const bl = by('b').filter(b => !ersetzt(b) && !juteErsetzt(b)); W.count = bl.length; const RH = bl.filter(b => b.f === 'c9beac');
  for (const b of RH) { b.c = '9c5233'; const n = b.r.length; b.r = b.r.filter(R => !(R[0].filter((v, i) => i % 3 === 2).every(h => h > 143 && h < 149))); if (b.r.length < n) { // Westpavillon: Walmdach nach Luftfoto statt Flachdach
    const A = [-1547, 2387, 109], D = [-1466, 2443, 109], E = [-1386, 2329, 109], F = [-1465, 2272, 109], M = [-1481, 2372, 190], N = [-1390, 2258, 195]; for (const P of [[A, D, M], [D, E, N, M], [A, M, N, F]]) b.r.push([P.flatMap(p => [p[0] - b.o[0], p[1] - b.o[1], p[2]])]); } }
  const Q = by('q').map(r => ({ p: pts(r.p), w: r.w }));
  // Wo schneidet eine Durchfahrt die Kante a-d? Liefert Lücken als Anteile
  const gaps = (a, d, l) => { const g = []; for (const q of Q) for (let i = 0; i < q.p.length - 1; i++) { const c = q.p[i], e = q.p[i + 1]; if (Math.max(a[0], d[0]) + 3 < Math.min(c[0], e[0]) || Math.min(a[0], d[0]) - 3 > Math.max(c[0], e[0]) || Math.max(a[1], d[1]) + 3 < Math.min(c[1], e[1]) || Math.min(a[1], d[1]) - 3 > Math.max(c[1], e[1])) continue; const rx = d[0] - a[0], rz = d[1] - a[1], sx = e[0] - c[0], sz = e[1] - c[1], k = rx * sz - rz * sx; if (Math.abs(k) < 1e-6) continue; const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / k, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / k; const h = (q.w / 2 + .5) / l; if (t > -h && t < 1 + h && u > -.12 && u < 1.12) g.push([Math.max(0, t - h), Math.min(1, t + h)]); } return g.sort((x, y) => x[0] - y[0]); };
  const anth = C('#2f3236'), post = C('#8b9094'), zinc = C('#7d8286'), soff = C('#d9d5cb'), awn = ['#8c2f2b', '#2f5a46', '#c9b48a', '#2f4a6b', '#7a7a78', '#b9772e'].map(C), SHOPS = new Set(['Lange Straße', 'Bahnhofstraße', 'Kirchstraße', 'Parkstraße', 'Gartenstraße', 'Rathausplatz', 'Mühlendamm', 'Schulstraße']); W.shops = [];
  const cube = (B, x, z, y0, y1, r, c) => { const p = [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]; for (let i = 0; i < 4; i++) { const a = p[i], d = p[(i + 1) % 4]; B.tri([a[0], y0, a[1]], [a[0], y1, a[1]], [d[0], y1, d[1]], c); B.tri([a[0], y0, a[1]], [d[0], y1, d[1]], [d[0], y0, d[1]], c); } };
  for (const b of bl) chunk((b.o[0] + b.r[0][0][0]) / 10, (b.o[1] + b.r[0][0][1]) / 10).list.push(b);
  const build = c => {
  const again = c.done, addSeg = W.walls.addSeg; if (again) W.walls.addSeg = () => {}; const nShop = W.shops.length;
  const k = { w: new Buf(true) }, bases=[];
  for (const b of c.list) {
    // Ein durchgehender Sockel je Haus. Der Türpunkt liegt möglichst auf Straßenniveau.
    const start=k.w.p.length/3;
    const rnd = seeded(b.o[0] * 92821 + b.o[1] * 31), rp = a => a[rnd() * a.length | 0];
    const P = b.r.map(R => R.map(r => { const o = []; for (let i = 0; i < r.length; i += 3) o.push([(b.o[0] + r[i]) / 10, (b.o[1] + r[i + 1]) / 10, r[i + 2] / 10]); return o; })), rc = dach(b.c), E = new Map(), ek = (p, q) => p.join() + '|' + q.join();
    for (const R of P) for (const r of R) for (let i = 0; i < r.length; i++) { const q = r[(i + 1) % r.length]; E.set(ek(r[i], q), (E.get(ek(r[i], q)) || 0) + 1); }
    const wc = b.f === 'c9beac' ? C('#b5a88f') : b.f ? C('#' + b.f) : b.k === 5 ? C(['#a4583f', '#9c523c', '#aa5e45'][rnd() * 3 | 0]) : b.k === 1 || b.k === 4 ? rp(brick) : b.k === 2 ? rp(ind) : b.k === 3 ? rp(rnd() < .6 ? plaster : brick) : rp(rnd() < .48 ? brick : plaster), kd = b.m || (brickish(wc) ? 1 : 2), st = b.w !== undefined ? b.w : b.k === 1 || b.k === 5 ? 4 : b.k === 4 ? 1 : b.f === '4a4b4f' ? 3 : b.f === 'e9e7e0' || b.f === '8f8e8b' ? 2 : b.k === 2 ? [0, 0, 1, 2][rnd() * 4 | 0] : [0, 0, 1, 2, 2][rnd() * 5 | 0];
    const tall = b.f === 'c9beac' && Math.max(...P.flat(2).map(p => p[2])) > 35;
    let door = null, gate = null, dd = b.k === 3 ? 25 : 14; if (b.k !== 1 && !b.s) for (const R of P) { const r = R[0], s = sarea(r) > 0 ? 1 : -1; for (let i = 0; i < r.length; i++) { const a = r[i], d = r[(i + 1) % r.length], l = Math.hypot(d[0] - a[0], d[1] - a[1]); if (l < (b.k === 3 ? 2.4 : 3.4) || E.has(ek(d, a))) continue; const nx = (d[1] - a[1]) / l * s, nz = -(d[0] - a[0]) / l * s, f = W.road((a[0] + d[0]) / 2 + nx, (a[1] + d[1]) / 2 + nz); if (f && f.d < dd) { const g = W.road((a[0] + d[0]) / 2 + nx * 3, (a[1] + d[1]) / 2 + nz * 3); if (g && g.d < f.d - .8) { dd = f.d; b.k === 3 ? gate = a : door = a; } } } }
    const footprint=P[0][0];
    const center=footprint.reduce((s,p)=>s+height(p[0],p[1]),0)/footprint.length;
    const base=door ? center+clamp(height(door[0],door[1])-center,-.3,.3) : center;
    for (const R of P) {
      const V = R.map(r => r.map(p => new THREE.Vector2(p[0], p[1]))); let f; try { f = THREE.ShapeUtils.triangulateShape(V[0], V.slice(1)); } catch { continue; } const all = R.flat();
      { const y = all.map(p => p[2]); k.w.K = [Math.max(...y) - Math.min(...y) > .35 ? 3 : 4, -1, 0, -1]; if (b.s) k.w.K[0] = 0; }
      for (const t of f) { const [A, B, D] = t.map(i => all[i]).map(p => [p[0], p[2], p[1]]); k.w.up(A, B, D, rc); if (b.s) { const l = [A, B, D].map(p => [p[0], p[1] - .3, p[2]]); ((l[1][2] - l[0][2]) * (l[2][0] - l[0][0]) - (l[1][0] - l[0][0]) * (l[2][2] - l[0][2])) > 0 ? k.w.tri(l[0], l[2], l[1], rc) : k.w.tri(l[0], l[1], l[2], rc); } }
      R.forEach((r, ri) => { const s = sarea(r) > 0 === !ri ? 1 : -1; let acc = 6;
        for (let i = 0; i < r.length; i++) {
          const a = r[i], d = r[(i + 1) % r.length]; if (E.has(ek(d, a)) || E.get(ek(a, d)) > 1 || juteOhne(b, a, d)) continue; const dx = d[0] - a[0], dz = d[1] - a[1], l = Math.hypot(dx, dz); if (l < .05) continue; const nx = dz / l * s, nz = -dx / l * s;
          let lift=0;
          const quad=(B,t0,t1,y0,ya,yb,u0=0,v0=0,u1=0,v1=0)=>{
            const X=t=>a[0]+dx*t+nx*lift, Z=t=>a[1]+dz*t+nz*lift;
            // Sockel bis unter den tiefsten Punkt führen, ohne die Fenster
            // an der Talseite in die Länge zu ziehen.
            let low=y0;
            if(y0===0 && !b.s){
              low=Math.min(0,height(X(t0),Z(t0))-base,height(X(t1),Z(t1))-base,
                height(X((t0+t1)/2),Z((t0+t1)/2))-base)-.14;
            }
            const v=low<0 && ya>.1 ? v0+low*(v1-v0)/ya : v0;
            const n=B.v(X(t0),low,Z(t0),nx,0,nz,wcc,u0,v);
            B.v(X(t0),ya,Z(t0),nx,0,nz,wcc,u0,v1);
            B.v(X(t1),yb,Z(t1),nx,0,nz,wcc,u1,v1);
            B.v(X(t1),low,Z(t1),nx,0,nz,wcc,u1,v);
            if(s>0)B.i.push(n,n+1,n+2,n,n+2,n+3);
            else B.i.push(n,n+2,n+1,n,n+3,n+2);
          };
          let wcc = wc; if (b.s) { wcc = rc; quad(k.w, 0, 1, a[2] - .3, a[2], d[2]); for (; acc < l; acc += 11) { const x = a[0] + dx * acc / l - nx * .8, z = a[1] + dz * acc / l - nz * .8; cube(k.w, x, z, 0, Math.min(a[2], d[2]) - .2, .11, post); } acc -= l; continue; }
          const lo = Math.min(a[2], d[2]); let shop = 0; if (b.k === 2 && l > 2.6 && lo > 3 && Math.abs(a[0]) < 330 && Math.abs(a[1]) < 260) { const mx = (a[0] + d[0]) / 2, mz = (a[1] + d[1]) / 2, f = W.road(mx + nx, mz + nz); if (f && f.d < 11 && SHOPS.has(f.s.n)) { const g = W.road(mx + nx * 3, mz + nz * 3); shop = g && g.d < f.d - .8 ? 1 : 0; } }
          const LD = b.k === 3 ? null : plan.get(kante(a, d)); k.w.K = [kd, -1, 0, -1]; if (shop && !LD) { const w = Math.min(l - .8, 6), A = (t, o, y) => [a[0] + dx * t + nx * o, y, a[1] + dz * t + nz * o]; if (w > 2) W.shops.push({ a, dx, dz, nx, nz, l, w, s });
            if (l > 4 && rnd() < .42) { k.w.K = [0, -1, 0, -1]; const c = rp(awn), t0 = .6 / l, t1 = 1 - .6 / l, q = [A(t0, .05, 3.0), A(t1, .05, 3.0), A(t1, 1.5, 2.55), A(t0, 1.5, 2.55), A(t1, 1.5, 2.3), A(t0, 1.5, 2.3)], F2 = (x, y, z) => { k.w.tri(x, y, z, c); k.w.tri(x, z, y, c); }; F2(q[0], q[1], q[2]); F2(q[0], q[2], q[3]); F2(q[3], q[2], q[4]); F2(q[3], q[4], q[5]); k.w.K = [kd, -1, 0, -1]; } }
          if (b.k !== 3 && lo > 2.4 && Math.abs(a[2] - d[2]) < .05 && l > 1.2 && Math.max(...R.flat().map(p => p[2])) - lo > .6) { k.w.K = [0, -1, 0, -1]; const y = a[2] + .03, o = .34, X = (p, u, h) => [p[0] + nx * u, h, p[1] + nz * u], T = (A, B, D, c) => s > 0 ? k.w.tri(A, B, D, c) : k.w.tri(A, D, B, c); T(X(a, o, y - .2), X(a, o, y), X(d, o, y), zinc); T(X(a, o, y - .2), X(d, o, y), X(d, o, y - .2), zinc); T(X(a, o, y), X(a, 0, y), X(d, 0, y), zinc); T(X(a, o, y), X(d, 0, y), X(d, o, y), zinc); T(X(a, 0, y - .2), X(a, o, y - .2), X(d, o, y - .2), soff); T(X(a, 0, y - .2), X(d, o, y - .2), X(d, 0, y - .2), soff); k.w.K = [kd, -1, 0, -1]; }
          if (LD) for (const q of LD) { // Schaufensterfront als flacher Vorbau an der echten Ladenposition
            const p0 = q.s[0] / l, p1 = (q.s[0] + q.s[1]) / l, h = Math.min(3, lo - .1), A = (t, o, y) => [a[0] + dx * t + nx * o, y, a[1] + dz * t + nz * o], F2 = (x, y, z) => { k.w.tri(x, y, z, anth); k.w.tri(x, z, y, anth); };
            k.w.K = [kd, st < 0 && W.karte ? 2 : st, 1 + auslage(q.k), -1]; lift = .18; quad(k.w, p0, p1, 0, h, h, 0, 0, Math.max(1, Math.round(q.s[1] / 3)), 1); lift = 0; k.w.K = [0, -1, 0, -1];
            for (const t of [p0, p1]) { F2(A(t, 0, 0), A(t, .18, 0), A(t, .18, h)); F2(A(t, 0, 0), A(t, .18, h), A(t, 0, h)); } F2(A(p0, 0, h), A(p1, 0, h), A(p1, .26, h)); F2(A(p0, 0, h), A(p1, .26, h), A(p0, .26, h)); k.w.K = [kd, -1, 0, -1]; }
          if(!again && !ri) detail.record(a,d,nx,nz,l,lo,st,a===door,b.k,shop||!!LD,base,gaps(a,d,l));
          const at = t => a[2] + (d[2] - a[2]) * t, G2 = gaps(a, d, l); let t0 = 0; const span = (p, q, y0) => { if (q - p < .002) return; const w = (q - p) * l, win = b.k !== 3 && b.f !== 'c9beac' && w > 1.7 && lo - y0 > 2.3, nu = Math.max(1, Math.round(w / 3)), nv = Math.max(1, Math.round((lo - y0) / 3)); if (win && b.k === 1) { // Kirchen: hohe Bogenfenster, am Turm Schallöffnungen
              const hoch = lo > 17, baender = hoch ? [[lo * .42, lo * .42 + 3], [lo - 6.4, lo - 2.2]] : [[Math.min(2.2, lo * .28), Math.min(lo - .8, 2.2 + lo * .62)]], n = Math.max(1, Math.round(w / (hoch ? 3.6 : 4.4))); let y = y0; for (const [ya, yb] of baender) { quad(k.w, p, q, y, ya, ya); const m = (p + q) / 2, br = hoch ? Math.min(w * .8, n * 2.4) : w - .8, f = br / 2 / l; quad(k.w, p, m - f, ya, yb, yb); quad(k.w, m + f, q, ya, yb, yb); k.w.K = [kd, 4, 0, -1]; quad(k.w, m - f, m + f, ya, yb, yb, 0, 1, n, 2); k.w.K = [kd, -1, 0, -1]; y = yb; } quad(k.w, p, q, y, at(p), at(q));
            } else if (win && tall) { quad(k.w, p, q, y0, at(p), at(q)); const m = (p + q) / 2, f = 1.5 / l; if (w > 5) { const n = Math.max(1, Math.floor(w / 3)), o = n * 1.5 / l; k.w.K = [kd, 1, 0, -1]; lift = .03; quad(k.w, m - o, m + o, .4, 6.4, 6.4, 0, 1, n, 3); for (let y = 12; y < lo - 6; y += 7) quad(k.w, m - f, m + f, y, y + 3, y + 3, 0, 1, 1, 2); lift = 0; k.w.K = [kd, -1, 0, -1]; } } else if (win) { const nd = shop && !y0 ? 1 : 0; k.w.K = [kd, st, nd, !y0 && !shop && a === door && !p ? nu >> 1 : -1]; quad(k.w, p, q, y0, lo, lo, 0, y0 ? 1 : 0, nu, nv + (y0 ? 1 : 0)); k.w.K = [kd, -1, 0, -1]; if (Math.abs(a[2] - d[2]) > .02) quad(k.w, p, q, lo, at(p), at(q)); } else { k.w.K = [kd, b.k === 3 && !y0 && w > 2.4 && w < 7.5 && a === gate ? 11 : -1, 0, -1]; quad(k.w, p, q, y0, b.k === 3 ? lo : at(p), b.k === 3 ? lo : at(q), 0, 0, Math.max(1, Math.round(w / 3)), 1); k.w.K = [kd, -1, 0, -1]; if (b.k === 3 && Math.abs(a[2] - d[2]) > .02) quad(k.w, p, q, lo, at(p), at(q)); } if (!y0) W.walls.addSeg({ x1: a[0] + dx * p, z1: a[1] + dz * p, x2: a[0] + dx * q, z2: a[1] + dz * q, h: Math.max(lo, 1.5) }, 1.5); };
          for (const [p, q] of G2) { if (p > t0) span(t0, p, 0); if (lo > 3.9 && q > t0) span(Math.max(p, t0), q, 3.4); t0 = Math.max(t0, q); } span(t0, 1, 0);
        } });
    }
    bases.push({start,end:k.w.p.length/3,base});
  }
  c.done = 1; if (again) { W.walls.addSeg = addSeg; W.shops.length = nShop; }
  if (k.w.i.length) { const s = new THREE.Mesh(liftGeometry(k.w.geo(),height,bases), W.wallMat); s.userData.grounded=true; s.castShadow = s.receiveShadow = true; scene.add(s); W.chunks.push(c.e = { x: c.x, z: c.z, o: s }); }
  };
  if (HEIM) rathaus(W, scene, { Buf, C, height, recs: RH });
  { const mh = bl.find(b => b.k === 4 && b.r.length === 1 && b.r[0][0][2] === 71 && Math.hypot((b.o[0] + b.r[0][0][0]) / 10 + 123.2, (b.o[1] + b.r[0][0][1]) / 10 - 179.3) < 2); if (mh) markthalle(W, scene, { Buf, C, height, rec: mh }); }
  // Mitte (mit den Ladenschildern) sofort und dauerhaft, der Rest wird nachgeladen
  for (const c of ch.values()) if (Math.abs(c.x) < 520 && Math.abs(c.z) < 470) { build(c); c.keep = 1; }
  const todo = [...ch.values()].filter(c => !c.keep);
  W.stream = (x, z, far) => {
    let n = 2; const due = [];
    for (const c of todo) { const d = Math.hypot(c.x - x, c.z - z); if (!c.e && d < far + 260) due.push([d, c]); else if (c.e && d > far + 700) { scene.remove(c.e.o); c.e.o.geometry.dispose(); W.chunks.splice(W.chunks.indexOf(c.e), 1); c.e = null; } }
    due.sort((a, b) => a[0] - b[0]); for (const [d, c] of due) if (d < 330 || n > 0) { build(c); n--; }
    tileUpdate(x,z,far);
    depthUpdate(x,z);
    detail.update(x,z);
    curbUpdate(x,z);
  };
  // --- Bahn: Damm aus dem Geländemodell, Gleise, Brücken, Bahnsteige
  const S2 = 2.5, hm = new Map(); for (const e of by('e')) e.h.forEach((h, i) => hm.set((e.x + i) * 1e4 + e.z, h / 10));
  const db = new Buf(), dg = ['#6d7443', '#7c7a4c', '#5f6b3a'].map(C), top = C('#8a8177'); for (const [k, h] of hm) { const z = ((k % 1e4) + 1e4) % 1e4 > 5e3 ? ((k % 1e4) + 1e4) % 1e4 - 1e4 : ((k % 1e4) + 1e4) % 1e4, x = Math.round((k - z) / 1e4), g = (i, j) => { const w = hm.get((x + i) * 1e4 + z + j); return w === undefined ? w : dammHoehe((x + i) * S2, (z + j) * S2, w); }, q = [g(0, 0), g(1, 0), g(1, 1), g(0, 1)]; if (q.some(v => v === undefined) || !q.some(v => v > 0)) continue; const X = x * S2, Z = z * S2; if (imBahnhof(X + S2 / 2, Z + S2 / 2)) continue; const c = Math.min(...q) > 3.6 && Math.max(...q) - Math.min(...q) < 1 ? top : dg[0].clone().lerp(dg[1], .5 + .5 * Math.sin(X * .11 + Z * .07) * Math.sin(X * .037 - Z * .09)); db.up([X, q[0], Z], [X + S2, q[1], Z], [X + S2, q[2], Z + S2], c); db.up([X, q[0], Z], [X + S2, q[2], Z + S2], [X, q[3], Z + S2], c); }
  const con = C('#a7a49c'), steel = C('#5d6a70'), sleeper = C('#6b5f55'); W.rail = null;
  const band = (p, y, w, off, c) => { for (let i = 0; i < p.length - 1; i++) { const a = p[i], d = p[i + 1], l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1, nx = -(d[1] - a[1]) / l, nz = (d[0] - a[0]) / l, P = (q, o, h) => [q[0] + nx * o, h, q[1] + nz * o]; db.up(P(a, off - w / 2, y[i]), P(d, off - w / 2, y[i + 1]), P(d, off + w / 2, y[i + 1]), c); db.up(P(a, off - w / 2, y[i]), P(d, off + w / 2, y[i + 1]), P(a, off + w / 2, y[i]), c); } };
  const slab = (r, y, t, c, cs) => { if (sarea(r) < 0) r.reverse(); db.poly(r, [], y, c); const V = r.map(p => new THREE.Vector2(p[0], p[1])); for (const f of THREE.ShapeUtils.triangulateShape(V, [])) { const [A, B, D] = f.map(i => [r[i][0], y - t, r[i][1]]); ((B[2] - A[2]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[2] - A[2])) > 0 ? db.tri(A, D, B, cs) : db.tri(A, B, D, cs); } for (let i = 0; i < r.length; i++) { const a = r[i], d = r[(i + 1) % r.length]; db.tri([a[0], y - t, a[1]], [a[0], y, a[1]], [d[0], y, d[1]], cs); db.tri([a[0], y - t, a[1]], [d[0], y, d[1]], [d[0], y - t, d[1]], cs); } };
  for (const t of by('t')) { const p = pts(t.p), y = t.y.map(v => v / 10); band(p, y.map(v => v + .22), 3.1, 0, sleeper); for (const o of [-.72, .72]) band(p, y.map(v => v + .34), .13, o, col.rail);
    for (let i = 0; i < p.length - 1; i++) if (t.d[i] === '1' && y[i] > 2) { const a = p[i], d = p[i + 1], l = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1, nx = -(d[1] - a[1]) / l * 2.35, nz = (d[0] - a[0]) / l * 2.35; slab([[a[0] - nx, a[1] - nz], [d[0] - nx, d[1] - nz], [d[0] + nx, d[1] + nz], [a[0] + nx, a[1] + nz]], (y[i] + y[i + 1]) / 2 + .18, .95, sleeper, steel); }
    const len = p.reduce((s, q, i) => i ? s + Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0, 0); if (y.some((v, i) => v > 4 && Math.hypot(p[i][0] + 20, p[i][1] + 312) < 40) && (!W.rail || len > W.rail.len)) W.rail = { p, y, len }; (W.gleise ||= []).push({ p, y, len }); if (t.s) band(p, y.map(v => v + .12), 5.4, 0, top); }
  const steige = []; for (const p of by('p')) if (p.y > 30) steige.push(pts(p.p)); else slab(pts(p.p), p.y / 10 + .15, .8, C('#b9b5ab'), con);
  W.bahnhof = !HEIM ? KARTE.id === 'uni' ? campus(W, scene, { Buf, C, height, mobile }) : KARTE.id === 'huchting' ? huchting(W, scene, { Buf, C, height, mobile }) : ebene() : bahnhof(W, scene, { Buf, C, height, mobile, steige }); W.bahn = gleisbau(W, scene, { Buf, C, height, mobile, U: by('u') }); W.jute = !HEIM ? { step() { } } : jutecenter(W, scene, { Buf, C, height, mobile, bl });
  if (hot) { W.parkautos = parkautos(W, scene, hot, height, mobile); W.maerkte = maerkte(W, scene, { Buf, C, height, mobile, H: hot }); W.autohaus = autohaeuser(W, scene, { Buf, C, height, mobile, H: hot }); W.wegweiser = wegweiser(W, scene, { Buf, C, height, mobile, H: hot }); W.wache = wache(W, scene, { Buf, C, height, mobile, H: hot }); W.hotspots = hotspots(W, scene, { Buf, C, height, mobile, H: hot }); W.neubau = neubau(W, scene, { Buf, C, height, mobile, H: hot }); W.treff = treffpunkte(W, scene, { Buf, C, height, mobile, H: hot }); }
  for (const k of by('k')) { const r = pts(k.p); r.forEach((a, i) => { const d = r[(i + 1) % r.length]; if (!imBahnhof((a[0] + d[0]) / 2, (a[1] + d[1]) / 2, 1)) W.walls.addSeg({ x1: a[0], z1: a[1], x2: d[0], z2: d[1], h: 2.4 }, 1.5); }); }
  // Zäune und Mauern vor einzelnen Häusern
  for (const f of by('f')) { const p = pts(f.p), h = f.h / 10, c = C('#' + f.c); for (let i = 0; i < p.length - 1; i++) { const a = p[i], d = p[i + 1], l = Math.hypot(d[0] - a[0], d[1] - a[1]), n = f.k ? Math.ceil(l / .3) : Math.ceil(l / .19); for (let j = 0; j <= n; j++) cube(db, a[0] + (d[0] - a[0]) * j / n, a[1] + (d[1] - a[1]) * j / n, 0, h, f.k ? .16 : .05, c); if (!f.k) for (const y of [.3, .75]) for (const s of [1, -1]) { const q = [[a[0], y, a[1]], [a[0], y + .09, a[1]], [d[0], y + .09, d[1]], [d[0], y, d[1]]]; s > 0 ? (db.tri(q[0], q[1], q[2], c), db.tri(q[0], q[2], q[3], c)) : (db.tri(q[0], q[2], q[1], c), db.tri(q[0], q[3], q[2], c)); } W.walls.addSeg({ x1: a[0], z1: a[1], x2: d[0], z2: d[1], h }, 1.5); } }
  // Fernmeldeturm an der Mühlenstraße: Standort vermessen, Höhe aus Fotos geschätzt
  { const X = -449, Z = -187, cy = (r0, r1, y0, y1, c) => { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, b = (i + 1) / 14 * 6.2832, P = (t, r, y) => [X + Math.cos(t) * r, y, Z + Math.sin(t) * r]; db.tri(P(a, r0, y0), P(a, r1, y1), P(b, r1, y1), c); db.tri(P(a, r0, y0), P(b, r1, y1), P(b, r0, y0), c); } }, g = C('#b4b4ae'), d = C('#8d9190');
    cy(2.3, 1.7, 0, 72, g); for (const y of [61, 69]) { cy(1.8, 5, y, y + 1.4, d); cy(5, 5, y + 1.4, y + 2.6, g); cy(5, .1, y + 2.6, y + 2.7, d); } cy(.5, .35, 72, 79, d); cy(.2, .1, 79, 86, C('#c8372d')); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832, b = (i + 1) / 10 * 6.2832; W.walls.addSeg({ x1: X + Math.cos(a) * 2.4, z1: Z + Math.sin(a) * 2.4, x2: X + Math.cos(b) * 2.4, z2: Z + Math.sin(b) * 2.4, h: 70 }, 1.5); } }
  // Bemalte Bahnbrücke über der Mühlenstraße, Nordseite, mit Geländer
  { const a = [-361, -255.6], d = [-407, -249.1], l = Math.hypot(d[0] - a[0], d[1] - a[1]), ux = (d[0] - a[0]) / l, uz = (d[1] - a[1]) / l, nx = uz, nz = -ux, sg = nz < 0 ? 1 : -1, P = (t, y, o = 2.6) => [a[0] + ux * t + nx * sg * o, y, a[1] + uz * t + nz * sg * o], both = (p, q, r, c) => { db.tri(p, q, r, c); db.tri(p, r, q, c); }, bar = ['#8fa3ad', '#2c4a7c', '#d9c37a', '#5f86ab', '#8fa3ad', '#d8a93a', '#2c4a7c'].map(C); let t = 0, i = 0; while (t < l) { const w = Math.min([5, 2.6, 4, 3][i % 4], l - t), k = .9; both(P(t, 4.15), P(t + w, 4.15), P(t + w + k, 5.15), bar[i % 7]); both(P(t, 4.15), P(t + w + k, 5.15), P(t + k, 5.15), bar[i % 7]); t += w; i++; } both(P(0, 5.15, 2.75), P(l, 5.15, 2.75), P(l, 5.6, 2.75), con); both(P(0, 5.15, 2.75), P(l, 5.6, 2.75), P(0, 5.6, 2.75), con); for (const y of [6.1, 6.6]) { both(P(0, y), P(l, y), P(l, y + .07), steel); both(P(0, y), P(l, y + .07), P(0, y + .07), steel); } for (let q = 0; q <= l; q += 3) { const p = P(q, 0); cube(db, p[0], p[2], 5.5, 6.65, .04, steel); } }
  for(const cell of teileNetz(db,Buf)){
    const m=new THREE.Mesh(cell.geo(),W.plainMat);
    m.castShadow=m.receiveShadow=true;
    scene.add(m);
    m.geometry.computeBoundingSphere();
    const {center,radius}=m.geometry.boundingSphere;
    W.chunks.push({x:center.x,z:center.z,o:m,pad:radius+12});
  }
  W.sign = (text, w, h, bg, fg) => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, c.height); g.fillStyle = fg; let s = c.height * .66; g.font = `700 ${s}px "Barlow Condensed","Arial Narrow",sans-serif`; const mw = g.measureText(text).width; if (mw > 470) g.font = `700 ${s * 470 / mw}px "Barlow Condensed","Arial Narrow",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, c.height * .54); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const board = (text, w, h, x, y, z, r) => { const m = new THREE.MeshLambertMaterial({ map: W.sign(text, w, h, '#1c4fa0', '#fff'), emissive: 0x1c3f80, emissiveIntensity: .5 }), o = new THREE.Mesh(new THREE.BoxGeometry(w, h, .15), m); o.position.set(x, y, z); o.rotation.y = r; scene.add(o); };
  for (const x of [60]) { board('Delmenhorst', 4, .7, x, 8.2, -311 - (x + 20) * .148, .148); }
  
  extras(W, scene, painted, plaza, laeden, mobile);
  // --- Bäume und Laternen, in Kacheln instanziert
  const inst = (list, geo, mat, place, shadow, T0 = 375, far = 1e9, near = 0) => {
    const T = new Map(); for (const q of list) { const k = Math.floor(q.x / T0) + ',' + Math.floor(q.z / T0); (T.get(k) || T.set(k, []).get(k)).push(q); }
    const d = new THREE.Object3D(), out = [];
    for (const l of T.values()) { const im = new THREE.InstancedMesh(geo, mat, l.length); let sx = 0, sz = 0; l.forEach((q, i) => { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); place(d, q, im, i); d.position.y+=height(q.x,q.z); d.updateMatrix(); im.setMatrixAt(i, d.matrix); sx += q.x; sz += q.z; }); im.castShadow = !!shadow; im.computeBoundingSphere(); scene.add(im); W.chunks.push({ x: sx / l.length, z: sz / l.length, o: im, far, near }); out.push(im); }
    return out;
  };
  const cyl = (B, r0, r1, y0, y1, n, c, X = 0, Z = 0) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = (t, r, y) => [X + Math.cos(t) * r, y, Z + Math.sin(t) * r]; B.tri(p(a, r0, y0), p(a, r1, y1), p(b, r1, y1), c); B.tri(p(a, r0, y0), p(b, r1, y1), p(b, r0, y0), c); } };
  const tri3 = (r) => { const a = []; for (let i = 0; i < r.length; i += 3) a.push({ x: r[i] / 10, z: r[i + 1] / 10, h: r[i + 2] / 10, r: rnd() * 6 }); return a; };
  const tl = by('n').flatMap(r=>tri3(r.p)).filter(t => !ohneBaum(t.x, t.z) && !imNeubau(t.x, t.z) && !imBahnhof(t.x, t.z, 1)); W.umgesetzt = 0; const frei = (x, z) => W.roads.at(x, z).every(s => { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, k = clamp(((x - s.x1) * dx + (z - s.z1) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - s.x1 - dx * k, z - s.z1 - dz * k) > s.w / 2 + .8; }); for (const t of tl) { t.s = t.h / 6.7;
    // Bachbreiten sind geschätzt: Stämme im Wasser rücken ans nächste Ufer
    if (W.nass(t.x, t.z)) { const x0 = t.x, z0 = t.z; ufer: for (let d = 1; d < 9; d += .75) for (let i = 0; i < 12; i++) { const x = x0 + Math.cos(i * .5236) * d, z = z0 + Math.sin(i * .5236) * d; if (!W.nass(x, z) && !W.nass(x + Math.cos(i * .5236) * .7, z + Math.sin(i * .5236) * .7) && frei(x, z)) { t.x = x; t.z = z; t.u = 1; W.umgesetzt++; break ufer; } } } }
  const low=[], plants=height.plants;
  for(let i=0;i<plants.length;i+=3){
    const x=plants[i]/4-3880,z=plants[i+1]/4-7000,h=plants[i+2]/10;
    if(!frei(x,z)||W.nass(x,z)||h<4.7&&W.belag(x,z)||imNeubau(x,z))continue;
    const r=seeded((plants[i]*73856093)^(plants[i+1]*19349663))()*6;
    if(h<4.7)low.push({x,z,h,r});
    else tl.push({x,z,h,r,s:h/6.7});
  }
  W.vegetation={low:low.length,trees:tl.length};
  for (const t of tl) W.trees.add(t.x, t.z, t);
  W.laub = LAUB; const wald = makeBaeume(tl, inst, mobile, SNOW, NOISE), leaf = wald.gruen, crownG = strauch(mobile);
  const lamps = []; for (const r of painted) if (r.c <= 2 && !r.fast && r.n !== 'Bahnhofstraße') { let acc = 18, side = 1; for (let i = 0; i < r.q.length - 1; i++) { const [ax, az] = r.q[i], [bx, bz] = r.q[i + 1], l = Math.hypot(bx - ax, bz - az); while (acc < l) { const f = acc / l, dx = (bx - ax) / l, dz = (bz - az) / l, o = (r.w / 2 + 1.5) * side; const q = { x: ax + (bx - ax) * f - dz * o, z: az + (bz - az) * f + dx * o, a: Math.atan2(dz * side, -dx * side) }; if (q.x > x0 && q.x < x1 && q.z > z0 && q.z < z1 && !W.nearRoad(q.x, q.z)) lamps.push(q); side = -side; acc += 36; } acc -= l; } }
  // Sträucher und Hecken aus dem Oberflächenmodell
  inst(tri3(by('h')[0].p).concat(low), crownG, laubMat({ vertexColors: true, map: wald.map, alphaTest: .4, side: THREE.DoubleSide, forceSinglePass: true }, SNOW, NOISE), (d, q, im, i) => { d.position.set(q.x, q.h * .42, q.z); d.rotation.y = q.r; const radius=Math.min(2.5,1.12+.32*q.h); d.scale.set(radius, Math.max(.7, q.h * .76), radius); im.setColorAt(i, leaf[q.r * 10 % 4 | 0]); }, false, 100, mobile ? 195 : 290);
  const lb = new Buf(), grey = C('#4d5553'); cyl(lb, .09, .06, 0, 6, 5, grey); { const g = new THREE.BoxGeometry(.08, .08, 1.5).translate(0, 6.02, .65).toNonIndexed(), a = g.attributes.position, q = i => [a.getX(i), a.getY(i), a.getZ(i)]; for (let i = 0; i < a.count; i += 3) lb.tri(q(i), q(i + 1), q(i + 2), grey); }
  const at = (d, q) => { d.position.set(q.x, 0, q.z); d.rotation.y = q.a; };
  inst(lamps, lb.geo(), W.plainMat, at);
  W.lampMat = new THREE.MeshBasicMaterial({ color: 0x777777 }); inst(lamps, new THREE.BoxGeometry(.26, .12, .6).translate(0, 5.98, 1.3), W.lampMat, at);
  // Bogenleuchten in Bahnhofstraße und Fußgängerzone, Schalenleuchten an Parkwegen
  { const g = C('#2c4438'), B = new Buf(), L = new Buf(), w = C('#ffffff'); cyl(B, .11, .09, 0, .9, 8, g); cyl(B, .06, .045, .9, 4.3, 7, g); let q = null; const pt = t => [0, 4.3 + Math.sin(t) * .75, .55 - Math.cos(t) * .55]; for (let i = 0; i < 8; i++) { const a = pt(i / 8 * Math.PI), b = pt((i + 1) / 8 * Math.PI); for (const [x, y] of [[.035, 0], [-.035, 0]]) { const n = [[a[0] + x, a[1], a[2]], [b[0] + x, b[1], b[2]], [b[0] + x, b[1] - .07, b[2] - .03], [a[0] + x, a[1] - .07, a[2] - .03]]; B.tri(n[0], n[1], n[2], g); B.tri(n[0], n[2], n[3], g); B.tri(n[0], n[2], n[1], g); B.tri(n[0], n[3], n[2], g); } } cyl(B, .30, .12, 4.05, 4.24, 10, g, 0, 1.1); cyl(B, .12, .02, 4.24, 4.38, 8, g, 0, 1.1); cyl(L, .27, .01, 4.07, 4.0, 8, w, 0, 1.1); cyl(L, .01, .27, 4.0, 4.07, 8, w, 0, 1.1); inst(W.swan, B.geo(), W.plainMat, at, true, 375, 260); inst(W.swan, new THREE.SphereGeometry(.2, 8, 6).translate(0, 4.02, 1.1), W.lampMat, at, false, 375, 300);
    const P = new Buf(), k = C('#6f7673'); cyl(P, .06, .045, 0, 3.7, 7, k); cyl(P, .06, .34, 3.7, 3.98, 12, k); inst(W.park, P.geo(), W.plainMat, at, true, 375, 260); inst(W.park, new THREE.CylinderGeometry(.34, .34, .06, 12).translate(0, 4.02, 0), W.lampMat, at, false, 375, 300); lamps.push(...W.swan.map(q => ({ ...q, k: 1 })), ...W.park.map(q => ({ ...q, k: 1 }))); }
  W.glowMat = new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xffb765, transparent: true, opacity: 0, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false });
  // Bänke, Mülleimer und Picknicktische an den kartierten Stellen, Bänke schauen zum nächsten Weg
  { const T = (w, h, l, x, y, z, c, rx = 0) => { const g = new THREE.BoxGeometry(w, h, l).rotateX(rx).translate(x, y, z).toNonIndexed(), k = C(c), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([k.r, k.g, k.b], i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const weg = (x, z) => { let b = null, d = 1e9; for (const s of W.roads.at(x, z)) { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, t = clamp(((x - s.x1) * dx + (z - s.z1) * dz) / (dx * dx + dz * dz || 1), 0, 1), u = s.x1 + dx * t - x, v = s.z1 + dz * t - z, e = Math.hypot(u, v); if (e < d && e > .05) { d = e; b = Math.atan2(u, v); } } return b; }, L = a => { const o = []; for (let i = 0; i < (a || []).length; i += 2) o.push({ x: a[i] / 10, z: a[i + 1] / 10 }); return o; };
    W.bank = L(moebel.bench).map(q => ({ ...q, a: weg(q.x, q.z) ?? (q.x * 7 + q.z) % 6.28 })); const holz = '#8a6642', eisen = '#33383b';
    const bank = merge([...[-.16, -.02, .12, .25].map(z => T(1.8, .035, .115, 0, .45, z, holz)), ...[0, 1, 2].map(i => T(1.8, .1, .03, 0, .6 + i * .135, -.25 - i * .035, holz, -.24)), ...[-.7, .7].flatMap(x => [T(.05, .45, .05, x, .22, .24, eisen), T(.05, .45, .05, x, .22, -.2, eisen), T(.05, .04, .5, x, .425, .02, eisen), T(.045, .5, .045, x, .69, -.29, eisen, -.24), T(.05, .03, .42, x, .64, .05, eisen), T(.04, .2, .04, x, .54, .24, eisen)])]);
    inst(W.bank, bank, W.plainMat, at, true, 375, 230); for (const q of W.bank) { const c = Math.cos(q.a) * .85, s = Math.sin(q.a) * .85, bx = q.x - Math.sin(q.a) * .25, bz = q.z - Math.cos(q.a) * .25; W.walls.addSeg({ x1: bx - c, z1: bz + s, x2: bx + c, z2: bz - s, h: .85 }, 1.5); }
    const korb = L(moebel.basket).map(q => ({ ...q, a: weg(q.x, q.z) ?? 0 })); inst(korb, merge([T(.38, .62, .34, 0, .62, 0, '#3f5548'), T(.42, .05, .38, 0, .95, 0, '#2b3a32'), T(.3, .1, .02, 0, .84, .175, '#14181a'), T(.07, .34, .07, 0, .16, 0, eisen)]), W.plainMat, at, true, 375, 180);
    const pick = L(moebel.picnic).map(q => ({ ...q, a: weg(q.x, q.z) ?? 0 })); if (pick.length) inst(pick, merge([T(1.8, .05, .75, 0, .74, 0, holz), ...[-.72, .72].flatMap(z => [T(1.8, .05, .28, 0, .45, z, holz)]), ...[-.65, .65].flatMap(x => [T(.08, .06, 1.7, x, .4, 0, '#6b5033'), T(.08, .85, .08, x, .36, .32, '#6b5033', .5), T(.08, .85, .08, x, .36, -.32, '#6b5033', -.5)])]), W.plainMat, at, true, 375, 200); }
  W.lampen = lamps; W.glows = inst(lamps, new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(0, .06, 1.6), W.glowMat, at);
  for(const o of scene.children.slice(first)){
    if(o.isInstancedMesh){o.userData.grounded=true;continue;}
    if(!o.userData.grounded && o.isMesh && o.position.lengthSq()===0){
      liftGeometry(o.geometry,height);
      o.userData.grounded=true;
    }
  }
  return W;
}

function attachQueries(W) {
  W.road = (x, z, body) => { // nächste Straße: Abstand zum Rand (negativ = drauf)
    if(body?.deck)return {s:body.deck.road,d:0};
    let b = null, bd = 1e9; for (const s of W.roads.at(x, z)) { if(body && s.bridge)continue; const dx = s.x2 - s.x1, dz = s.z2 - s.z1, t = clamp(((x - s.x1) * dx + (z - s.z1) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - s.x1 - dx * t, z - s.z1 - dz * t) - s.w / 2; if (d < bd) { bd = d; b = s; } } return b ? { d: bd, s: b } : null;
  };
  W.inWater = (x, z) => { for (const w of W.water) if (x>=w.left && x<=w.right && z>=w.top && z<=w.bottom && inPoly(w.o, x, z) && !w.h.some(h => inPoly(h, x, z))) { const r = W.road(x, z); return !r || r.d > .8; } return false; };
  // Kreis gegen Wände und Bäume; ruft hit(nx,nz) für jede Berührung
  W.push = (o, r, hit, y = 0) => {
    for (const s of W.walls.at(o.x, o.z)) { if (s.h < y || s.y0 > y || (s.abutment && o.deck)) continue; const dx = s.x2 - s.x1, dz = s.z2 - s.z1, t = clamp(((o.x - s.x1) * dx + (o.z - s.z1) * dz) / (dx * dx + dz * dz), 0, 1), ex = o.x - s.x1 - dx * t, ez = o.z - s.z1 - dz * t, d = Math.hypot(ex, ez); if (d < r && d > 1e-4) { const nx = ex / d, nz = ez / d; o.x += nx * (r - d); o.z += nz * (r - d); hit && hit(nx, nz); } }
    const g = Math.floor(o.x / CELL), h = Math.floor(o.z / CELL); for (const [i, j] of [[g, h], [Math.floor((o.x + 1.5) / CELL), h], [g, Math.floor((o.z + 1.5) / CELL)]].filter((c, n) => !n || c[0] !== g || c[1] !== h)) for (const t of W.trees.at((i + .5) * CELL, (j + .5) * CELL)) { const ex = o.x - t.x, ez = o.z - t.z, d = Math.hypot(ex, ez), R = r + .25; if (d < R && d > 1e-4) { const nx = ex / d, nz = ez / d; o.x += nx * (R - d); o.z += nz * (R - d); hit && hit(nx, nz); } }
  };
  // Sichtlinie: Anteil 0..1 bis zur ersten Wand, die höher als y ist
  W.ray = (x0, z0, x1, z1, y) => { let best = 1; const seen = new Set(), n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 12) + 1; for (let i = 0; i <= n; i++) for (const s of W.walls.at(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n)) { if (s.h < y || s.y0 > y || seen.has(s)) continue; seen.add(s); const rx = x1 - x0, rz = z1 - z0, sx = s.x2 - s.x1, sz = s.z2 - s.z1, q = rx * sz - rz * sx; if (Math.abs(q) < 1e-6) continue; const t = ((s.x1 - x0) * sz - (s.z1 - z0) * sx) / q, u = ((s.x1 - x0) * rz - (s.z1 - z0) * rx) / q; if (t > 0 && t < best && u >= 0 && u <= 1) best = t; } return best; };
  W.nearest = (x, z, list = W.main) => { let b = list[0], d = 1e18; for (const i of list) { const n = W.nodes[i], e = (n.x - x) ** 2 + (n.z - z) ** 2; if (e < d) { d = e; b = i; } } return b; };
  // Navi: A* auf dem Straßennetz
  W.route = (from, to, adj = W.adj, maxC = 4) => {
    const N = W.nodes, g = new Map([[from, 0]]), prev = new Map(), T = N[to], H = [[0, from]], done = new Set();
    const push = e => { let i = H.push(e) - 1; while (i) { const p = i - 1 >> 1; if (H[p][0] <= e[0]) break; H[i] = H[p]; i = p; } H[i] = e; }, pop = () => { const r = H[0], e = H.pop(); if (H.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[c][0] >= e[0]) break; H[i] = H[c]; i = c; } H[i] = e; } return r; };
    while (H.length) { const [, u] = pop(); if (u === to) break; if (done.has(u)) continue; done.add(u); for (const e of adj[u]) { if (e.c > maxC) continue; const c = g.get(u) + e.len * (1 + e.c * .12); if (c < (g.get(e.to) ?? 1e18)) { g.set(e.to, c); prev.set(e.to, u); push([c + Math.hypot(N[e.to].x - T.x, N[e.to].z - T.z), e.to]); } } }
    if (to !== from && !prev.has(to)) return null; const p = [to]; let u = to, len = 0; while (u !== from) { const v = prev.get(u); len += Math.hypot(N[u].x - N[v].x, N[u].z - N[v].z); p.push(u = v); } p.reverse(); p.len = len; return p;
  };
}
