import * as THREE from 'three';
import { Kit, bild, flaeche, boden, lino, licht, lampe, zeile } from './innen.js';
import { makeFigure, animFigure, dress } from './figur.js';
import { OUTFIT } from './wohnung.js';
import { euro } from './waren.js';
import * as K from './klang.js';

// Klamotten anprobieren: Kabine, Drehung vor dem Spiegel, kaufen oder nicht. Alle Teile, Namen und Preise sind erfunden.
export const TEILE = { kohltour: [29, 'Riecht ab Werk nach Pinkel.'], trainer: [35, 'Sport ist möglich. Nicht Pflicht.'], mantel: [69, 'Damit wirst du gesiezt.'], kegel: [15, 'Zweiter Platz, 1987. Echte Veteranenware.'], pink: [12, 'Fällt auf. Auch nachts.'], strick: [24, 'Kratzt. Aber ehrlich.'], sakko: [79, 'Für Prüfungen, Hochzeiten und den Amtsbesuch.'] };
const ICH = { hair: '#2a1d16', skin: '#e9b994', fem: false, style: 'top' };

export async function anprobe(A, H, { name, farben = ['#23262b', '#f2efe6'], nr = 0 } = {}) {
  const { ui, snd, G } = A, l = H.leben.l, alle = Object.keys(TEILE), hier = [0, 1, 2, 3].map(i => alle[(nr * 3 + i * 2 + (i > 2)) % alle.length]).filter((k, i, a) => a.indexOf(k) === i), S = new THREE.Scene(), g = new THREE.Group(), k = new Kit(); S.add(g); S.background = new THREE.Color('#14171b'); l.kleider ||= {};
  boden(g, lino('#8a7f73', '#6a6058', [3, 3]), 5, 4.4); k.box(0, 0, -1.7, 5, 2.8, .1, '#efe9dc', { r: 0 }); for (const s of [-1, 1]) { k.box(s * 1.05, 0, -.95, .06, 2.2, 1.4, '#c79a64'); for (let i = 0; i < 7; i++) k.box(s * (1.0 - i * .045), .12, -.24 + (i % 2) * .05, .05, 1.96, .05, i % 2 ? farben[0] : '#7a2f33', { r: .02 }); } k.stab([-1.1, 2.12, -.24], [1.1, 2.12, -.24], .016, '#8d9399', { mat: 'metall' }); k.box(0, .22, -1.63, 1.0, 1.9, .03, '#8a6440'); k.box(0, .27, -1.61, .9, 1.8, .01, '#bcd0d6', { mat: 'metall', r: 0 }); k.box(.78, .42, -1.4, .4, .05, .34, '#a77f55'); k.zyl(0, 0, -.8, .62, .64, .05, '#b9b0a0', { n: 36 });
  for (const s of [-1, 1]) { k.stab([s * 1.45, 1.55, -1.2], [s * 2.35, 1.55, -1.2], .014, '#8d9399', { mat: 'metall' }); k.stab([s * 1.45, 0, -1.2], [s * 1.45, 1.55, -1.2], .014, '#8d9399', { mat: 'metall' }); k.stab([s * 2.35, 0, -1.2], [s * 2.35, 1.55, -1.2], .014, '#8d9399', { mat: 'metall' }); for (let i = 0; i < 9; i++) k.box(s * (1.52 + i * .095), .82, -1.2, .06, .7, .38, ['#23262b', '#a8322a', '#e2b81e', '#2f6a3a', '#7a3b6b', '#e9e6dc', '#2a62b8'][(i * 3 + nr + (s > 0)) % 7], { r: .025 }); }
  g.add(flaeche(bild(512, 96, (q, w, h) => { q.fillStyle = farben[0]; q.fillRect(0, 0, w, h); q.fillStyle = farben[1]; q.textAlign = 'center'; zeile(q, name, w / 2, 68, 60, w * .92, 700); }), 1.7, .32, 0, 2.45, -1.64, { leucht: 1.05 })); k.fertig(g); licht(S, { sonne: [1.8, 4.2, 3.6], ziel: [0, .9, -.8], farbe: '#fff2dc', k: 3, himmel: '#f4f2ee', boden: '#b3a694', h: 1.7, spanne: 3 }); lampe(S, 0, 2.3, .3, '#fff1d8', 4, 5);
  const f = makeFigure({ ...ICH, ...OUTFIT.hoodie }); f.position.set(0, .05, -.8); g.add(f); let t = 0, schwung = 0; const M = { S, cam: { kabine: { p: [0, 1.32, 2.1], l: [0, 1.02, -.8], f: 42, h: 56 } }, step(dt) { t += dt; schwung = Math.max(0, schwung - dt * 1.6); f.rotation.y = Math.sin(t * .7) * .55 + schwung * schwung * 6.28; animFigure(f, 0, dt); } }; let i = 0; const zeig = o => { dress(f, { ...ICH, ...OUTFIT[o] }); schwung = 1; K.karte(); };
  H.betreten(M, 'kabine'); ui.auf(name); zeig(hier[0]); let gekauft = 0;
  for (;;) { const o = hier[i], [p, s] = TEILE[o], da = !!l.kleider[o]; ui.wert(`dabei ${euro(G.cash)}`); ui.frage(`${OUTFIT[o].n}. ${s}`); const w = await H.wahl([{ t: da ? 'Hast du schon' : `Nehmen, ${euro(p)}`, s: da ? '' : G.cash < p ? 'zu teuer' : 'gleich anlassen', id: 1, stil: 'gelb', aus: da || G.cash < p }, { t: 'Was anderes', k: 'ArrowRight', id: 2 }, { t: 'Raus', k: 'Escape', id: 0 }]);
    if (!w.id) break; if (w.id === 1) { l.kleider[o] = 1; H.pay(-p); H.S.outfit = o; H.kleid(o); H.notiz(OUTFIT[o].n.split(',')[0], '−' + euro(p)); H.werte(-1, 9); gekauft++; snd.jingle(true); schwung = 1; ui.treffer('Steht dir. Sagt jedenfalls der, der es verkauft.', true); await H.warte(1.4); continue; } i = (i + 1) % hier.length; zeig(hier[i]); }
  ui.zu(); return gekauft;
}
