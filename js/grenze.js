// Landesgrenze zwischen Delmenhorst und Bremen-Huchting. Beide Karten nutzen dasselbe Koordinatennetz und überlappen sich um gut
// 300 Meter. Wer drüber fährt, kommt auf der Nachbarkarte an derselben Stelle mit demselben Tempo an.
import * as THREE from 'three';
import { HEIM, KARTE, reise, reisen } from './karte.js';
const hyp = Math.hypot, $ = s => document.querySelector(s);
export const OST = 5600, WEST = 5285, NORD = -1730, SUED = 1980;
// Übergänge auf den großen Straßen: Punkt kurz vor der Grenze, je Richtung
export const UEBER = { hin: { x: 5590, z: -701 }, her: { x: 5300, z: -680 } };
// Das Ortsschild bleibt noch einen Moment stehen, bis Straße, Bäume und Laternen da sind
export const ausblenden = () => { const s = $('#start'); s.hidden = false; s.classList.add('weg'); setTimeout(() => { s.hidden = true; s.classList.remove('weg'); document.body.classList.remove('rueber'); }, 800); };
export function grenze(X, { an, schwarz }) {
  const { G, me, look, W, scene, snd, tip, story, ruhe, extra } = X, H = KARTE.id === 'huchting'; if (!HEIM && !H) return () => { };
  let weg = false, warn = 0; const ziel = HEIM ? 'Bremen-Huchting' : 'Delmenhorst', Z = HEIM ? { x: 5650, z: -710 } : { x: 5270, z: -681 };
  W.land[ziel] = Z; $('#district')?.add(new Option(ziel, ziel));
  // Gelbe Ortstafel am rechten Fahrbahnrand
  const tafel = (x, z, a, oben, gross, unten) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 340; const g = c.getContext('2d'); g.fillStyle = '#f7c600'; g.fillRect(0, 0, 512, 340); g.strokeStyle = '#14130f'; g.lineWidth = 9; g.strokeRect(11, 11, 490, 318); g.fillStyle = '#14130f'; g.textAlign = 'center';
    const t = (s, y, px, f = 700) => { g.font = `${f} ${px}px "Barlow Condensed",sans-serif`; const w = g.measureText(s).width; if (w > 440) g.font = `${f} ${px * 440 / w}px "Barlow Condensed",sans-serif`; g.fillText(s, 256, y); }; t(oben, 78, 46, 600); t(gross, 196, 122); t(unten, 280, 58, 600);
    const m = new THREE.CanvasTexture(c); m.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4; const o = new THREE.Group(), stahl = new THREE.MeshLambertMaterial({ color: 0x8d959a }), p = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.16), new THREE.MeshLambertMaterial({ map: m, emissive: 0xffffff, emissiveMap: m, emissiveIntensity: .12 })), r = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.16), stahl); p.position.set(0, 2.45, .045); r.position.set(0, 2.45, -.01); r.rotation.y = Math.PI; o.add(p, r);
    for (const s of [-.62, .62]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 3.1, 8), stahl); q.position.set(s, 1.55, 0); q.castShadow = true; o.add(q); }
    o.position.set(x, W.height(x, z), z); o.rotation.y = a; scene.add(o); W.chunks.push({ x, z, o, pad: 4, far: 260 });
  };
  if (HEIM) for (const [x, z] of [[5588, -694.9], [5588, 156.6]]) tafel(x, z, -Math.PI / 2, 'Freie Hansestadt', 'Bremen', 'Huchting'); else for (const [x, z] of [[5300, -686.6], [5300, 303.7]]) tafel(x, z, Math.PI / 2, 'Stadt', 'Delmenhorst', 'Niedersachsen');
  // Ankunft: ohne Startseite weiter, sobald die Karte steht. Ton erlaubt der Browser erst nach der ersten Berührung
  if (reise?.wie === 'auto') for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => snd.start(), { once: true, capture: true });
  if (reise?.wie === 'auto' && !reise.weiter?.alltag) setTimeout(() => {
    const b = $('#play'), alt = b.onclick, w = reise.weiter || {}; if (!isFinite(w.x)) return; b.textContent = 'Weiterfahren';
    b.onclick = () => {
      alt(); let c = null; G.fresh = 60; if (isFinite(w.h)) G.hour = w.h; if (w.wx) { extra.setW(w.wx); extra.E.snow = w.sn || 0; }
      if (w.typ) { c = w.mein && X.myCar() || X.addCar(w.typ, w.x, w.z, w.a, { keep: 1, color: w.farbe }); c.x = w.x; c.z = w.z; c.yaw = w.a; c.vx = Math.sin(w.a) * (w.v || 0); c.vz = Math.cos(w.a) * (w.v || 0); if (w.hp) c.hp = w.hp; X.enter(c); }
      me.x = w.x; me.z = w.z; me.y = me.vy = 0; me.yaw = look.yaw = w.a || 0; X.camReset(); X.cam.position.set(w.x - Math.sin(w.a || 0) * 8, W.height(w.x, w.z) + 4, w.z - Math.cos(w.a || 0) * 8); for (let k = 0; k < 8; k++) W.stream(w.x, w.z, 420); for (const q of W.chunks) { const d = hyp(q.x - w.x, q.z - w.z); q.o.visible = d < Math.min(420 + (q.pad ?? 190), q.far || 1e9) && d >= (q.near || 0); } // sonst fehlt die Straße in den ersten Bildern
      tip(HEIM ? 'Willkommen zurück in Delmenhorst.' : w.heiss ? 'Landesgrenze. Die Delmenhorster Polizei dreht um, andere Zuständigkeit.' : 'Bremen-Huchting. Zum Roland-Center: Karte öffnen und als Ziel wählen.', 6);
    };
    if (document.hidden) document.body.classList.remove('rueber'); else { b.click(); ausblenden(); }
  }, 0);
  return () => {
    if (weg || G.state !== 'play') return; const c = me.car, drueben = HEIM ? me.x > OST && me.z > NORD && me.z < SUED : me.x < WEST; if (!drueben) { warn = 0; return; } if (an() || ruhe.busy) return;
    const s = story.S; if (X.job?.() || s?.job || s?.foes?.some(f => f.hp > 0)) { if (!warn) { warn = 1; tip('Erst den Auftrag zu Ende bringen, dann geht es nach Bremen.', 5); } return; }
    weg = true; const o = c || me, w = { x: +o.x.toFixed(1), z: +o.z.toFixed(1), a: +(o.yaw || 0).toFixed(3), h: +G.hour.toFixed(2), heiss: G.heat > 0 ? 1 : 0, wx: extra.E.w, sn: +(extra.E.snow || 0).toFixed(2) }; if (c) Object.assign(w, { typ: c.type, farbe: c.color, v: +hyp(c.vx, c.vz).toFixed(1), hp: Math.round(c.hp), mein: c === X.myCar() ? 1 : 0 });
    X.save(); schwarz(); snd.engine(null, 0, false); setTimeout(() => reisen(HEIM ? 'huchting' : 'delmenhorst', 'auto', w), 260);
  };
}
