import * as THREE from 'three';
import { zimmer, teil, bild, putzweg } from './innen.js';
import { moebelListe, wohnwert } from './moebelliste.js';
import { euro } from './waren.js';
import * as K from './klang.js';

// Möbel kaufen: Du siehst dein eigenes Zimmer mit dem Stück darin, bevor du bezahlst. Läden, Namen und Preise sind erfunden.
const ALLES = Object.keys(moebelListe), KLEIN = ['kette', 'poster', 'pflanze', 'nachttisch', 'teppich', 'vorhang', 'pfanne'];
export const SORTIMENT = { furniture: [ALLES, 1], bed: [['bett', 'nachttisch', 'teppich', 'vorhang'], 1.05], second_hand: [ALLES, .6], variety_store: [KLEIN, .85], doityourself: [['regal', 'vorhang', 'teppich', 'pflanze', 'tisch', 'schrank'], .95], kitchen: [['pfanne'], 1], garden_centre: [['pflanze'], 1], florist: [['pflanze'], 1.1] };
const BLICK = { kette: [[.9, 1.5, .7], [-2.2, 2.0, -.1]], poster: [[.7, 1.6, .8], [-2.2, 1.6, .8]], pflanze: [[-.1, 1.5, -.5], [-.6, 1.1, -1.9]], nachttisch: [[.6, 1.2, .9], [-.95, .35, 1.5]], teppich: [[.9, 2.0, 1.9], [-.3, 0, 0]], vorhang: [[.3, 1.5, 1.5], [.45, 1.3, -2]], regal: [[-.2, 1.65, -.1], [-2.1, 1.5, -1.3]], tisch: [[-.7, 1.7, .7], [.55, .7, -1.7]], schrank: [[-.8, 1.5, .1], [1.8, 1.0, 1.25]], bett: [[1.0, 1.7, -.8], [-1.6, .25, .8]], pfanne: [[.1, 1.35, .3], [0, 1.0, -.8]] };
const SECOND = ['Hat eine Geschichte. Sie riecht man auch.', 'Vorbesitzerin: Oma von jemandem.', 'Drei Schrauben fehlen. Merkt keiner.', 'Wie neu, sagt einer, der es loswerden will.'];

export async function einrichten(A, H, { name, art = 'furniture', karte } = {}) {
  const { ui, snd, G } = A, le = H.leben, l = le.l, [L0, f] = SORTIMENT[art] || SORTIMENT.furniture, himmel = bild(512, 288, (q, w, h) => { const v = q.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#8fb6da'); v.addColorStop(1, '#f1dcc0'); q.fillStyle = v; q.fillRect(0, 0, w, h); q.fillStyle = '#6f8a5a'; q.fillRect(0, h * .72, w, h); }); himmel.userData.bleibt = 1;
  const kosten = m => Math.round(moebelListe[m].p * f), M = { S: null, cam: { blick: { p: [0, 1.6, 1.7], l: [0, 1.1, -1.7], f: 58, h: 74 } }, step() { } }; let i = 0, tasche = 0, alt = null;
  const zeig = m => { const R0 = zimmer({ blick: himmel, uhr: G.hour % 24, karte, abend: m === 'kette', hat: { ...l.moebel, [m]: 1 } }); if (m === 'pfanne') { const o = teil(q => { q.dreh(0, 0, 0, [[0, 0], [.17, 0], [.2, .045], [.195, .046], [.165, .008], [0, .008]], '#23262a', { mat: 'metall', n: 34 }); q.stab([.14, .035, .14], [.33, .07, .36], .013, '#14161a'); }); o.position.set(0, 1.0, -.8); o.rotation.x = .7; R0.S.add(o); M.pf = o; } else M.pf = null; alt = M.S; M.S = R0.S; M.cam.blick.p = BLICK[m][0]; M.cam.blick.l = BLICK[m][1]; if (alt) { const a = alt; setTimeout(() => putzweg(a), 60); } M.S.environment = A.scene.environment; M.S.environmentIntensity = .6; };
  M.step = dt => { if (M.pf) M.pf.rotation.y += dt * .8; }; const offen = () => L0.filter(m => !l.moebel[m]); let L = offen(); if (L.length) zeig(L[0]); else zeig(L0[0]); H.betreten(M, 'blick'); ui.auf(name);
  if (!L.length) { ui.frage('„Sie haben schon alles. Wollen Sie vielleicht was zurückbringen?“'); await H.wahl([{ t: 'Nur mal gucken', stil: 'gelb' }]); }
  else ui.sag(art === 'second_hand' ? '„Alles Einzelstücke. Zum Glück.“' : 'So sähe es bei dir aus.', 2.8);
  while (L.length) { i = (i + L.length) % L.length; const m = L[i], q = moebelListe[m], p = kosten(m); ui.wert(`${i + 1} von ${L.length} · dabei ${euro(G.cash)}`); ui.frage(`${q.n}. ${art === 'second_hand' ? SECOND[(i * 3 + l.besuche) % 4] : q.s}${q.w ? ` Wohnwert +${q.w}.` : ''}`); const o = await H.wahl([{ t: `Kaufen, ${euro(p)}`, s: G.cash < p ? 'zu teuer' : 'wird geliefert', id: 'kauf', stil: 'gelb', aus: G.cash < p }, ...(L.length > 1 ? [{ t: 'Nächstes', k: 'ArrowRight', id: 'vor' }, { t: 'Davor', k: 'ArrowLeft', id: 'zur' }] : []), { t: 'Raus', k: 'Escape', id: '' }]);
    if (!o.id) break; if (o.id === 'kauf') { l.moebel[m] = 1; if (m === 'bett') l.bett = true; if (m === 'pfanne') l.pfanne = true; H.pay(-p); H.notiz(q.n.split(' ').slice(0, 2).join(' '), '−' + euro(p)); H.werte(-2, 6 + q.w); tasche++; snd.jingle(true); K.holz(5); ui.treffer(q.w ? `Steht schon in deinem Zimmer. Wohnwert ${wohnwert(l)}.` : 'Liegt schon auf dem Herd.', true); await H.warte(1.5); L = offen(); if (!L.length) { ui.frage('Mehr passt nicht rein. Mehr hattest du auch nie.'); await H.warte(1.6); break; } i = Math.min(i, L.length - 1); snd.click(); zeig(L[i]); continue; }
    i += o.id === 'vor' ? 1 : -1; i = (i + L.length) % L.length; zeig(L[i]); }
  himmel.userData.bleibt = 0; setTimeout(() => himmel.dispose(), 500); ui.zu(); return tasche;
}
