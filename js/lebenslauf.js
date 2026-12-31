// Haushalt, Beziehungen, Miete und Ziele. Alles liegt im Alltag-Spielstand; gezählt wird in Spieltagen, nie nach Systemzeit.
import { WARE, REZEPT, euro } from './waren.js';
import { moebelListe, wohnwert } from './moebelliste.js';
const plus = (n, d) => Math.min(100, Math.max(0, Math.round(n + d)));
export const MIETE = 95, WOCHE = 7, PRUEF = 5;
const WUNSCH = [['kater', 'Pinkel streicheln'], ['oma', 'Oma anrufen'], ['kochen', 'Selbst kochen'], ['pflanze', 'Die Pflanze gießen'], ['tisch', 'Am Küchentisch lernen'], ['waesche', 'Wäsche sortieren'], ['teilen', 'Mit Kim essen']];

// ---------- Vorräte: eine Liste aus {w Ware, n Portionen, bis letzter guter Spieltag}, Reste zusätzlich mit t, s, l, q
export function haushalt(S) {
  const l = S.leben ??= {}, t = S.tag || 0; for (const [k, v] of Object.entries({ satt: 62, oma: 0, kater: 0, kim: 0, sterne: 0, zuletzt: {}, pfand: 0, wissen: 0, schuld: 0, moebel: {}, zettel: [], tasche: [], besuche: 0, start: t })) l[k] ??= v;
  if (!l.lager) { l.lager = []; for (const [k, n] of [['brot', 3], ['kaffee', 5], ['klo', 4], ['nudeln', 1], ['futter', 2], ['spueli', 6]]) l.lager.push({ w: k, n, bis: WARE[k].d ? t + 2 : null }); if (l.vorrat > 0) l.lager.push({ w: 'rest', n: l.vorrat, bis: t + 4, t: 'Eintopf', s: 34, l: 4 }); }
  delete l.vorrat; return l;
}
export const frist = (q, tag) => q.bis === null || q.bis === undefined ? 99 : q.bis - tag; // Tage, die es noch gut ist
export const lagerRein = (S, w, { packungen = 1, tage, n, ...mehr } = {}) => { const l = haushalt(S), g = WARE[w], bis = g.d ? (S.tag || 0) + (tage ?? g.d) : null, u = (n ?? g.u) * packungen, alt = w !== 'rest' && l.lager.find(q => q.w === w && q.bis === bis); if (alt) alt.n += u; else l.lager.push({ w, n: u, bis, ...mehr }); return u; };
// Zu Hause auspacken: aus der Tasche in den Schrank
export const auspacken = S => { const l = haushalt(S), L = l.tasche; l.tasche = []; for (const q of L) lagerRein(S, q.w, { tage: q.tage }); l.zettel = l.zettel.filter(w => !L.some(q => q.w === w)); return L.map(q => q.w); };
export const menge = (S, w) => haushalt(S).lager.reduce((s, q) => s + (q.w === w && frist(q, S.tag || 0) >= 0 ? q.n : 0), 0);
export const lagerRaus = (S, w, n = 1) => { const l = haushalt(S), L = l.lager.filter(q => q.w === w && frist(q, S.tag || 0) >= 0).sort((a, b) => frist(a, S.tag) - frist(b, S.tag)); let o = null; for (const q of L) { while (n > 0 && q.n > 0) { q.n--; n--; o = q; if (WARE[w].pf) l.pfand++; } } l.lager = l.lager.filter(q => q.n > 0); return n ? null : o; };
export const fehlt = (S, r) => r.z.filter(k => !menge(S, k)), kochbar = S => REZEPT.map(r => ({ r, f: fehlt(S, r) })).filter(q => q.r.id !== 'fisch' || !q.f.includes('fang')).sort((a, b) => a.f.length - b.f.length);
export const essbar = S => haushalt(S).lager.filter(q => WARE[q.w].s && frist(q, S.tag || 0) >= 0);
export const verdorben = S => haushalt(S).lager.filter(q => frist(q, S.tag || 0) < 0);
export const bestand = S => { const l = essbar(S); return l.reduce((s, q) => s + (q.w === 'rest' ? q.n : q.n * WARE[q.w].s / 30), 0) + REZEPT.reduce((s, r) => s + (r.p > 1 && !fehlt(S, r).length ? 1 : 0), 0); };
export const lagerText = S => { const e = essbar(S).filter(q => q.w === 'rest').reduce((s, q) => s + q.n, 0), k = kochbar(S).filter(q => !q.f.length && q.r.t.length).length; return e ? `${e} fertige Portion${e > 1 ? 'en' : ''}${k ? `, ${k} Gericht${k > 1 ? 'e' : ''} möglich` : ''}` : k ? `${k} Gericht${k > 1 ? 'e' : ''} möglich` : essbar(S).length ? 'reicht für eine Brotzeit' : 'leer'; };

// Kauf an der Tür eines Marktes, den man nicht betreten kann: eine kleine gemischte Tüte
export function stadtKauf(store, art, preis) {
  const S = store.alltag ??= {}, l = haushalt(S); if (preis <= 0) return '';
  if (art === 'supermarket') { const L = preis >= 9 ? ['brot', 'kaese', 'nudeln', 'sosse', 'banane'] : ['brot', 'banane']; for (const w of L) lagerRein(S, w); return ' · ' + L.map(w => WARE[w].k).join(', ') + ' für zu Hause'; }
  if (['bakery', 'restaurant', 'cafe', 'fast_food', 'ice_cream', 'butcher', 'kiosk'].includes(art)) { l.satt = plus(l.satt, art === 'restaurant' ? 45 : 24); return ' · ' + l.satt + ' % satt'; }
  return '';
}

export function lebenslauf(S, G, save, pay) {
  const l = haushalt(S), wunsch = () => WUNSCH[S.tag % WUNSCH.length], fertig = () => l.wunschtag === S.tag;
  const nah = (wer, n, H) => { const a = l[wer]; l[wer] = plus(a, n); return a < 60 && l[wer] >= 60 ? stufe(wer, H) : ''; };
  const stufe = (wer, H) => { if (wer === 'oma') { lagerRein(S, 'rest', { n: 3, t: 'Omas Eintopf', s: 46, l: 12 }); H?.notiz('Omas Eintopf', '3 Portionen'); return 'Oma schickt Eintopf. Drei Portionen.'; } if (wer === 'kim') { H?.notiz('Kim', 'zahlt mehr Miete'); return 'Kim übernimmt ab jetzt ein Viertel deiner Miete.'; } H?.notiz('Pinkel', 'schläft am Fußende'); return 'Pinkel schläft ab jetzt an deinem Fußende.'; };
  function action(id, H) { // einmal am Tag zählt es für Nähe und Tageswunsch
    const o = []; if (l.zuletzt[id] !== S.tag) { l.zuletzt[id] = S.tag; if (id === 'oma' || id === 'kater') { const t = nah(id, 20, H); H.notiz(id === 'oma' ? 'Oma' : 'Pinkel', l[id] + ' % Nähe'); if (t) o.push(t); } if (id === 'teilen') { const t = nah('kim', 20, H); H.notiz('Kim', l.kim + ' % Nähe'); if (t) o.push(t); } }
    if (id === wunsch()[0] && !fertig()) { l.wunschtag = S.tag; l.sterne++; H.werte(0, 10); H.notiz('Wunsch erfüllt', wunsch()[1]); o.push('Wunsch erfüllt · +10 Laune'); } return o.join(' ');
  }
  // Etwas aus dem Vorrat essen
  function iss(q, H) { const g = WARE[q.w], s = q.s ?? g.s, t = q.t || g.k; if (l.satt > 95) return null; if (q.w === 'rest') { q.n--; l.lager = l.lager.filter(a => a.n > 0); } else if (!lagerRaus(S, q.w)) return null; l.satt = plus(l.satt, s); H.werte(g.e || Math.round(s / 5), q.l ?? g.l ?? 0); if (q.nacht) l.nacht = (l.nacht || 0) + q.nacht; if (s > 11) H.heute.satt = 1; return { t, s }; }
  function snack(H) { // schnell: erst Reste, dann Käsebrot, dann was da ist
    const L = essbar(S), rest = L.filter(q => q.w === 'rest').sort((a, b) => frist(a, S.tag) - frist(b, S.tag))[0]; let r = null; if (rest) r = iss(rest, H); else if (menge(S, 'brot') && menge(S, 'kaese')) { lagerRaus(S, 'brot'); lagerRaus(S, 'kaese'); l.satt = plus(l.satt, 27); H.werte(8, 4); H.heute.satt = 1; r = { t: 'Käsebrot', s: 27 }; } else { const q = L.sort((a, b) => WARE[b.w].s - WARE[a.w].s)[0]; if (q) r = iss(q, H); } if (r) H.notiz('Brotzeit', r.t); return r; }
  const zutaten = r => { for (const k of r.z) lagerRaus(S, k); };
  const gekocht = (r, f, portionen) => { const n = Math.max(1, portionen + (l.pfanne && r.t.includes('pfanne') ? 1 : 0)); const q = { t: r.n, s: Math.round(r.s * (.72 + f * .28)), l: Math.round(r.l * (f * 1.3 - .25)), nacht: Math.round((r.nacht || 0) * f), f: r.f }; lagerRein(S, 'rest', { n, tage: r.d || 3, ...q }); return { n, q: l.lager[l.lager.length - 1] }; };
  // ---------- Nacht: Hunger, Schlaf, Verderben, Miete
  function nacht(heute) {
    const z = heute.zeilen; l.satt = plus(l.satt, -15); const ww = wohnwert(l), bonus = (l.bett || l.moebel.bett ? 12 : 0) + (l.kater >= 60 ? 5 : 0) + (l.nacht || 0), hunger = l.satt < 20 ? 12 : 0; l.nacht = 0; S.naechste = plus(S.naechste, bonus - hunger); l.morgen = Math.min(10, Math.round(ww / 3)); if (hunger) z.push(['Hungrig ins Bett', '−12 Energie']); z.push(['Morgen früh', S.naechste + ' Energie · ' + l.satt + ' % satt']); if (l.morgen) z.push(['Schönes Zimmer', '+' + l.morgen + ' Laune']);
    const weg = l.lager.filter(q => frist(q, S.tag + 1) < -2); if (weg.length) { l.lager = l.lager.filter(q => !weg.includes(q)); z.push(['Weggeworfen', [...new Set(weg.map(q => q.t || WARE[q.w].k))].slice(0, 3).join(', ')]); }
    if ((S.tag + 1 - l.start) % WOCHE === 0 && S.tag + 1 > l.start) { const m = miete() + l.schuld, z1 = Math.min(m, Math.max(0, G.cash)); pay(-z1); l.schuld = Math.round((m - z1) * 100) / 100; heute.aus = (heute.aus || 0) + z1; z.push(['Miete', '−' + euro(z1)]); if (l.schuld) { z.push(['Kim streckt vor', euro(l.schuld)]); l.kim = plus(l.kim, -10); S.laune = plus(S.laune, -12); } }
    l.wissen = Math.max(0, l.wissen - 2);
  }
  const miete = () => l.kim >= 60 ? Math.round(MIETE * .75) : MIETE, mieteIn = () => WOCHE - (S.tag - l.start) % WOCHE, pruefungIn = () => (PRUEF - 1 - S.tag % PRUEF + PRUEF) % PRUEF;
  const lerne = n => { l.wissen = plus(l.wissen, n); return l.wissen; };
  // Was heute ansteht, als ein Satz für den Morgen
  const ansage = () => { const m = mieteIn(), p = pruefungIn(), o = []; if (!p && l.geprueft !== S.tag) o.push(`Heute ist Prüfung. Gelernt: ${l.wissen} %.`); else if (p === 1) o.push('Morgen ist Prüfung.'); if (m === 1) o.push(`Heute Nacht geht die Miete ab, ${euro(miete() + l.schuld)}.`); if (!essbar(S).length) o.push('Der Kühlschrank ist leer.'); return o.join(' '); };
  const moebelKauf = id => { const m = moebelListe[id]; if (!m || l.moebel[id] || G.cash < m.p) return false; l.moebel[id] = 1; if (id === 'bett') l.bett = true; if (id === 'pfanne') l.pfanne = true; pay(-m.p); save(); return true; };
  function panel(parent) {
    const el = (p, t, c, x) => { const a = document.createElement(t); if (c) a.className = c; if (x !== undefined) a.textContent = x; p.append(a); return a; }, c = el(parent, 'section', 'leben'), kopf = el(c, 'header'); el(kopf, 'strong', '', 'Tag ' + (S.tag + 1) + ' · ' + (fertig() ? '✓ ' : '') + wunsch()[1]); el(kopf, 'span', '', euro(G.cash));
    const st = el(c, 'div'); for (const [n, v] of [['Energie', S.energie], ['Laune', S.laune], ['Satt', l.satt]]) { const r = el(st, 'label', '', n + ' ' + Math.round(v)), b = el(r, 'i'); b.style.setProperty('--stand', v + '%'); if (v < 25) b.className = 'knapp'; }
    const d = el(c, 'dl'); const z = (a, b, f) => { el(d, 'dt', '', a); el(d, 'dd', f || '', b); }; const mi = mieteIn(), pi = pruefungIn();
    z('Miete', `${euro(miete() + l.schuld)} in ${mi} Tag${mi > 1 ? 'en' : ''}`, mi < 3 && G.cash < miete() ? 'knapp' : ''); z('Prüfung', `${pi ? `in ${pi} Tag${pi > 1 ? 'en' : ''}` : l.geprueft === S.tag ? 'geschrieben' : 'heute'} · ${l.wissen} % gelernt`, pi < 2 && l.wissen < 40 && l.geprueft !== S.tag ? 'knapp' : ''); z('Küche', lagerText(S)); if (l.tasche.length) z('Einkaufstasche', `${l.tasche.length} Sachen, müssen nach Hause`); if (l.zettel.length) z('Zettel', l.zettel.map(k => WARE[k].k).join(', ')); z('Zimmer', `${Object.keys(l.moebel).length} von ${Object.keys(moebelListe).length} Sachen`); z('Nähe', `Oma ${l.oma} %, Kim ${l.kim} %, Pinkel ${l.kater} %`); if (l.pfand) z('Leergut', `${l.pfand} Flasche${l.pfand > 1 ? 'n' : ''}, ${euro(l.pfand * .25)}`);
  }
  return { S, l, action, iss, snack, zutaten, gekocht, nacht, panel, lerne, moebelKauf, miete, mieteIn, pruefungIn, ansage, nah, wish: wunsch, done: fertig, essen: n => { l.satt = plus(l.satt, n); }, status: () => l.satt + ' % satt · ' + (fertig() ? '✓ ' : '') + wunsch()[1] };
}
