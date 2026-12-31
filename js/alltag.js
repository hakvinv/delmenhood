import { stadtleben } from './stadtleben.js';
import { lebenslauf, lagerRein, lagerText, bestand, menge, essbar } from './lebenslauf.js';
import { einkaufen as reingehen } from './laden.js';
import { einrichten, SORTIMENT } from './moebelhaus.js';
import { anprobe } from './umkleide.js';
import * as THREE from 'three';
import { zimmer, bild, uhrzeit, zeile, putzweg, teil } from './innen.js';
import * as M from './minispiele.js';
import { einsteigen, fahrt, bfWelt, bfLokal, steigSeite } from './bahn.js';
import { mensaSpiel, lernen } from './uni.js';
import { einraeumen } from './regale.js';
import { wohnen } from './zuhause.js';
import { OUTFIT } from './wohnung.js';
import { bowling, darts, elfmeter, arschbombe, TOR } from './freizeit.js';
import { dress } from './figur.js';
import * as K from './klang.js';
import { KARTE, reise, reisen } from './karte.js';
import { ausblenden, grenze, UEBER } from './grenze.js';
import { einkauf } from './einkauf.js';
import { moewenalarm } from './moewe.js';
import { ankommen, abfahren } from './strassenbahn.js';
import { fallturm } from './fallturm.js';

// Alltag: ganze Tage durch die echte Stadt. Aufstehen, hinfahren, Schule oder Uni, Schicht, nach Hause, schlafen.
// Dein Zuhause steht nur im Speicher dieses Browsers. Im Spiel selbst ist keine Adresse hinterlegt.
// Echt: Wege, Gebäude, Blick aus den Fenstern. Erfunden: alle Räume, Leute, Fragen und Preise.
const $ = s => document.querySelector(s), R = Math.random, pick = a => a[R() * a.length | 0], hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const el = (t, c, p, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; p?.append(e); return e; };
const komma = (v, n = 2) => v.toFixed(n).replace('.', ','), euro = v => komma(v) + ' €', TAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
// Gesetzlicher Mindestlohn: 13,90 € seit 1.1.2026, 14,60 € ab 1.1.2027
const LOHN = new Date() >= new Date(2027, 0, 1) ? 14.6 : 13.9;
// 1 Sekunde Weg = 4 Sekunden im Spiel. So dauern Wege ungefähr so lange wie in echt.
const TAKT = 4, TEMPO = { fuss: 6, rad: 8.3, auto: 13 }, WIE = { fuss: 'Zu Fuß', rad: 'Mit dem Rad', auto: 'Mit dem Auto' };
const TASTE = { Space: 'Leertaste', Enter: 'Enter', Escape: 'Esc', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓' }, taste = c => !c ? '' : TASTE[c] || c.replace('Digit', '').replace('Key', '');
class Schluss extends Error { }

function oberflaeche(A) {
  // alltag.css lädt schon karte.js
  const W = el('div', '', document.body); W.id = 'al'; W.hidden = true;
  W.innerHTML = '<div class="al-lid" hidden><i></i><i></i></div><div class="al-kopf"><div class="al-uhr">--:--</div><div class="al-titel"><b></b><span></span></div><button class="al-pause" aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg></button></div><div class="al-zeit" hidden><i></i><span></span></div><div class="al-ampel" hidden><i></i><span></span></div><div class="al-patzer" hidden></div><div class="al-bon" hidden></div><div class="al-sag" hidden></div><div class="al-treffer" hidden></div><div class="al-fuss"><div class="al-balken" hidden><i class="ziel"></i><i class="zeiger"></i></div><div class="al-extra" hidden></div><p class="al-frage" hidden></p><div class="al-knopf"></div></div><div class="al-karte" hidden></div>';
  const q = s => W.querySelector(s), z = (e, v) => { if (e.hidden === v) e.hidden = !v; }, U = { W, tasten: new Map(), off: 0 }; let sagT = 0, trT = 0;
  const TX = document.createElement('div'); TX.id = 'alSchwarz'; document.body.append(TX);
  U.schwarz = v => TX.classList.toggle('zu', v);
  U.auf = t => { W.hidden = false; q('.al-titel b').textContent = t; U.leer(); };
  U.zu = () => { W.hidden = true; U.leer(); };
  U.leer = () => { for (const s of ['.al-zeit', '.al-ampel', '.al-patzer', '.al-bon', '.al-balken', '.al-extra', '.al-frage']) z(q(s), false); q('.al-titel span').textContent = ''; U.knoepfe([]); };
  U.uhr = t => { const e = q('.al-uhr'); if (e.textContent !== t) e.textContent = t; };
  U.wert = t => { const e = q('.al-titel span'); if (e.textContent !== t) e.textContent = t; };
  U.zeit = (v, t) => { z(q('.al-zeit'), true); q('.al-zeit i').style.transform = `scaleX(${clamp(v, 0, 1).toFixed(3)})`; q('.al-zeit').classList.toggle('knapp', v < .22); const s = q('.al-zeit span'), x = typeof t === 'number' ? t + ' s' : t; if (s.textContent !== x) s.textContent = x; };
  U.ampel = (c, t) => { const e = q('.al-ampel'); z(e, true); if (e.dataset.c !== c) e.dataset.c = c; const s = e.lastElementChild; if (s.textContent !== t) s.textContent = t; };
  U.patzer = (n, m) => { const e = q('.al-patzer'); z(e, true); e.textContent = ''; for (let i = 0; i < m; i++) el('i', i < n ? 'an' : '', e); };
  U.sag = (t, s = 3) => { const e = q('.al-sag'); e.textContent = t; z(e, true); sagT = s; };
  U.treffer = (t, ok) => { const e = q('.al-treffer'); e.textContent = t; e.className = 'al-treffer ' + (ok ? 'ok' : 'nein'); z(e, true); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; trT = 1.5; };
  U.frage = t => { const e = q('.al-frage'); e.textContent = t; z(e, !!t); };
  U.knoepfe = (L, art = '') => {
    const e = q('.al-knopf'); e.textContent = ''; e.className = 'al-knopf ' + art; U.tasten.clear();
    for (const o of L) {
      const b = el('button', o.stil || '', e); el('b', '', b, o.t); if (o.s) el('small', '', b, o.s); if (o.farbe) b.style.setProperty('--f', o.farbe), b.classList.add('farbig'); if (!A.touch && o.k) el('kbd', '', b, taste(o.k)); b.disabled = !!o.aus; if (o.still) b.style.display = 'none'; // nur Taste, kein Knopf
      if (o.halten) { const h = v => { if (b.disabled) return; b.classList.toggle('an', v); o.halten(v); }; b.addEventListener('pointerdown', ev => { ev.preventDefault(); b.setPointerCapture?.(ev.pointerId); h(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, () => h(false)); if (o.k) U.tasten.set(o.k, { h }); }
      else { const f = () => { if (!b.disabled) o.an?.(b); }; b.addEventListener('pointerdown', ev => { if (ev.button) return; ev.preventDefault(); f(); }); b.addEventListener('click', ev => { if (ev.detail === 0) f(); }); if (o.k) U.tasten.set(o.k, { f }); }
    }
    U.mass = 1;
  };
  const X = () => { const e = q('.al-extra'); e.textContent = ''; e.className = 'al-extra'; return e; };
  U.muenzen = (L, f, name) => { U.knoepfe(L.map((m, i) => ({ t: name(m), stil: m >= 500 ? 'schein s' + m : 'muenze m' + m, k: 'Digit' + ((i + 1) % 10), an: () => f(m) })), 'geld'); };
  U.rueck = (soll, hand) => { const e = X(); z(e, soll !== null); if (soll === null) return; e.classList.add('rueck'); el('span', '', e, 'Rückgeld'); el('b', '', e, komma(soll / 100) + ' €'); el('span', '', e, 'in der Hand'); el('b', hand ? 'an' : '', e, komma(hand / 100) + ' €'); };
  U.ausweis = (geb, heute) => { const e = X(); z(e, !!geb); if (!geb) return; e.classList.add('ausweis'); el('small', '', e, 'AUSWEIS'); el('div', 'foto', e); const d = el('div', '', e); el('span', '', d, 'geboren am'); el('b', '', d, geb); el('span', '', d, 'heute ist der'); el('b', '', d, heute); };
  U.bon = (L, B, offen) => { const e = q('.al-bon'); z(e, !!L); if (!L) return; e.textContent = ''; e.classList.toggle('zu', !offen); el('small', '', e, offen ? 'BON 27749' : 'BON'); const l = el('div', '', e); for (const t of ['oben', ...[...L].reverse(), 'unten']) { const i = el('i', t, l, offen ? B[t][0] : ''); i.style.background = offen ? B[t][1] : ''; } };
  U.balken = o => { const e = q('.al-balken'); if (e.hidden === !!o) U.mass = 1; z(e, !!o); if (!o) return; e.dataset.art = o.art; const p = o.art === 'mitte' ? (o.v + 1) / 2 : (o.v + 1) / 2; e.lastElementChild.style.left = (p * 100).toFixed(1) + '%'; };
  U.karte = f => new Promise(ok => { const e = q('.al-karte'); e.textContent = ''; z(e, true); f(e, v => { z(e, false); e.textContent = ''; U.enter = null; ok(v); }); U.enter = () => e.querySelector('button.gelb')?.click(); });
  U.karteZu = () => { z(q('.al-karte'), false); U.enter = null; };
  U.lid = v => { const e = q('.al-lid'); z(e, v > .001); e.style.setProperty('--z', v.toFixed(3)); };
  U.step = dt => { if (sagT > 0 && (sagT -= dt) <= 0) z(q('.al-sag'), false); if (trT > 0 && (trT -= dt) <= 0) z(q('.al-treffer'), false); if (U.mass) { U.mass = 0; U.fuss = q('.al-fuss').offsetHeight / innerHeight; W.style.setProperty('--fuss', q('.al-fuss').offsetHeight + 'px'); } };
  U.pauseKnopf = q('.al-pause'); addEventListener('resize', () => U.mass = 1);
  return U;
}

export function makeAlltag(X) {
  const { G, me, cars, scene, cam, ren, optik, snd, tip, msg, store, save, look, touch, W, keys, inp } = X, S = store.alltag ||= {}; for (const [k, v] of Object.entries({ tag: 0, energie: 70, laune: 60, punkte: [], schichten: 0, weg: 'rad', best: {}, km: 0 })) S[k] ??= v;
  const leben=lebenslauf(S,G,save,X.pay);
  const css=document.createElement('link');
  css.rel='stylesheet';css.href='leben.css';document.head.append(css);
  const A = { an: false, innen: null, sp: null, ziel: null, foto: null, takt: null, tag: null, heimat: null, G, W, me, scene, cam, look, snd, touch, keys, inp, ren }, ui = A.ui = oberflaeche(A), uhren = [], offen = new Set(), kp = new THREE.Vector3(), kl = new THREE.Vector3(), HOCH = new THREE.Vector3(0, 1, 0), WEISS = new THREE.Color(1, 1, 1); let kf = 60, fr = 0, frisch = 1, wack = 0, adr = null, muede = 0, heute = {};
  const verspr = f => new Promise((ok, no) => { const e = () => no(new Schluss()); offen.add(e); f(v => { offen.delete(e); ok(v); }); }), warte = s => verspr(ok => uhren.push({ t: s, ok })), kurz = ms => new Promise(ok => setTimeout(ok, ms));
  const jetzt = () => G.hour % 24, uhr = h => { A.takt = null; G.hour = Math.floor(G.hour / 24) * 24 + h; }, werte = (e, l = 0) => { S.energie = clamp(S.energie + e, 0, 100); S.laune = clamp(S.laune + l, 0, 100); balken(); };

  // ---------- Räume betreten und verlassen
  const betreten = (raum, kam) => { const neu = A.innen !== raum; if (neu) weg0(); A.innen = raum; A.kam = kam; G.state = 'innen'; document.body.classList.add('al-innen'); if (neu) { const c = raum.cam[kam]; kp.set(...c.p); kl.set(...c.l); kf = innerHeight > innerWidth ? c.h || Math.min(88, c.f * 1.24) : c.f; frisch = 6; raum.S.environment = scene.environment; raum.S.environmentIntensity = .6; } cam.near = .03; cam.far = 80; ui.mass = 1; };
  const weg0 = () => { const r = A.innen; A.innen = null; if (r) putzweg(r.S); };
  const hinaus = () => { weg0(); document.body.classList.remove('al-innen'); cam.near = .3; cam.far = 1400; cam.clearViewOffset(); cam.updateProjectionMatrix(); G.state = 'play'; X.camReset(); G.fresh = 60; X.schatten(); };
  const schwarz = async f => { ui.schwarz(true); await kurz(380); try { await f(); } finally { await kurz(60); ui.schwarz(false); } };
  A.spiel = o => { const g = { wackeln: 0, ...o }; A.sp = g; ui.auf(o.titel); setTimeout(() => g.lauf.catch(() => { }), 0); if (o.raum) betreten(o.raum, o.kam); else document.body.classList.add('al-spielt'); document.body.classList.toggle('al-steht', !!o.steht); g.lauf = verspr(ok => { g.ende = async r => { if (g.aus) return; g.aus = 1; A.takt = null; if (r.still) { snd.jingle(r.gut !== false); ui.knoepfe([]); ui.frage(''); ui.balken(null); ui.treffer(r.text, r.gut !== false); await kurz(1500); } else { snd.jingle(r.punkte > 4); await kurz(o.welt ? 700 : 450); if (!A.an) return; ui.leer(); await ergebnis(r); } if (!A.an) return; const b = S.best[r.titel] || 0; if (r.punkte > b) S.best[r.titel] = r.punkte; A.sp = null; document.body.classList.remove('al-spielt', 'al-steht'); ui.zu(); ok(r); }; }); return g; };
  const ergebnis = r => ui.karte((e, zu) => { const c = el('div', 'al-zettel', e); el('small', '', c, 'ERGEBNIS'); el('h2', '', c, r.titel); const alt = S.best[r.titel] || 0; const d = el('dl', '', c); for (const [a, b] of r.zeilen) { el('dt', '', d, a); el('dd', '', d, b); } el('p', '', c, r.spruch + (r.punkte > alt && alt ? ' Neuer Bestwert.' : '')); knopf(c, 'Weiter', 'gelb', zu); });
  const knopf = (p, t, stil, f, s) => { const b = el('button', stil || '', p); el('b', '', b, t); if (s) el('small', '', b, s); let zu = 0; const g = () => { if (zu) return; zu = 1; setTimeout(() => zu = 0, 300); snd.click(); f(); }; b.addEventListener('click', g); return b; };

  // ---------- Blick aus dem Fenster: ein Bild der gebauten Stadt von genau dort
  const foto = (x, z, y, yaw, { neig = -.05, weit = 1.15 } = {}) => new Promise(ok => { X.aussteigen(); A.foto = { x, z, y, yaw, neig, weit, t: 0, n: 0, ok }; me.x = x; me.z = z; me.v = me.y = me.vy = 0; me.fig.visible = false; G.state = 'innen'; G.fresh = 60; for (let i = 0; i < 6; i++) W.stream(x, z, 420); });
  const camera = dt => { const f = A.foto; if (f) { const h = W.height(f.x, f.z), p = innerHeight / innerWidth, v = 2 * Math.atan(Math.tan(f.weit / 2) * Math.max(p, .5625)) * 57.2958; cam.near = .3; cam.far = 1400; cam.fov = v; cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.position.set(f.x, f.y, f.z); cam.lookAt(f.x + Math.sin(f.yaw) * 20, f.y + f.neig * 20, f.z + Math.cos(f.yaw) * 20); return true; } if (A.sp?.kamera && !A.sp.aus) { A.sp.kamera(dt); return true; } return false; };
  const nachBild = canvas => { const f = A.foto; if (!f || ++f.n < 26 || (f.t += 1 / 60) < .3) return; A.foto = null; const w = canvas.width, h = Math.min(canvas.height, w * .5625), t = bild(1280, 720, g => g.drawImage(canvas, 0, (canvas.height - h) / 2, w, h, 0, 0, 1280, 720)); t.userData.bleibt = 1; f.ok(t); };

  // ---------- Zuhause: Hausfront zur Straße finden
  const strasse = (x, z, name) => { let b = null; for (const mit of [name, null]) { if (b) break; W.nodes.forEach((n, i) => { if (hyp(n.x - x, n.z - z) > 220) return; for (const e of W.adj[i]) { if (e.c > 4 || mit && e.name !== mit) continue; const m = W.nodes[e.to], dx = m.x - n.x, dz = m.z - n.z, t = clamp(((x - n.x) * dx + (z - n.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = n.x + dx * t, pz = n.z + dz * t, d = hyp(px - x, pz - z); if (d < (mit ? 90 : 160) && (!b || d < b.d)) b = { d, x: px, z: pz, w: e.w || 5, dx: dx / (hyp(dx, dz) || 1), dz: dz / (hyp(dx, dz) || 1), i, j: e.to }; } }); } return b; };
  const wohne = (x, z, name) => { const s = strasse(x, z, name); if (!s) return null; const d = Math.max(.1, s.d), ux = (s.x - x) / d, uz = (s.z - z) / d, yaw = Math.atan2(ux, uz); let f = 0, zu = 0; for (let t = 0; t < d - s.w / 2; t += .2) { const p = { x: x + ux * t, z: z + uz * t }, a = { ...p }; W.push(p, .12); if (hyp(p.x - a.x, p.z - a.z) > .004) zu = 1; else if (zu) { f = t; break; } } if (!f) f = Math.min(5, d * .5); const r = Math.max(f + .8, d - s.w / 2 - 1.1), p = { x: x + ux * r, z: z + uz * r }; W.push(p, .5); return { x: p.x, z: p.z, a: yaw, fx: x + ux * (f + .45), fz: z + uz * (f + .45), sx: s.dx, sz: s.dz }; };
  const heimSpeicher = () => X.places().find(p => /zuhause|daheim|home/i.test(p.n)), heimat = () => { const p = heimSpeicher(); if (p) { if (p.fx) return p; const s = strasse(p.x, p.z), a = s && s.d > 1 ? Math.atan2(s.x - p.x, s.z - p.z) : p.a || 0; return { ...p, a, fx: p.x, fz: p.z, sx: s?.dx || 1, sz: s?.dz || 0 }; } return A.wg ||= S.wg && { ...S.wg }; };
  const verzeichnis = async () => adr ||= await fetch('adressen.json').then(r => r.json()), einfach = s => s.toLowerCase().replace(/ß/g, 'ss').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/strasse|str\b\.?/g, 'str').replace(/[^a-z0-9]/g, '');
  const suche = t => { const m = t.trim().match(/^(.*?)[\s,]*(\d+\s*[a-zA-Z]?)?$/), s = einfach(m[1]), n = (m[2] || '').replace(/\s/g, '').toLowerCase(), o = []; if (s.length < 2) return o; const N = Object.keys(adr).map(k => [k, einfach(k)]), L = [...N.filter(k => k[1].startsWith(s)), ...N.filter(k => !k[1].startsWith(s) && k[1].includes(s))]; for (const [k] of L) { const l = adr[k]; for (let i = 2; i < l.length; i += 3) if (n ? l[i] === n || (!L[1] && l[i].startsWith(n)) : L.length === 1) o.push({ t: `${k} ${l[i]}`, s: k, x: l[0] + l[i + 1], z: l[1] + l[i + 2], g: l[i] === n }); if (!n && L.length > 1) o.push({ t: k, nur: k }); if (o.length > 40) break; } return o.sort((a, b) => (b.g || 0) - (a.g || 0)).slice(0, 8); };
  const zufall = async () => { await verzeichnis(); const N = Object.keys(adr); for (let v = 0; v < 400; v++) { const l = adr[pick(N)], i = 2 + 3 * (R() * (l.length - 2) / 3 | 0), x = l[0] + l[i + 1], z = l[1] + l[i + 2], d = hyp(x - SCHULE.x, z - SCHULE.z); if (d < 500 || d > 1500) continue; const h = wohne(x, z); if (h && !W.inWater(h.x, h.z)) return h; } return wohne(-14, -240); };

  // ---------- Orte
  const laden = (n, bei) => W.laeden.list.filter(q => q.n === n).sort((a, b) => hyp(a.x - bei.x, a.z - bei.z) - hyp(b.x - bei.x, b.z - bei.z))[0], vor = (q, d) => { const v = q.v || [0, 1], p = { x: q.x + v[0] * d, z: q.z + v[1] * d, vx: q.x + v[0] * 1.5, vz: q.z + v[1] * 1.5, a: Math.atan2(v[0], v[1]) }; W.push(p, .5); return p; };
  const EDELKA = laden('EDELKA', { x: 128, z: 761 }) || { n: 'EDELKA' };
  const SCHULE = { x: 128.3, z: 761.6, a: .74 }, MARKT = vor(laden('EDELKA', SCHULE) || SCHULE, 3), BAHNHOF = { x: -20, z: -296, a: 0 }, bm = laden('BÜRGERMEISTER', BAHNHOF), BURGER = bm ? vor(bm, 2) : { ...BAHNHOF }, GRAFT = X.ruhe.B.dock ? { x: X.ruhe.B.dock.x, z: X.ruhe.B.dock.z } : { x: -255, z: 395 }; { const p = { x: -14, z: -270 }; W.push(p, .5); BAHNHOF.x = p.x; BAHNHOF.z = p.z; } const gl = (u, v) => { const p = bfWelt(u, v); return { x: p[0], z: p[1], y: 5.55, a: Math.PI / 2 }; }, GLEIS2 = gl(-26, -20.2), GLEIS3 = gl(-24, -26.2); // Vorplatz, nicht die Weberstraße hinter den Gleisen
  // Unterstand für die Wagen: der echte vom Markt, sonst stellt die Schicht einen auf
  const dach = () => { const w = (W.wagendach || []).filter(a => hyp(a.x - MARKT.x, a.z - MARKT.z) < 32).sort((a, b) => hyp(a.x - MARKT.x, a.z - MARKT.z) - hyp(b.x - MARKT.x, b.z - MARKT.z))[0]; if (w) return w; const nx = Math.sin(MARKT.a), nz = Math.cos(MARKT.a); for (const v of [0, 2, 4, 7, 10]) for (const u of [6, -6, 8, -8, 10.5, -10.5, 13, -13]) { const x = MARKT.x + nx * v + nz * u, z = MARKT.z + nz * v - nx * u, p = { x, z }; W.push(p, 1.7); if (hyp(p.x - x, p.z - z) < .01 && !W.parkautos?.um(x, z, 4.2).length && !W.nearRoad(x, z)) return { x, z, a: MARKT.a, bau: 1 }; } return { x: MARKT.x, z: MARKT.z, a: MARKT.a }; };
  const laenge = (a, b, wie) => W.route(W.nearest(a.x, a.z), W.nearest(b.x, b.z), wie === 'auto' ? W.adj : W.walk)?.len || hyp(a.x - b.x, a.z - b.z) * 1.35, minuten = (a, b, wie) => Math.max(1, Math.round(laenge(a, b, wie) / TEMPO[wie] * TAKT / 60 + (wie === 'auto' ? 1.5 : .5)));

  // ---------- Wegschild
  const sch = el('div', 'sign', $('#hud')); sch.id = 'alWeg'; sch.hidden = true; const sB = el('b', '', sch), sS = el('span', '', sch), sO = el('i', 'ort', sS), sT = el('i', '', sS), sK = el('button', '', sch, 'Weg überspringen'); sK.addEventListener('click', e => { e.stopPropagation(); A.ziel?.ok('sprung'); });
  const wb = el('div', '', $('#hud')); wb.id = 'alWerte'; wb.hidden = true; const bE = el('label', '', wb, 'Energie'), bEi = el('i', '', el('span', '', bE)), bL = el('label', '', wb, 'Laune'), bLi = el('i', '', el('span', '', bL)); const balken = () => { bEi.style.transform = `scaleX(${S.energie / 100})`; bLi.style.transform = `scaleX(${S.laune / 100})`; bE.classList.toggle('knapp', S.energie < 25); };
  // Losgehen: Blick und Rad zeigen die Straße entlang zum Ziel. Sonst stünde die Kamera hinter dir in der Hecke
  const losgehen = ort => {
    const c = me.car, rad = c?.type === 'rad', s = c && !rad ? null : strasse(me.x, me.z); if (!s || s.d > 60) return; let a = Math.atan2(s.x - me.x, s.z - me.z);
    if (s.d < 15) { const Z = W.nearest(ort.x, ort.z), l = i => (W.route(i, Z, W.walk)?.len ?? 1e6) + hyp(W.nodes[i].x - s.x, W.nodes[i].z - s.z), k = l(s.j) <= l(s.i) ? 1 : -1, ux = s.dx * k, uz = s.dz * k, q = Math.max(.7, s.w / 2 - .9); a = Math.atan2(ux, uz);
      if (rad) for (const v of [0, 4, -4, 8, -8, 12]) { const p = { x: s.x - uz * q + ux * v, z: s.z + ux * q + uz * v }, o = { ...p }; W.push(p, .5); if (hyp(p.x - o.x, p.z - o.z) < .3 && !cars.some(w => w !== c && hyp(w.x - p.x, w.z - p.z) < 3.6)) { c.x = me.x = p.x; c.z = me.z = p.z; break; } } }
    else { const frei = w => [2.5, 5, 7.5].every(d => { const x = me.x + Math.sin(w) * d, z = me.z + Math.cos(w) * d, p = { x, z }; W.push(p, .5); return hyp(p.x - x, p.z - z) < .05 && !W.parkautos?.um(x, z, 1.9).length; }); a = [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, 3.14].map(q => a + q).find(frei) ?? a; } // vom Parkplatz: nicht direkt vor ein Auto
    if (rad) { c.yaw = a; c.vx = c.vz = 0; } me.yaw = look.yaw = a; look.pitch = .2; X.camReset();
  };
  const weg = async ({ t, n, ort, um, r = 5, durch = 0 }) => {
    if (A.innen) await schwarz(async () => hinaus()); G.state = 'play'; me.fig.visible = !me.car || me.car.type === 'rad'; if (CA) { hWo = ''; } else { losgehen(ort); const q = ort.y ? BAHNHOF : ort; X.ziel({ x: q.x, z: q.z, i: W.nearest(q.x, q.z) }); } A.ziel = { t, n, ort, um, r, durch, lx: me.x, lz: me.z, m: 0 }; hWo = ''; sch.hidden = wb.hidden = false; balken(); text(true); const wie = await verspr(ok => A.ziel.ok = ok), z = A.ziel; A.ziel = null; X.ziel(null); sch.hidden = true; heute.m = (heute.m || 0) + z.m;
    if (wie === 'sprung') await schwarz(async () => { const w = me.car ? me.car.type === 'rad' ? 'rad' : 'auto' : 'fuss'; G.hour += minuten(me, ort, w) / 60; heute.m += laenge(me, ort, w); werte(w === 'fuss' ? -4 : -2); X.aussteigen(); for (const c of cars) if (c.alltag && hyp(c.x - ort.x, c.z - ort.z) > 25) { c.x = ort.x + Math.cos(ort.a || 0) * 2.2; c.z = ort.z - Math.sin(ort.a || 0) * 2.2; c.vx = c.vz = 0; const p = { x: c.x, z: c.z }; W.push(p, .9); c.x = p.x; c.z = p.z; } me.x = ort.x; me.z = ort.z; me.y = ort.y || 0; me.vy = 0; if (ort.y) me.yaw = look.yaw = ort.a; G.fresh = 60; for (let i = 0; i < 6; i++) W.stream(ort.x, ort.z, 420); });
    else if (!durch) X.aussteigen(); me.v = 0; const spaet = um ? Math.round((jetzt() - um) * 60) : 0; return { spaet: Math.max(0, spaet), frueh: Math.max(0, -spaet) };
  };
  // Weg zum Bahnsteig: kurze Ansagen, wo es langgeht
  let hWo = ''; const TREPPE2 = bfWelt(-4.6, -23.2), marke = (x, z, y = 0) => X.ziel({ x, z, y, i: W.nearest(x, z) });
  const halle = () => {
    if (me.car) { if (hyp(me.x - BAHNHOF.x, me.z - BAHNHOF.z) < 11 && Math.abs(me.car.f || 0) < 7) { hWo = 'vor'; X.aussteigen(); tip('Abgestellt. Der Rest geht zu Fuß: rein in die Halle, geradeaus durch den Tunnel.', 5); } return; }
    const v = bfLokal(me.x, me.z)[1], wo = me.y > .6 ? v > -14 ? 'falsch' : 'treppe' : W.bahnhof.drin(me.x, me.z) ? v > -19 ? 'tunnel' : 'unten' : 'vor'; if (wo === hWo || wo === 'vor' && hyp(me.x - BAHNHOF.x, me.z - BAHNHOF.z) > 32) return; hWo = wo;
    if (wo === 'vor') marke(BAHNHOF.x, BAHNHOF.z); else if (wo === 'treppe') marke(GLEIS2.x, GLEIS2.z, GLEIS2.y); else marke(TREPPE2[0], TREPPE2[1]);
    tip({ vor: 'Rein in die Halle und geradeaus durch den Tunnel.', tunnel: 'Geradeaus durch. Die zweite Treppe links geht hoch zu Gleis 2.', unten: 'Hier links die Treppe hoch. Oder rechts der Aufzug.', treppe: 'Hoch zu Gleis 2.', falsch: 'Das ist Gleis 1. Wieder runter und eine Treppe weiter.' }[wo], 4);
  };
  // Campus: erst die passende Treppe, dann die Tür
  const campusWeg = z => { const L = CA.leite(me, z.ort), k = Math.round(L.x) + ',' + Math.round(L.z); z.rest = hyp(L.x - me.x, L.z - me.z) + (L.da ? 0 : hyp(L.x - z.ort.x, L.z - z.ort.z)); if (k !== hWo) { hWo = k; X.ziel({ x: L.x, z: L.z, y: L.y, i: W.nearest(L.x, L.z) }); if (L.t) tip(L.t, 4); } if (L.da && hyp(z.ort.x - me.x, z.ort.z - me.z) < z.r && Math.abs(me.y - (z.ort.y || 0)) < 1.6) z.ok('da'); };
  let txT = 0; const text = sofort => { const z = A.ziel; if (!z || !sofort && (txT -= .1) > 0) return; txT = 1; const d = CA ? z.rest ?? hyp(z.ort.x - me.x, z.ort.z - me.z) : z.ort.y && hyp(BAHNHOF.x - me.x, BAHNHOF.z - me.z) < 40 ? hyp(z.ort.x - me.x, z.ort.z - me.z) : X.strecke() || hyp(z.ort.x - me.x, z.ort.z - me.z), rest = z.um ? Math.round((z.um - jetzt()) * 60) : null; sB.textContent = `${uhrzeit(G.hour)}  ${z.t}`; if (z.ruhe) { sO.textContent = ''; sT.textContent = z.n; sch.classList.remove('spaet'); return; } sO.textContent = z.n + ', '; sT.textContent = `${d > 950 ? komma(d / 1000, 1) + ' km' : Math.round(d / 10) * 10 + ' m'}${rest === null ? '' : rest >= 0 ? ` · noch ${rest} min` : ` · ${-rest} min zu spät`}`; sch.classList.toggle('spaet', rest !== null && rest < 0); };
  const fahrzeug = wie => { for (let i = cars.length - 1; i >= 0; i--) if (cars[i].alltag && cars[i] !== me.car) X.dropCar(cars[i]); S.weg = wie; if (wie === 'auto') { if (X.callCar()) look.yaw = Math.atan2(X.myCar().x - me.x, X.myCar().z - me.z); return; } if (wie !== 'rad') return; const p = { x: me.x, z: me.z }; W.push(p, .5); const c = X.addCar('rad', p.x, p.z, me.yaw, { keep: 1, alltag: 1, color: '#2f5f9e' }); X.enter(c); };

  // ---------- Morgen und Abend im eigenen Zimmer
  const karte = () => A.kt ||= (t => (t.userData.bleibt = 1, t))(bild(640, 640, (g, w) => { g.fillStyle = '#efe9da'; g.fillRect(0, 0, w, w); const s = w / 5200, x0 = -2600, z0 = -2500; g.lineCap = 'round'; W.nodes.forEach((n, i) => { for (const e of W.adj[i]) { if (e.to < i && !e.o) continue; const m = W.nodes[e.to]; g.strokeStyle = e.c <= 1 ? '#c8372d' : e.c === 2 ? '#5a6270' : '#a9a79c'; g.lineWidth = e.c <= 1 ? 3 : e.c === 2 ? 1.3 : .6; g.beginPath(); g.moveTo((n.x - x0) * s, (n.z - z0) * s); g.lineTo((m.x - x0) * s, (m.z - z0) * s); g.stroke(); } }); g.fillStyle = '#14130f'; g.fillRect(0, w - 74, w, 74); g.fillStyle = '#f7c600'; g.textAlign = 'center'; zeile(g, 'DELMENHORST', w / 2, w - 22, 58, w * .9, 700); }));
  const hausblick = () => { const h = A.heimat; return foto(h.fx, h.fz, 4.3, h.a, { neig: -.16, weit: 1.25 }); }, zuHause = async abend => { const b = await hausblick(), Z = zimmer({ blick: b, uhr: jetzt(), karte: karte(), abend, hat: leben.l.moebel }); Z.blick = b; return Z; };
  const kleid = n => { dress(me.fig, { hair: '#2a1d16', skin: '#e9b994', fem: false, style: 'top', ...OUTFIT[n] }); };
  const zahl = v => { const z = Math.min(v, G.cash); X.pay(-z); heute.aus = (heute.aus || 0) + z; };
  const H = () => ({ S, heute, leben, werte, zeitBis, warte, wahl, betreten, kleid, notiz: (n, w) => heute.zeilen.push([n, w]), pay: v => v < 0 ? zahl(-v) : X.pay(v), gelernt: n => { S.gelernt = Math.max(S.gelernt || 0, n); heute.hilfe = Math.max(heute.hilfe || 0, Math.min(2, n)); leben.lerne(n * (leben.l.moebel.tisch ? 13 : 9)); } });
  const phase = (raum, kam, titel) => { ui.auf(titel); betreten(raum, kam); };
  const wahl = L => verspr(ok => ui.knoepfe(L.map((o, i) => ({ k: 'Digit' + (i + 1), ...o, an: () => { snd.click(); ui.knoepfe([]); ok(o); } })), L.length > 4 ? 'zwei' : ''));
  const zeitBis = async (h, s) => { A.takt = { von: G.hour, bis: Math.floor(G.hour / 24) * 24 + h, t: 0, d: s }; await warte(s); };
  async function morgen({ was, um, ort, frei }) {
    const h = A.heimat, min = Object.fromEntries(Object.keys(TEMPO).map(k => [k, ort ? minuten(h, ort, k) : 0])), wk = frei ? 9 : clamp(Math.floor((um - min.rad / 60 - 55 / 60) * 12) / 12, 5, 9); let Z, snooze = 0, wT = 0; heute = { lohn: 0, m: 0, zeilen: [], hilfe: S.gelernt || 0 }; S.gelernt = 0; uhr(wk); werte(0, leben.l.morgenTag === S.tag ? 0 : leben.l.morgen || 0); leben.l.morgenTag = S.tag;
    await schwarz(async () => { X.aussteigen(); Z = await zuHause(false); phase(Z, 'liegt', frei ? 'Samstag' : TAGE[S.tag % 5]); lidS = lidZ = 1; ui.lid(1); }); const wecker = A.wecker = setInterval(() => { if (A.an && !A.halt) for (let i = 0; i < 3; i++) setTimeout(() => A.wecker && snd.ding(), i * 130); }, 900);
    try { for (let auf = 0; !auf;) { lid(snooze ? .55 : .35, 1.4); A.kam = 'wecker'; ui.frage(snooze ? pick(['Neun Minuten waren das nie.', 'Der Wecker hat dich gewarnt.', 'Schon wieder.']) : frei ? 'Samstag. Eigentlich müsstest du gar nichts.' : pick(['Der Wecker meint dich.', 'Draußen ist es schon Alltag.', 'Du hast genau jetzt am besten geschlafen.'])); const o = await wahl([{ t: 'Aufstehen', id: 1, stil: 'gelb' }, { t: 'Noch 9 Minuten', id: 0, aus: snooze > 2 }]); if (o.id) auf = 1; else { snooze++; lid(1, .5); G.hour += .15; werte(3, 1); Z.zeit(G.hour); await warte(.9); } } } finally { clearInterval(wecker); A.wecker = 0; }
    lid(0, .5); Z.decke(true); snd.hush(); A.kam = 'sitzt'; await warte(.9); let Wo; ui.zu(); await schwarz(async () => { Wo = await wohnen(A, H(), { blick: Z.blick, karte: karte(), frei: !!frei, was: frei ? '' : was, um, los: ort && !frei ? um - min.rad / 60 : 0 }); }); A.wohnung = Wo; const w = await Wo.lauf;
    if (!heute.satt) { leben.essen(-8); werte(-8); } if (!w.angezogen) kleid('schlaf'); ui.auf('An der Tür'); Wo.W.nah(true); Wo.W.ich.visible = false; A.kam = 'tuer'; await warte(.3); if (ort) { ui.frage(A.tag==='eigen'?'Wie bist du heute unterwegs?':'Wie kommst du hin?'); const o = await wahl(['rad', 'fuss', 'auto'].map(k => ({ t: WIE[k], s: A.tag==='eigen'?'':`${min[k]} min · an ${uhrzeit(G.hour + min[k] / 60)}`, id: k, stil: k === S.weg ? 'gelb' : '' }))); A.wie = o.id; } else A.wie = 'fuss'; ui.knoepfe([]); snd.door(true); await warte(.55); await vorDieTuer(A.wie); ui.zu(); snd.door(false);
  }
  const vorDieTuer = wie => schwarz(async () => { const h = A.heimat; hinaus(); me.x = h.x; me.z = h.z; me.yaw = look.yaw = h.a; me.v = me.y = me.vy = 0; me.lift = 0; look.pitch = .2; me.fig.visible = true; for (let i = 0; i < 6; i++) W.stream(h.x, h.z, 420); fahrzeug(wie); });
  async function abend() {
    let Wo; await schwarz(async () => { X.aussteigen(); const b = await hausblick(); Wo = await wohnen(A, H(), { blick: b, karte: karte(), abend: true }); }); A.wohnung = Wo; werte(4, 6); ui.sag(pick(['Schuhe aus. Endlich.', 'Es riecht nach Zuhause und Wäsche.', 'Die Tür ist zu. Der Tag kann nicht mehr rein.']), 3); await Wo.lauf; ui.auf('Gute Nacht'); Wo.W.nah(true); Wo.W.ich.visible = false; A.kam = 'bett'; await warte(.5);
    ui.knoepfe([]); ui.frage(''); const h = jetzt(), schlaf = clamp((h < 12 ? 0 : 24 - h) + 6.8 - (h < 12 ? h : 0), 1, 10); heute.schlaf = schlaf; lid(1, 1.6); await warte(1.9); S.naechste = clamp(28 + schlaf * 8.2, 20, 100);
    leben.nacht(heute);
  }
  let lidZ = 0, lidS = 0, lidV = 1; const lid = (z, t) => { lidZ = z; lidV = 1 / t; };

  // ---------- Stationen
  const spielen = async f => { let p; await schwarz(async () => { p = f(); }); return p; };
  const pflaster = p => { S.punkte.push(p); S.punkte = S.punkte.slice(-60); };
  async function schule({ spaet = 0 } = {}) {
    const fach = Object.keys(M.FRAGEN)[S.tag % 5], notiz = (n, w) => heute.zeilen.push([n, w]); let b, kl; heute.spaet = spaet; if (spaet > 1) werte(0, -6); await schwarz(async () => { if (jetzt() < 8.05) uhr(8.08); b = await foto(121, 755.5, 5.6, .74, { neig: -.12, weit: 1.2 }); kl = M.klausur(A, { fach, hilfe: heute.hilfe, blick: b }); });
    if (spaet > 1) ui.sag(`„${spaet} Minuten zu spät. Setz dich, schreib schneller.“`, 3.5); else if (!heute.zaehne) ui.sag('Mia rückt mit dem Stuhl ein Stück weg. Zähne vergessen?', 3.5); A.takt = { von: G.hour, bis: G.hour + 1.45, t: 0, d: 105 }; const k = await kl; pflaster(k.punkte); notiz('Klausur ' + fach, k.punkte + ' P.'); werte(-9, k.punkte > 9 ? 8 : k.punkte < 5 ? -8 : 0); uhr(9.6);
    // Große Pause
    ui.auf('Große Pause'); A.kam = 'rund'; ui.frage('20 Minuten. Was machst du?'); const o = await wahl([{ t: 'Körbe werfen', s: 'auf dem Schulplatz', id: 'korb', stil: 'gelb' }, { t: 'Brötchen holen', s: '2 €', id: 'essen' }, { t: 'Kopf auf den Tisch', s: 'Energie', id: 'ruhe' }]); ui.zu();
    if (o.id === 'korb' && W.koerbe?.length) { const K = W.koerbe.slice().sort((a, c) => hyp(a.x - 59, a.z - 627) - hyp(c.x - 59, c.z - 627))[0]; await schwarz(async () => { hinaus(); me.fig.visible = true; me.x = K.x + K.nx * 5; me.z = K.z + K.nz * 5; for (let i = 0; i < 6; i++) W.stream(me.x, me.z, 420); await kurz(350); }); const r = await M.korbwurf(A, { korb: K }); notiz('Korbwurf', r.punkte + ' P.'); werte(-4, 5 + r.punkte * .6); } else if (o.id === 'essen') { zahl(2); werte(16, 4); tip('Käsebrötchen. Der Käse schwitzt mit dir.', 3); } else werte(12, 1); uhr(10);
    const t = await spielen(() => M.titration(A, { blick: b })); pflaster(t.punkte); notiz('Titration', t.punkte + ' P.'); werte(-7, t.punkte > 9 ? 6 : 0); b.dispose(); uhr(13.17); await schwarz(async () => { hinaus(); me.x = SCHULE.x; me.z = SCHULE.z; me.yaw = look.yaw = SCHULE.a; me.fig.visible = true; for (let i = 0; i < 6; i++) W.stream(me.x, me.z, 420); fahrzeug(A.wie); }); snd.jingle(true); msg('Schulschluss', 'Um 14:30 beginnt deine Schicht.', 3);
  }
  async function schicht({ spaet = 0 } = {}) {
    let b, p, kasse; await schwarz(async () => { if (jetzt() < 14.5) uhr(14.5); b = await foto(MARKT.vx, MARKT.vz, 2.1, MARKT.a, { neig: -.02, weit: 1.25 }); kasse = S.schichten % 3 === 2; p = kasse ? M.kassendienst(A, { blick: b, kunden: 4 }) : einraeumen(A, {}); if (kasse) ui.sag('Schichtleitung: „Kevin ist krank. Du machst Kasse 3.“', 3.4); }); if (spaet > 1) ui.sag(`Schichtleitung: „${spaet} Minuten. Die ziehe ich dir ab.“`, 3.5); A.takt = { von: G.hour, bis: G.hour + 2, t: 0, d: 130 }; const k = await p; werte(-10, k.punkte > 9 ? 6 : -2); b.dispose(); uhr(16.7 + spaet / 60);
    await schwarz(async () => { hinaus(); me.x = MARKT.x; me.z = MARKT.z; me.yaw = look.yaw = MARKT.a; me.fig.visible = true; for (let i = 0; i < 6; i++) W.stream(me.x, me.z, 420); }); const w = await M.wagen(A, { ort: MARKT, dach: dach() }); werte(-8, w.punkte > 9 ? 5 : 0); const std = 3.5 - spaet / 60, l = Math.max(0, std * LOHN); heute.lohn += l; heute.trink = (heute.trink || 0) + k.trink + (w.euro || 0); S.schichten++; heute.zeilen.push([kasse ? 'EDELKA, Kasse' : 'EDELKA, Regale', k.punkte + ' P.'], ['Einkaufswagen', w.punkte + ' P.']); X.pay(l + k.trink + (w.euro || 0)); uhr(18); fahrzeug(A.wie); msg('Feierabend', `${komma(std, 1)} Stunden, ${euro(l)}`, 3.5);
  }
  const notiz = (n, w) => heute.zeilen.push([n, w]), draussen = o => { hinaus(); me.fig.visible = true; me.x = o.x; me.z = o.z; me.y = o.y || 0; me.vy = me.v = 0; me.yaw = look.yaw = o.a || 0; look.pitch = .2; for (let i = 0; i < 6; i++) W.stream(me.x, me.z, 420); };
  const beutel = teil(q => { q.box(0, -.34, 0, .3, .32, .15, '#c9a273', { r: .012 }); q.box(0, -.2, .077, .2, .1, .004, '#12418c', { r: 0 }); q.ball(-.07, -.01, 0, .05, '#c42c26'); q.box(.06, -.05, .01, .07, .13, .05, '#f4f6f7'); q.stab([-.06, -.02, -.05], [0, .1, 0], .006, '#8a6440'); q.stab([.06, -.02, -.05], [0, .1, 0], .006, '#8a6440'); }), tuete = () => { const an = leben.l.tasche.length > 0 && !me.car; if (an && !beutel.parent) me.fig.userData.E[0].add(beutel), beutel.position.set(0, -.3, 0); beutel.visible = an; };
  // Einkaufen: rein in den Laden, raus mit einer Tüte. Die Sachen sind erst zu Hause im Kühlschrank
  const FAKTOR = { OLDI: .9, LIEDL: .9, PFENNY: .88, BRUTTO: .9, Feinkost: 1.35, 'Tante Emma': 1.15, 'Obst &': 1.1 }, faktor = n => Object.entries(FAKTOR).find(([k]) => n.startsWith(k))?.[1] || 1;
  async function markt_(q, arbeit = false) { let L; const farben = q.c?.map(c => '#' + c); await schwarz(async () => { L = await reingehen(A, H(), { name: q.n, farben, faktor: faktor(q.n), arbeit }); }); A.laden = L; const e = await L.lauf; A.laden = null; if (e.gekauft.length) { leben.l.tasche.push(...e.gekauft); notiz('Einkauf', '−' + euro(e.summe)); G.hour += .15; tuete(); } return e; }
  const moebel = async q => { let p; await schwarz(async () => { p = einrichten(A, H(), { name: q.n, art: q.k, karte: karte() }); }); return p; }, MOEBEL = W.laeden.list.filter(q => q.k === 'furniture').sort((a, b) => hyp(a.x - BAHNHOF.x, a.z - BAHNHOF.z) - hyp(b.x - BAHNHOF.x, b.z - BAHNHOF.z))[0];
  // Zug von Gleis 2 nach Bremen: warten, einsteigen, Fahrkarte suchen
  async function zugHin() {
    const zug = X.zug2(), platz = await einsteigen(A, { zug }); werte(platz === 2 ? 4 : 0, platz === 2 ? 5 : platz ? 0 : -4); let f; await schwarz(async () => { f = fahrt(A, { zug, platz: platz === 2, hin: true, schwarz }); await kurz(260); }); const k = await f; if (k.ok) werte(0, 4); else { zahl(7); werte(0, -6); } notiz('Fahrkarte', k.ok ? 'gefunden' : '7 € nachgereicht'); return k;
  }
  async function zugRueck() {
    const T = X.train(); let f; await schwarz(async () => { hinaus(); T.dir = -1; T.s = T.st + 150; T.v = 12; f = fahrt(A, { zug: T, platz: 1, hin: false, schwarz }); await kurz(260); }); const k = await f; await schwarz(async () => { k.aufraeumen(); Object.assign(T, { wait: 14, done: 1, v: 0, seite: steigSeite(T), auf: 1 }); draussen(GLEIS3); });
  }
  // ---------- Uni-Tag: Hinfahrt und Rückfahrt in Delmenhorst, dazwischen der Campus als eigene Karte
  const CA = KARTE.id === 'uni' ? W.bahnhof : null, O = CA?.ort, HU = KARTE.id === 'huchting' ? W.bahnhof : null, ein = HU && einkauf(X, HU);
  const fisch = async () => { let b, p; await schwarz(async () => { b = await foto(HALT.x, HALT.z, 1.7, HALT.a, { neig: .02, weit: 1.2 }); p = moewenalarm(A, { blick: b }); }); const e = await p; b.dispose(); return e; }, HALT = { x: 7549, z: 171, a: Math.PI + .27 };
  async function hinfahrt({ spaet = 0 } = {}) { if (spaet > 1) { heute.spaet = spaet; tip('Dein Zug ist weg. Der nächste behauptet, gleich zu kommen.', 4); } await zugHin(); ui.schwarz(true); await kurz(380); uhr(9.92 + Math.min(1, spaet / 60)); }
  async function campusAn() { let f; await schwarz(async () => { hinaus(); f = ankommen(A, { tram: CA.tram, steig: CA.steigAn, wert: 'Universität/Zentralbereich', sag: '„Nächster Halt: Universität/Zentralbereich. Bitte alle aussteigen, die noch schreiben müssen.“' }); await kurz(260); }); await f; await schwarz(async () => draussen(O.an)); G.hour += .06; msg('Uni Bremen', 'Vorlesung um 10:15 in der Keksdose.', 3.6); }
  async function vorlesen({ spaet = 0 } = {}) { let b, p; if (spaet > 1) heute.spaet = (heute.spaet || 0) + spaet; await schwarz(async () => { if (jetzt() < 10.25) uhr(10.25); b = await foto(15070, -6403.5, 9.4, -2.05, { neig: -.1, weit: 1.2 }); p = M.vorlesung(A, { blick: b }); }); if (spaet > 1) ui.sag('Die Tür quietscht. 180 Leute wissen jetzt, wie du aussiehst.', 3.6); A.takt = { von: G.hour, bis: G.hour + 1.5, t: 0, d: 90 }; const v = await p; pflaster(v.punkte); notiz('Vorlesung Mikro', v.punkte + ' P.'); werte(-9, v.punkte > 9 ? 7 : -1); await schwarz(async () => draussen(O.keks)); b.dispose(); if (jetzt() < 11.75) uhr(11.75); }
  async function mensa() { let b, p; await schwarz(async () => { b = await foto(14833, -6428.5, 9.6, -.35, { neig: -.16, weit: 1.25 }); p = mensaSpiel(A, { blick: b }); }); const m = await p; zahl(m.preis); leben.essen(Math.round(m.satt*50)); werte(4 + m.satt * 22, m.punkte * .7 - 2); notiz('Mensa', Math.round(m.satt * 100) + ' % satt'); await schwarz(async () => draussen(O.mensa)); b.dispose(); uhr(Math.max(jetzt(), 12.9)); }
  async function nachmittag() {
    ui.auf('Nach dem Essen'); document.body.classList.add('al-spielt'); ui.frage('Das Seminar um eins fällt aus. Und jetzt?'); const o = await wahl([{ t: 'In die Bibliothek', s: 'Karteikarten', id: 'bib', stil: 'gelb' }, { t: 'Zum Fallturm', s: 'Versuch fallen lassen', id: 'turm' }, { t: 'Auf die Wiese', s: 'Energie', id: 'wiese' }]); document.body.classList.remove('al-spielt'); ui.zu();
    if (o.id === 'bib') { await weg({ t: 'Lernen', n: 'Bibliothek', ort: O.bib, r: 3.5 }); await bib(); }
    else if (o.id === 'turm') { await weg({ t: 'Zum Fallturm', n: 'Fallturm', ort: O.turm, r: 6 }); const e = await spielen(() => fallturm(A)); pflaster(e.punkte); notiz('Fallturm', e.punkte + ' P.'); werte(-5, 4 + e.punkte * .6); await schwarz(async () => draussen(O.turm)); }
    else { await weg({ t: 'Hinlegen', n: 'Wiese am Mensasee', ort: O.wiese, r: 7 }); ui.auf('Auf der Wiese'); await zeitBis(15.1, 2.4); werte(14, 9); ui.treffer('Zwei Stunden Wolken. Eine davon verstanden.', true); await warte(1.2); ui.zu(); }
    if (jetzt() < 15.1) uhr(15.1);
  }
  async function bib() { let b, p; await schwarz(async () => { b = await foto(14987.6, -6431.5, 11.5, -.4636, { neig: -.16, weit: 1.25 }); p = lernen(A, { blick: b }); }); A.takt = null; const l = await p; S.gelernt = l.gelernt > 5 ? 3 : l.gelernt > 2 ? 2 : 1; pflaster(l.punkte); leben.lerne(l.gelernt * 8); notiz('Bibliothek, ' + l.fach, `${l.gelernt} von 7, ${leben.l.wissen} % gelernt`); werte(-7, l.punkte > 9 ? 6 : 0); await schwarz(async () => draussen(O.bib)); b.dispose(); }
  async function campusAb() { me.fig.visible = true; await abfahren(A, { tram: CA.tram, steig: CA.steigAb, wert: 'Richtung Hauptbahnhof', blick: [14921.4, 7.3, -6452.6], schwarz }); ui.schwarz(true); await kurz(380); uhr(Math.max(jetzt() + .3, 15.7)); }
  async function rueckfahrt() { await zugRueck(); uhr(Math.max(16.2, Math.min(16.7, jetzt() + .25))); msg('Delmenhorst', 'Um 17 Uhr beginnt deine Schicht am Grill.', 3); }
  async function grill({ spaet = 0 } = {}) { let b, p; await schwarz(async () => { if (jetzt() < 17) uhr(17); b = await foto(BURGER.vx, BURGER.vz, 2, BURGER.a, { neig: -.02 }); p = M.burgerschicht(A, { blick: b, name: 'BÜRGERMEISTER' }); }); A.takt = { von: G.hour, bis: G.hour + 3.4, t: 0, d: 95 }; const k = await p; b.dispose(); const std = 3.5 - spaet / 60, l = Math.max(0, std * LOHN); heute.lohn += l; heute.trink = (heute.trink || 0) + k.trink; S.schichten++; heute.zeilen.push(['BÜRGERMEISTER', k.punkte + ' P.']); X.pay(l + k.trink); werte(-13, k.punkte > 9 ? 7 : -2); uhr(20.6); await schwarz(async () => { hinaus(); me.x = BURGER.x; me.z = BURGER.z; me.yaw = look.yaw = BURGER.a; me.fig.visible = true; for (let i = 0; i < 6; i++) W.stream(me.x, me.z, 420); }); fahrzeug(A.wie); msg('Feierabend', `${komma(std, 1)} Stunden, ${euro(l)}`, 3.5); }
  async function brot() { leben.essen(28); zahl(3); werte(15, 6); snd.gulp(); heute.zeilen.push(['Franzbrötchen', '3 €']); msg('Franzbrötchen', 'Eins für jetzt, eins für gleich. Beide jetzt.', 3); }
  // ---------- Freizeit: Orte, die es gibt, mit je einem Spiel
  const bei = (n, x, z) => { const q = laden(n, { x, z }); if (q && hyp(q.x - x, q.z - z) < 120) return vor(q, 2); const k = W.nodes[W.nearest(x, z)], p = { x: k.x, z: k.z, a: Math.atan2(x - k.x, z - k.z) }; W.push(p, .5); return p; };
  const FREI = { bowling: { n: 'Bowling', s: 'Jute-Kugel, 8 €', p: 8, ort: () => bei('Da Delmo II', 20.8, -608.6), f: () => bowling(A) }, darts: { n: 'Darts', s: 'Kneipe Noch Eins', p: 3, ort: () => bei('Noch Eins', -27, 163), f: () => darts(A) }, elfer: { n: 'Elfmeterschießen', s: 'im Stadion', p: 0, r: 14, ort: () => bei('', TOR.x - 6, TOR.z), f: () => elfmeter(A) }, bombe: { n: 'Arschbombe', s: 'Graftige Therme, 5 €', p: 5, ort: () => bei('', -592, 470), f: () => arschbombe(A) }, graft: { n: 'In die Graft', s: 'Rudern, Angeln, Bank', p: 0, r: 7, ort: () => GRAFT, f: null }, markt: { n: 'Einkaufen', s: 'EDELKA, der Kühlschrank ruft', p: 0, r: 4, ort: () => MARKT, m: 1 }, ...(MOEBEL ? { moebel: { n: 'Möbel kaufen', s: MOEBEL.n + ', für dein Zimmer', p: 0, r: 4, ort: () => vor(MOEBEL, 2), mo: 1 } } : {}) };
  async function ausflug({ max = 3, kopf = 'Und jetzt?' } = {}) {
    const da = new Set(); for (let i = 0; i < max; i++) {
      ui.auf('Freizeit'); document.body.classList.add('al-spielt'); ui.frage(i ? jetzt() > 19 ? 'Es wird dunkel. Noch was?' : 'Noch was?' : kopf); const o = await wahl([...Object.entries(FREI).filter(([k,q]) => !da.has(k) && q.p<=G.cash).map(([k, q]) => ({ t: q.n, s: q.s, id: k })), { t: 'Nach Hause', stil: 'gelb breit', k: 'Enter' }]); document.body.classList.remove('al-spielt'); ui.zu(); if (!o.id) return; const q = FREI[o.id], ort = q.ort(); da.add(o.id); if (!me.car && A.wie !== 'fuss') fahrzeug(A.wie); await weg({ t: q.n, n: q.s.split(',')[0], ort, r: q.r || 6 });
      if (q.m || q.mo) { q.m ? await markt_(EDELKA) : await moebel(MOEBEL); await schwarz(async () => { draussen(ort); fahrzeug(A.wie); }); continue; } if (!q.f) { await graft(); continue; } zahl(q.p); const e = await spielen(q.f); werte(-6, 5 + e.punkte * .8); heute.zeilen.push([q.n, e.punkte + ' P.']); G.hour += .8; await schwarz(async () => { if (A.innen) hinaus(); me.fig.visible = true; me.x = ort.x; me.z = ort.z; me.y = 0; me.yaw = look.yaw = ort.a || 0; for (let k = 0; k < 6; k++) W.stream(me.x, me.z, 420); fahrzeug(A.wie); });
    }
  }
  // Nach der Schicht: direkt heim oder noch auf eine Runde
  const heimweg = async () => { if (jetzt() < 21.3) await ausflug({ max: 1, kopf: 'Feierabend. Noch was unternehmen?' }); if (!me.car && A.wie !== 'fuss') fahrzeug(A.wie); return weg({ t: 'Nach Hause', n: 'Zuhause', ort: A.heimat }); };
  async function graft() { ui.auf('In der Graft'); document.body.classList.add('al-spielt'); const o = await wahl([{ t: 'Rudern', id: 'boot', stil: 'gelb' }, { t: 'Angeln', id: 'angeln' }, { t: 'Auf die Bank', id: 'bank' }]); document.body.classList.remove('al-spielt'); ui.zu(); X.ruhe.TUN[o.id](); await warte(1); A.ziel = null; sch.hidden = false; sK.textContent = 'Genug entspannt'; const t0 = G.t; await verspr(ok => { A.ziel = { t: 'Zeit für dich', n: 'So lange du willst', ort: { x: 1e5, z: 0 }, r: 0, m: 0, lx: me.x, lz: me.z, ok, ruhe: 1 }; }); A.ziel = null; sch.hidden = true; sK.textContent = 'Weg überspringen'; X.ruhe.ende(true); werte(10, clamp(6 + (G.t - t0) / 6, 6, 26)); heute.zeilen.push(['Graft', Math.max(1, Math.round((G.t - t0) / 60)) + ' min']); if (jetzt() < 17) uhr(17); me.fig.visible = true; }

  // ---------- Samstag in Huchting: über die Landesgrenze ins Roland-Center
  const los = () => { if (!me.car && A.wie !== 'fuss') fahrzeug(A.wie); };
  async function einkaufen() { await weg({ t: 'Rein ins Center', n: 'Information', ort: HU.oma, r: 3 }); const e = await verspr(ok => ein.start().then(ok)); if (e.geld) { X.pay(e.geld); heute.trink = (heute.trink || 0) + e.geld; } notiz('Einkaufszettel', `${e.da} von 4`); werte(-6, 3 + e.punkte * .6); G.hour += .4; }
  async function essen() { const o = HU.ort.fisch; await weg({ t: 'Hunger', n: 'NORDPFÜTZE', ort: o, r: 3 }); zahl(4); const e = await fisch(); notiz('Fischbrötchen', e.punkte + ' P.'); werte(4 + e.punkte, e.punkte * .6 - 1); await schwarz(async () => draussen(o)); G.hour += .3; }
  async function nochwas() {
    ui.auf('Nach dem Essen'); document.body.classList.add('al-spielt'); ui.frage('Der Samstag ist noch lang.'); const o = await wahl([{ t: 'Ins Hallenbad', s: 'Arschbombe, 5 €', id: 'bad', stil: 'gelb' }, { t: 'An den Sodenmattsee', s: 'Bank, Enten, Ruhe', id: 'see' }, { t: 'Heim', s: 'reicht für heute', id: '' }]); document.body.classList.remove('al-spielt'); ui.zu(); if (!o.id) return; los();
    if (o.id === 'bad') { const b = HU.ort.bad; await weg({ t: 'Schwimmen', n: 'Hallenbad Huchting', ort: b, r: 6 }); zahl(5); const e = await spielen(() => arschbombe(A)); notiz('Arschbombe', e.punkte + ' P.'); werte(-6, 5 + e.punkte * .8); await schwarz(async () => draussen(b)); G.hour += .9; }
    else { const p = bei('', 6560, 330); await weg({ t: 'An den See', n: 'Sodenmattsee', ort: p, r: 8 }); ui.auf('Am Sodenmattsee'); await zeitBis(jetzt() + 1.2, 2.6); werte(15, 10); ui.treffer('Drei Enten gezählt. Eine davon zweimal.', true); await warte(1.2); ui.zu(); notiz('Sodenmattsee', 'Ruhe'); }
  }

  // Prüfung am fünften Tag: dieselbe Klausur wie in der Schule, Hilfe gibt es nur für das, was du gelernt hast
  async function pruefung() {
    const l = leben.l, fach = Object.keys(M.FRAGEN)[(S.tag / 5 | 0) % 5]; let b, kl; await schwarz(async () => { b = await foto(121, 755.5, 5.6, .74, { neig: -.12, weit: 1.2 }); kl = M.klausur(A, { fach, hilfe: l.wissen > 66 ? 2 : l.wissen > 33 ? 1 : 0, blick: b }); }); ui.sag(l.wissen > 66 ? 'Du hast gelernt. Das merkt man daran, dass du ruhig atmest.' : l.wissen > 33 ? 'Die Hälfte weißt du. Leider kommt die andere Hälfte dran.' : 'Du liest die erste Frage. Dann die Uhr. Dann wieder die Frage.', 3.6); const k = await kl, p = Math.min(15, Math.round(k.punkte * .75 + l.wissen * .0375)); b.dispose(); l.geprueft = S.tag; l.wissen = Math.round(l.wissen * .3); pflaster(p); notiz('Prüfung ' + fach, p + ' P.'); if (p >= 5) { l.bestanden = (l.bestanden || 0) + 1; werte(-8, 12); if (l.bestanden % 4 === 0) { X.pay(150); notiz('Bücherstipendium', '+150,00 €'); } } else werte(-8, -14); G.hour += 1.5; await schwarz(async () => { draussen(SCHULE); fahrzeug(A.wie); }); msg(p >= 5 ? 'Bestanden' : 'Durchgefallen', p >= 5 ? `${p} Punkte. ${l.bestanden % 4 ? `Noch ${4 - l.bestanden % 4} bis zum Bücherstipendium.` : '150 € Bücherstipendium.'}` : `${p} Punkte. In fünf Tagen noch mal.`, 4); }

  // ---------- Die Tage
  // Jeder Zeitblock hat einen eigenen Speicherpunkt wie ein Abschnitt des Uni-Tags.
  async function zeitblock(){
    if(heute.heim || jetzt()>=22)return;
    const gemacht=heute.plan??=[];
    const opt=[];
    function angebot(id,t,s,preis=0){
      if(!gemacht.includes(id)&&G.cash>=preis)opt.push({id,t,s});
    }
    if(jetzt()<15)angebot('arbeit','Spätschicht','EDELKA · 14.30 bis 18 Uhr');
    if(leben.pruefungIn()===0&&leben.l.geprueft!==S.tag&&jetzt()<16)angebot('pruefung','Prüfung schreiben','Max-Planck · '+leben.l.wissen+' % gelernt');
    angebot('markt','Einkaufen','EDELKA · Küche: '+lagerText(S),1);
    angebot('brot','Zum Bäcker','Franzbrötchen · 3 €',3);
    angebot('treffen','Freizeit','Sport, Darts oder Graft');
    if(essbar(S).length)angebot('pause','Brotzeit','aus dem Rucksack');
    opt.push({id:'heim',t:'Nach Hause',s:'Feierabend ab 18 Uhr',stil:'gelb'});
    ui.auf('Mein Tag · '+G.cash.toFixed(2).replace('.',',')+' €');
    document.body.classList.add('al-spielt');
    ui.frage(leben.status());
    const {id}=await wahl(opt);
    document.body.classList.remove('al-spielt');ui.zu();
    if(id==='heim'){heute.heim=true;return}
    if(id==='pause'){
      leben.snack(H());G.hour+=.25;snd.gulp();
    }else if(id==='treffen'){
      await ausflug({max:1,kopf:'Worauf hast du Lust?'});
      leben.essen(-9);
    }else{
      const arbeit=id==='arbeit',ort=id==='brot'?baecker():id==='pruefung'?SCHULE:MARKT;
      if(!me.car && A.wie!=='fuss')fahrzeug(A.wie);
      const ankunft=await weg({t:opt.find(o=>o.id===id).t,n:id==='brot'?ort.n:id==='pruefung'?'Max-Planck-Gymnasium':'EDELKA',ort,um:arbeit?14.5:undefined});
      if(arbeit){
        await schicht(ankunft);leben.essen(-28);
      }else if(id==='markt'){
        await markt_(EDELKA);await schwarz(async()=>{draussen(ort);fahrzeug(A.wie)});
      }else if(id==='pruefung'){
        await pruefung();
      }else if(G.cash>=3){await brot();G.hour+=.25}
    }
    gemacht.push(id);
  }
  const TAG = {
    eigen:{n:'Mein Tag',t:'Du planst selbst. Geld verdienen, einkaufen, rausgehen oder zu Hause bleiben.',
      rad:[1,2,3,4,5],s:[()=>morgen({frei:1,ort:MARKT}),zeitblock,zeitblock,zeitblock,zeitblock,
        async()=>{
          if(hyp(me.x-A.heimat.x,me.z-A.heimat.z)>5){
            if(!me.car&&A.wie!=='fuss')fahrzeug(A.wie);
            await weg({t:'Heimweg',n:'Zuhause',ort:A.heimat});
          }
          if(jetzt()<18){uhr(18);notiz('Freie Zeit','Bis 18 Uhr entspannt');werte(6,4)}
        },abend]},

    schule: { n: 'Schule und EDELKA', t: 'Aufstehen, Max-Planck, Klausur, Regale einräumen, nach Hause.', wo: () => MARKT, s: [() => morgen({ was: 'Schule', um: 8, ort: SCHULE }), async () => A.an_ = await weg({ t: 'Zur Schule', n: 'Max-Planck-Gymnasium', ort: SCHULE, um: 8, r: 6 }), () => schule(A.an_ || {}), async () => A.an_ = await weg({ t: 'Zur Schicht', n: 'EDELKA', ort: MARKT, um: 14.5 }), () => schicht(A.an_ || {}), heimweg, abend] },
    uni: { n: 'Uni und Burger', t: 'Gleis 2, Linie 6, Vorlesung, Mensa, Bibliothek auf dem echten Campus, Spätschicht am Grill.', karte: i => i > 2 && i < 11 ? 'uni' : 'delmenhorst', rad: [1, 12], s: [() => morgen({ was: 'Zug', um: 9.5, ort: BAHNHOF }), async () => A.an_ = await weg({ t: 'Zum Zug', n: 'Gleis 2', ort: GLEIS2, um: 9.5, r: 9 }), () => hinfahrt(A.an_ || {}),
      campusAn, async () => A.an_ = await weg({ t: 'Zur Vorlesung', n: 'Keksdose', ort: O.keks, um: 10.25, r: 3.5 }), () => vorlesen(A.an_ || {}), () => weg({ t: 'Mittagessen', n: 'Mensa', ort: O.mensa, r: 3.5 }), mensa, nachmittag, () => weg({ t: 'Zur Haltestelle', n: 'Linie 6', ort: O.ab, r: 5 }), campusAb,
      rueckfahrt, async () => A.an_ = await weg({ t: 'Zur Schicht', n: 'BÜRGERMEISTER', ort: BURGER, um: 17 }), () => grill(A.an_ || {}), heimweg, abend] },
    huchting: { n: 'Samstag in Huchting', t: 'Über die Landesgrenze ins Roland-Center: Einkaufszettel, Fischbrötchen gegen Möwe, Hallenbad.', auto: 1, karte: i => i > 1 && i < 7 ? 'huchting' : 'delmenhorst', rad: [1, 2, 7], s: [() => morgen({ frei: 1, ort: UEBER.hin }), () => weg({ t: 'Nach Huchting', n: 'Huchtinger Heerstraße', ort: UEBER.hin, r: 40, durch: 1 }),
      () => weg({ t: 'Zum Roland-Center', n: 'Parkplatz', ort: HU.ort.park, r: 14 }), einkaufen, essen, nochwas, async () => { los(); await weg({ t: 'Zurück nach Delmenhorst', n: 'Huchtinger Heerstraße', ort: UEBER.her, r: 40, durch: 1 }); }, () => weg({ t: 'Nach Hause', n: 'Zuhause', ort: A.heimat }), abend] },
    frei: { n: 'Freier Tag', t: 'Ausschlafen, Bäcker, dann Bowling, Darts, Elfmeter, Therme oder Graft.', s: [() => morgen({ frei: 1, ort: baecker() }), () => weg({ t: 'Zum Bäcker', n: baecker().n, ort: baecker() }), brot, () => ausflug({ max: 4, kopf: 'Freier Tag. Was machst du?' }), async () => { if (!me.car && A.wie !== 'fuss') fahrzeug(A.wie); }, () => weg({ t: 'Nach Hause', n: 'Zuhause', ort: A.heimat }), abend] }
  };
  const baecker = () => { if (A.bk && A.bkH === A.heimat) return A.bk; A.bkH = A.heimat; const q = W.laeden.list.filter(q => q.k === 'bakery').sort((a, b) => hyp(a.x - A.heimat.x, a.z - A.heimat.z) - hyp(b.x - A.heimat.x, b.z - A.heimat.z))[0]; return A.bk = q ? { ...vor(q, 2), n: q.n } : { ...GRAFT, n: 'Kiosk' }; };
  // Welche Stadt braucht dieser Abschnitt? Wechsel heißt: sichern, Seite neu laden, dort weiterspielen
  const karteVon = (id, i) => TAG[id].karte?.(i) || 'delmenhorst', umsteigen = async (k, id) => { ui.schwarz(true); K.stille(); await kurz(420); reisen(k, TAG[id].auto ? 'auto' : 'bahn', { alltag: 1 }); await new Promise(() => { }); };
  if (S.stand && !S.stand.v) { if (S.stand.id === 'uni' && S.stand.i > 2) S.stand.i += 9; S.stand.v = 2; } // Spielstände von vor dem Campus
  // Nach der Grenze: Auto oder Rad steht auf der eigenen Spur, Nase in Fahrtrichtung
  const einsatz = wie => { fahrzeug(wie); const c = wie === 'auto' ? X.myCar() : me.car, s = strasse(me.x, me.z); if (!c || !s) return; const k = (s.dx > 0) === !!HU ? 1 : -1, ux = s.dx * k, uz = s.dz * k, q = wie === 'auto' ? s.w / 4 : Math.max(.7, s.w / 2 - .9); c.x = me.x = s.x - uz * q; c.z = me.z = s.z + ux * q; c.yaw = me.yaw = look.yaw = Math.atan2(ux, uz); c.vx = c.vz = 0; if (me.car !== c) X.enter(c); X.camReset(); };
  async function lauf(id, ab = 0) {
    if (A.an) return; A.an = true; A.tag = id; document.body.classList.add('alltag'); A.heimat = heimat(); X.beginnen(); G.heat = 0; wb.hidden = false; A.wie = S.weg; if (ab) { heute = S.stand?.heute || {}; if (TAG[id].rad ? TAG[id].rad.includes(ab) : ab % 2) TAG[id].auto && ab > 1 ? einsatz(S.weg) : fahrzeug(S.weg); } else S.stand = null;
    try { const s = TAG[id].s; for (let i = ab; i < s.length; i++) { S.stand = i ? { v: 2, id, i, h: jetzt(), heute, p: { k: KARTE.id, x: +me.x.toFixed(1), z: +me.z.toFixed(1), y: me.y > 3 ? me.y : 0 } } : null; sichern(); if (karteVon(id, i) !== KARTE.id) await umsteigen(karteVon(id, i), id); await s[i](); } S.stand = null; S.tag++; S.km += (heute.m || 0) / 1000; S.energie = S.naechste || 70; const n = await kassenbon(id); sichern(); raus(); if (n === 'weiter') setTimeout(() => lauf(id), 60); else if (n === 'wahl') setTimeout(waehlen, 60); }
    catch (e) { if (!(e instanceof Schluss)) console.error(e); raus(); }
  }
  // Vor jedem Weg wird gesichert, ohne Zuhause-Koordinaten in Spielstand-Kopien
  const sichern = () => { try { save(); } catch { } };
  const raus = () => { ein?.weg(); for (const e of [...offen]) e(); offen.clear(); uhren.length = 0; A.sp?.weg?.(); if (A.wecker) { clearInterval(A.wecker); A.wecker = 0; } if (A.innen || G.state === 'innen') { hinaus(); const h = A.heimat; if (h && hyp(me.x - h.fx, me.z - h.fz) < 2) { me.x = h.x; me.z = h.z; me.yaw = look.yaw = h.a; } } document.body.classList.remove('al-lauf'); A.tipp = null; A.fertigWohnung = 1; A.an = false; A.sp = A.ziel = A.foto = A.takt = null; hWo = ''; K.stille(); A.halt = false; sch.hidden = wb.hidden = true; X.ziel(null); if (X.ruhe.busy) X.ruhe.ende(true); lidS = lidZ = 0; ui.lid(0); ui.karteZu(); ui.zu(); ui.schwarz(false); document.body.classList.remove('alltag', 'al-innen', 'al-spielt', 'al-steht'); me.fig.visible = !me.car || me.car.type === 'rad'; X.beenden(); };
  const kassenbon = id => ui.karte((e, zu) => { ui.W.hidden = false; ui.lid(0); lidS = lidZ = 0; const c = el('div', 'al-zettel bon', e), d = new Date(), z = (a, b, f) => { const l = el('div', f || '', c); el('span', '', l, a); el('span', '', l, b); }, sch = heute.schlaf || 0; el('h2', '', c, 'DEIN TAG'); el('small', '', c, `Delmenhood · Tag ${S.tag} · ${TAG[id].n}`); el('hr', '', c); for (const [a, b] of heute.zeilen || []) z(a, b); if (heute.spaet > 1) z('Zu spät gekommen', heute.spaet + ' min'); z('Weg heute', komma((heute.m || 0) / 1000, 1) + ' km'); el('hr', '', c); if (heute.lohn) z(`Lohn, ${komma(LOHN)} € je Stunde`, euro(heute.lohn)); if (heute.trink) z('Trinkgeld und Fundeuros', euro(heute.trink)); if (heute.aus) z('Ausgegeben', '−' + euro(heute.aus)); { const q = (heute.lohn || 0) + (heute.trink || 0) - (heute.aus || 0); z('SUMME', (q < 0 ? '−' : '') + euro(Math.abs(q)), 'dick'); } el('hr', '', c); const s = S.punkte; if (s.length) z('Notenschnitt', komma(s.reduce((a, b) => a + b, 0) / s.length, 1) + ' Punkte'); z('Schlaf', komma(sch, 1) + ' Stunden'); z('Laune', Math.round(S.laune) + ' von 100'); el('p', '', c, S.laune > 75 ? 'Guter Tag. Bitte aufbewahren.' : S.laune > 45 ? 'Normaler Tag. Umtausch ausgeschlossen.' : 'Kein Umtausch. Morgen gibt es einen neuen.'); const k = el('div', 'al-reihe', e); knopf(k, 'Nächster Tag', 'gelb', () => zu('weiter')); knopf(k, 'Anderer Alltag', '', () => zu('wahl')); knopf(k, 'Freies Spiel', '', () => zu('frei')); });

  // ---------- Auswahl
  const P = el('section', '', document.body); P.id = 'alWahl'; P.hidden = true; const zuP = () => { P.hidden = true; if (A.warMenue) $('#start').hidden = false; else X.weiter(); };
  function waehlen() {
    P.hidden = false; P.textContent = ''; const D = el('div', '', P); el('h2', '', D, 'Alltag'); el('p', '', D, S.tag ? `Tag ${S.tag + 1}. Notenschnitt ${S.punkte.length ? komma(S.punkte.reduce((a, b) => a + b, 0) / S.punkte.length, 1) + ' Punkte' : 'noch offen'}, ${S.schichten} Schichten, ${komma(S.km, 1)} km.` : 'Ein ganzer Tag in Delmenhorst, in echten Wegen. Keine Polizei, keine Waffen.');
    leben.panel(D);
    const H = el('div', 'al-heim', D); el('h3', '', H, 'Wo wohnst du?'); const h = heimSpeicher(); if (h && !A.neuHeim) { const r = el('div', 'al-reihe', H); el('span', '', r, 'Dein Zuhause ist auf diesem Gerät gespeichert.'); knopf(r, 'Ändern', '', () => { A.neuHeim = 1; waehlen(); }); }
    else { const i = el('input', '', H); i.placeholder = 'Straße und Hausnummer'; i.setAttribute('aria-label', 'Straße und Hausnummer'); i.autocomplete = 'off'; i.spellcheck = false; const L = el('div', 'al-treff', H); el('small', '', H, 'Bleibt nur auf diesem Gerät. Ohne Adresse bekommst du eine zufällige Wohnung in der Nähe der Schule.'); verzeichnis().catch(() => { L.textContent = 'Adressen konnten nicht geladen werden.'; }); const zeig = async () => { await verzeichnis(); L.textContent = ''; const o = suche(i.value); for (const q of o) knopf(L, q.t, '', () => { if (q.nur) { i.value = q.nur + ' '; i.focus(); zeig(); return; } const w = wohne(q.x, q.z, q.s); if (!w) { L.textContent = 'Da finde ich keine Straße in der Nähe.'; return; } X.heimSetzen({ n: 'Zuhause', x: +w.x.toFixed(1), z: +w.z.toFixed(1), a: +w.a.toFixed(2), fx: +w.fx.toFixed(1), fz: +w.fz.toFixed(1), sx: +w.sx.toFixed(2), sz: +w.sz.toFixed(2) }); A.neuHeim = 0; waehlen(); }); if (!o.length && i.value.trim().length > 2) el('span', '', L, 'Nichts gefunden. Schreib die Straße aus.'); }; i.oninput = zeig; }
    const B = el('div', 'al-tage', D); if (S.stand && TAG[S.stand.id]) { const s = S.stand; const b = knopf(B, 'Weiterspielen', 'gelb', () => starte(s.id, s.i), `${TAG[s.id].n}, ${uhrzeit(s.h)} Uhr`); b.classList.add('ganz'); } for (const id in TAG) knopf(B, TAG[id].n, S.stand ? '' : id === 'eigen' ? 'gelb' : '', () => starte(id, 0), TAG[id].t); const z = el('div', 'al-reihe unten', D); knopf(z, 'Zurück', '', zuP);
  }
  const starte = async (id, i) => { P.hidden = true; if (karteVon(id, i) !== KARTE.id) { if (!i) S.stand = { v: 2, id, i: 0, h: 6, heute: {} }; sichern(); reisen(karteVon(id, i), 'bahn', { alltag: 1 }); return; } snd.start(); if (!heimat()) { S.wg = await zufall(); } A.warMenue = 0; X.loslegen(); if (i && S.stand) { const s = S.stand; uhr(s.h); if (s.p && ((s.p.k || 'delmenhorst') === KARTE.id || TAG[id].auto)) { me.x = s.p.x; me.z = s.p.z; me.y = s.p.y || 0; } else { const o = KARTE.id === 'uni' ? O.an : GLEIS3; me.x = o.x; me.z = o.z; me.y = o.y || 0; } me.vy = 0; me.fig.visible = true; for (let k = 0; k < 6; k++) W.stream(me.x, me.z, 420); G.fresh = 60; } lauf(id, i); };
  const oeffnen = menue => { A.warMenue = menue; if (menue) $('#start').hidden = true; waehlen(); };

  // ---------- Pause im Raum
  const halt = () => { if (A.halt || !A.an || ui.enter) return; A.halt = true; snd.pause(true); ui.karte((e, zu) => { const c = el('div', 'al-zettel', e); el('h2', '', c, 'Pause'); el('p', '', c, 'Der Tag wartet.'); const r = el('div', 'al-reihe', c); knopf(r, 'Weiter', 'gelb', () => { A.halt = false; snd.pause(false); zu(); }); knopf(r, 'Alltag beenden', '', () => { snd.pause(false); zu(); raus(); }); }); }; ui.pauseKnopf.addEventListener('click', halt);
  addEventListener('keydown', e => { if (!P.hidden) { if (e.code === 'Escape') { e.stopPropagation(); zuP(); } else if (e.target.tagName !== 'INPUT') e.stopPropagation(); return; } if (!A.an || ui.W.hidden || e.target.tagName === 'INPUT') return; const karteAuf = ui.enter; if (karteAuf) { if (['Enter', 'Space', 'KeyE'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) karteAuf(); } return; } const t = ui.tasten.get(e.code) || (['KeyE', 'Enter'].includes(e.code) ? ui.tasten.get('Space') : null); if (t) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; t.h ? t.h(true) : t.f(); } else if (A.innen && ['Escape', 'KeyP'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); halt(); } }, true);
  addEventListener('keyup', e => { const t = ui.tasten.get(e.code) || (['KeyE', 'Enter'].includes(e.code) ? ui.tasten.get('Space') : null); if (A.an && t?.h) t.h(false); }, true); { let x0 = null, y0 = 0; const STR = new THREE.Raycaster(), ZEI = new THREE.Vector2(); addEventListener('pointerdown', e => { x0 = e.target.id === 'view' ? e.clientX : null; y0 = e.clientY; }, true); addEventListener('pointerup', e => { if (x0 !== null && A.sp?.wisch && !A.sp.aus) A.sp.wisch(e.clientX - x0); if (x0 !== null && Math.hypot(e.clientX - x0, e.clientY - y0) < 14 && e.target.id === 'view' && A.an && !A.halt && !ui.enter) { const t = A.sp && !A.sp.aus ? A.sp.tipp : A.tipp; if (t) { STR.setFromCamera(ZEI.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); t(STR, e); } } x0 = null; }, true); }
  document.addEventListener('visibilitychange', () => { if (document.hidden && A.innen) halt(); });

  // ---------- Schleife
  const tick = dt => { ui.step(dt); if (A.takt) { const t = A.takt; t.t += dt; G.hour = t.von + (t.bis - t.von) * Math.min(1, t.t / t.d); if (t.t >= t.d) A.takt = null; } for (let i = uhren.length - 1; i >= 0; i--) if ((uhren[i].t -= dt) <= 0) { const [u] = uhren.splice(i, 1); u.ok(); } ui.uhr(uhrzeit(G.hour)); if (A.sp && !A.sp.aus) A.sp.step?.(dt); const zu = Math.max(A.sp?.muede || 0, S.energie < 25 && A.sp && !A.sp.aus ? Math.max(0, Math.sin(G.t * .7) * 3.2 - 2.35) * .9 : 0); lidS += clamp((Math.max(lidZ, zu) - lidS), -dt * lidV * 1.2, dt * lidV * 1.2 + (zu ? dt * 3 : 0)); ui.lid(lidS); };
  function innenBild(dt) {
    if (A.halt) dt = 0; const I = A.innen; G.t += dt; if (dt) { tick(dt); if (A.innen !== I) return; if (!A.sp || A.sp.aus) I.step?.(dt); } const g = A.sp, c = I.cam[(g && !g.aus && g.kam) || A.kam] || Object.values(I.cam)[0], hoch = innerHeight > innerWidth, e = 1 - Math.exp(-dt * 4.6); kp.x += (c.p[0] - kp.x) * e; kp.y += (c.p[1] - kp.y) * e; kp.z += (c.p[2] - kp.z) * e; kl.x += (c.l[0] - kl.x) * e; kl.y += (c.l[1] - kl.y) * e; kl.z += (c.l[2] - kl.z) * e; kf += ((hoch ? c.h || Math.min(88, c.f * 1.24) : c.f) - kf) * e; if (g?.wackeln > 0) { wack = g.wackeln; g.wackeln = 0; } wack = Math.max(0, wack - dt * 1.4);
    cam.position.set(kp.x + Math.sin(G.t * .7) * .004 + (R() - .5) * wack * .03, kp.y + Math.sin(G.t * 1.3) * .004 + (R() - .5) * wack * .03, kp.z); cam.up.copy(HOCH); cam.fov = kf; cam.aspect = innerWidth / innerHeight; const quer = !hoch && innerHeight <= 480, off = quer ? 0 : Math.min(.24, (ui.fuss || 0) * (hoch ? .5 : .2)); ui.off += (off - ui.off) * Math.min(1, dt * 6 + (frisch ? 1 : 0)); cam.setViewOffset(innerWidth, innerHeight, quer ? Math.round(innerWidth * .22) : 0, Math.round(innerHeight * ui.off), innerWidth, innerHeight); cam.lookAt(kl); cam.updateMatrixWorld(); if (g && !g.aus) g.nach?.(cam, dt);
    snd.engine(null, 0, false); snd.radio(false, false); snd.traffic([], me, 0, false); snd.rain(0); snd.siren(999); snd.score({ heat: 0, fight: 0, beer: 0, night: 0, park: 0, car: 0, talk: 0, ruhe: 1, leise: .6 });
    fr++; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = frisch > 0 || !touch || fr % 3 === 0; if (frisch) frisch--; optik.render(I.S, () => ren.render(I.S, cam), { sun: HOCH, night: 0, cloud: 1, color: WEISS, t: G.t, hurt: 0, wet: 0, look: 0, spiegel: 0, h: 0 }); ren.shadowMap.autoUpdate = true;
  }
  const rueber = grenze(X, { an: () => A.an || !!ein?.an, schwarz: () => ui.schwarz(true) });
  async function heimabend(){
    if(A.an || S.stand || X.job() || G.heat)return;
    const h=heimat();
    if(!h || hyp(me.x-h.x,me.z-h.z)>=10)return;
    A.an=true;A.tag=null;A.heimat=h;
    heute={lohn:0,m:0,zeilen:[],hilfe:S.gelernt||0};
    document.body.classList.add('alltag');
    G.ruhe=true;
    try{
      await abend();
      S.tag++;S.energie=S.naechste;
      G.hour=(Math.floor(G.hour/24)+(jetzt()>=6.8?1:0))*24+6.8;
      await schwarz(async()=>draussen(h));
      sichern();
      msg('Tag '+(S.tag+1),'Heute · '+leben.wish()[1],4);
    }catch(e){if(!(e instanceof Schluss))console.error(e)}
    finally{if(A.an)raus()}
  }
  const freiLeben=KARTE.id==='delmenhorst'?stadtleben(X,S,leben,{
    active:()=>!A.an && !A.foto,
    home:heimat,find:zufall,enter:heimabend,plan:()=>oeffnen(false),
    grill:BURGER,markt:MARKT,park:GRAFT,schule:SCHULE,moebel:MOEBEL&&vor(MOEBEL,2),
    work:p=>einzeln(p,async()=>{
      const markt=p===MARKT;
      let blick;
      try{
        if(!markt)blick=await foto(p.vx,p.vz,2,p.a,{neig:-.02});
        if(markt){const e=await markt_(EDELKA,true);if(!e.schicht)return}
        const r=await spielen(()=>markt?einraeumen(A,{}):M.burgerschicht(A,{blick,name:'BÜRGERMEISTER'}));
        S.schichten++;leben.essen(-12);werte(-6,3);
        X.pay((markt?5:8)+(r.trink||0));
      }finally{blick?.dispose()}
    })
  }):null;
  // In der Graft gefangen, zu Hause gebraten
  X.ruhe.fisch = () => { leben.l.tasche.push({ w: 'fang', tage: 2 }); tuete(); return true; };
  let tuT = 0;
  function step(dt) { // in der Stadt, nach der normalen Welt
    if ((tuT -= dt) < 0) { tuT = .3; tuete(); }
    freiLeben?.(dt);
    rueber(); ein?.step(dt); if (!A.an) return; if (!A.halt) tick(dt); G.heat = 0; const z = A.ziel; if (!z) return; const d = hyp(me.x - z.lx, me.z - z.lz); if (d < 12) { z.m += d; if (!me.car) werte(-d * .0022); else if (me.car.type === 'rad') werte(-d * .0011); } z.lx = me.x; z.lz = me.z; text(); if (z.ruhe) return; if (CA) return campusWeg(z); if (z.ort.y && (me.car || me.y < z.ort.y - 1 || bfLokal(me.x, me.z)[1] > -14)) return halle(); if (hyp(z.ort.x - me.x, z.ort.z - me.z) < z.r + (me.car ? 4 : 0) && (z.durch || Math.abs(me.car?.f || 0) < 9)) z.ok('da');
  }
  // Freies Spiel: dieselben Spiele direkt an der Tür, ohne Tagesablauf
  const einzeln = async (ort, f, p = 0) => { if (A.an) return; const h0 = G.hour; A.an = true; A.tag = null; document.body.classList.add('alltag'); X.beginnen(); heute = { lohn: 0, m: 0, zeilen: [], hilfe: S.gelernt || 0 }; A.heimat = heimat() || { ...BAHNHOF, fx: 1e6, fz: 1e6 }; A.wie = 'fuss'; try { if (p) zahl(p); await f(); G.hour = h0 + .4; await schwarz(async () => draussen(ort)); } catch (e) { if (!(e instanceof Schluss)) console.error(e); } raus(); sichern(); };
  const grillen = async o => { let b, p; await schwarz(async () => { b = await foto(o.vx, o.vz, 2, o.a, { neig: -.02 }); p = M.burgerschicht(A, { blick: b, name: 'BÜRGERMEISTER' }); }); const k = await p; b.dispose(); X.pay(8 + k.trink); }, raeumen = async () => { const k = await spielen(() => einraeumen(A, {})); X.pay(5 + (k.trink || 0)); };
  const imLaden = (n, x, z) => { const q = laden(n, { x, z }); return q ? vor(q, 2) : null; };
  const TUER = HU ? (() => { const b = imLaden('BÜRGERMEISTER', 7477, -362), L = [{ t: 'Regale einräumen', o: HU.ort.rehwe, f: raeumen }, { t: 'Ins Hallenbad, 5 €', o: HU.ort.bad, r: 5, p: 5, f: () => spielen(() => arschbombe(A)) }]; if (b) L.push({ t: 'Schicht am Grill', o: b, f: () => grillen(b) }); L.push({ t: 'Fischbrötchen, 4 €', o: HU.ort.fisch, r: 2.4, p: 4, f: fisch }, { t: 'Mit der Bahn zur Uni', o: { x: 7519, z: 144.5 }, r: 7, uni: 1 }); return L; })() : CA ? [['In die Mensa', O.mensa, mensa], ['In den Hörsaal', O.keks, () => vorlesen()], ['Lernen', O.bib, bib], ['Fallturm', O.turm, () => spielen(() => fallturm(A))], ['Zum Zug', O.ab, null], ['Zum Zug', O.an, null]].map(([t, o, f]) => ({ t, o, f })) : null; let tuer = TUER;
  const vorOrt = () => { if (me.car || G.state !== 'play') return null; if (ein) { const n = ein.nah(); if (n) return n; if (ein.an) return null; if (ein.beiOma()) return ['Einkaufszettel annehmen', async () => { const e = await ein.start(); if (e.geld) X.pay(e.geld); }]; } if (KARTE.id === 'delmenhorst' && leben.pruefungIn() === 0 && leben.l.geprueft !== S.tag && hyp(SCHULE.x - me.x, SCHULE.z - me.z) < 5) return ['Prüfung schreiben', () => { snd.click(); einzeln(SCHULE, async () => { A.wie = 'fuss'; await pruefung(); }); }]; if (!G.heat && !X.job() && (me.y < 2 || W.laeden.ebenen)) { const q = W.laeden.near(me.x, me.z, 3.3), hier = { x: me.x, z: me.z, y: me.y, a: me.yaw + Math.PI }; if (q?.k === 'supermarket') return ['Reingehen', () => { snd.click(); einzeln(hier, async () => { const e = await markt_(q, true); if (e.schicht) await raeumen(); }); }, q]; if (q && SORTIMENT[q.k] && hyp(q.x - me.x, q.z - me.z) < 2.4) return [q.k === 'florist' ? 'Reingehen' : 'Möbel gucken', () => { snd.click(); einzeln(hier, () => moebel(q)); }, q]; if (q?.k === 'clothes' && hyp(q.x - me.x, q.z - me.z) < 2.2) return ['Anprobieren', () => { snd.click(); einzeln(hier, async () => { let p; await schwarz(async () => { p = anprobe(A, H(), { name: q.n, farben: q.c?.map(c => '#' + c), nr: q.i || 0 }); }); await p; }); }, q]; } tuer ||= [...Object.values(FREI).filter(q => q.f).map(q => ({ t: q.n, o: q.ort(), p: q.p, f: () => spielen(q.f) })), { t: 'Schicht am Grill', o: BURGER, f: () => grillen(BURGER) }, { t: 'Zur Uni', o: GLEIS2, r: 7, uni: 1 }]; const q = tuer.find(q => hyp(q.o.x - me.x, q.o.z - me.z) < (q.r || 3.2) && Math.abs(me.y - (q.o.y || 0)) < 1.6); if (!q || q.uni && X.zug2()?.wait > 0) return null; return [q.t, () => { snd.click(); if (q.f) einzeln(q.o, q.f, q.p); else { save(); reisen(q.uni ? 'uni' : 'delmenhorst', 'bahn'); } }]; };
  { const sn = X.story.nearBy; X.story.nearBy = () => A.an ? ein?.nah() || null : sn() || vorOrt(); } // im Alltag keine Geschäfte
  if(freiLeben){
    const bisher=X.story.nearBy;
    X.story.nearBy=()=>{
      const q=bisher();
      if(q || A.an || me.car || G.state!=='play' || G.heat || X.job() || S.stand)return q;
      const h=heimat();
      return h && hyp(me.x-h.x,me.z-h.z)<5 ? ['Wohnung betreten',heimabend] : null;
    };
  }
  // Startknopf und Pausenmenü
  { const l = $('.launch'); if (l) { const b = el('button', '', l, 'Alltag'); b.id = 'alltagB'; b.onclick = () => oeffnen(true); } const r = $('#pause .row'); if (r) { const b = el('button', '', r, 'Alltag starten'); b.id = 'alltagP'; b.onclick = () => { if (A.an) { X.pauseZu(); raus(); X.weiter(); } else { X.pauseZu(); oeffnen(false); } }; const o = new MutationObserver(() => { b.textContent = A.an ? 'Alltag beenden' : 'Alltag starten'; }); o.observe($('#pause'), { attributes: true, attributeFilter: ['hidden'] }); } }
  if (reise?.wie === 'bahn' && !reise.weiter?.alltag) setTimeout(() => { const b = $('#play'), alt = b.onclick, o = CA ? O.an : GLEIS3; b.textContent = 'Aussteigen'; b.onclick = () => { alt(); me.x = o.x; me.z = o.z; me.y = o.y || 0; me.yaw = look.yaw = o.a || 0; G.fresh = 60; for (let k = 0; k < 6; k++) W.stream(me.x, me.z, 420); }; }, 0);
  if (reise?.weiter?.alltag && S.stand && TAG[S.stand.id]) setTimeout(() => { const b = $('#play'), s = S.stand; b.textContent = s.i ? 'Aussteigen' : 'Aufstehen'; b.onclick = () => { $('#start').hidden = true; starte(s.id, s.i); }; for (const e of document.querySelectorAll('.launch button')) if (e !== b) e.hidden = true; $('.karten.start')?.remove(); if (reise.wie === 'auto') { b.textContent = 'Weiterfahren'; if (document.hidden) document.body.classList.remove('rueber'); else { b.click(); ausblenden(); } } }, 0);
  return { leben, FREI, ausflug, A, S, H, TAG, ein, fisch, karteVon, lauf, raus, oeffnen, waehlen, heimat, wohne, zufall, step, camera, nachBild, bild: innenBild, orte: { SCHULE, MARKT, BAHNHOF, BURGER, GRAFT, GLEIS2, GLEIS3 }, dach, foto, betreten, get an() { return A.an; }, get innen() { return A.innen; }, get steht() { return !!(A.an && (A.foto || A.innen || A.sp?.steht && !A.sp.aus || A.sp?.aus || ui.enter)); }, zeit: () => !A.an ? null : A.takt || A.foto || A.sp ? 0 : TAKT / 80, get still() { return A.an; } };
}
