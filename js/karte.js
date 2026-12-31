// Karten: Es ist immer nur eine Stadt geladen. Gewechselt wird mit einem Neustart der Seite, so bleibt der Speicher klein.
// Welche Karte gilt, steht hinter dem # in der Adresse. Der Reisezettel im sessionStorage sagt der neuen Seite, wie es weitergeht.
import { holen } from './stabil.js';
export const KARTEN = {
  delmenhorst: { id: 'delmenhorst', n: 'Delmenhorst', t: 'Die ganze Stadt', start: [-14, -268, Math.PI], ziel: [-14, -262] },
  huchting: { id: 'huchting', bald: 1, n: 'Huchting', t: 'Roland-Center, Kirchhuchting, Sodenmattsee', land: 'Bremen-Huchting', tipp: ['Dein Delme GT hat es über die Stadtgrenze geschafft. E steigt ein, M öffnet die Karte.', 'Dein Delme GT hat es über die Stadtgrenze geschafft. Hingehen, „Rein“ tippen.'], start: [7480, 180, 0], ziel: [7480, 180] },
  uni: { id: 'uni', n: 'Uni Bremen', t: 'Boulevard, Mensa, Bib, Fallturm', land: 'Bremen · Boulevard bis Fallturm', tipp: ['Durch die Glashalle oder über die Treppe geht es hoch auf den Boulevard.', 'Durch die Glashalle oder über die Treppe geht es hoch auf den Boulevard.'], start: [14917, -6421, 2.45], ziel: [14917, -6421], ruhig: 1, menue: 'Fallturm',
    rad: [[14898, -6430], [14899.5, -6432], [14975, -6470], [15040, -6340], [14850, -6420], [15170, -6330], [14905, -6530], [15110, -6240], [15250, -6700], [14460, -6290]],
    enten: [14760, 14880, -6440, -6370], orte: [[14921, -6420], [14870, -6410], [15120, -6345], [15010, -6300], [14960, -6240]], steg: [14830, -6400] }
};
const wahl = location.hash.slice(1).split('/')[0];
export const KARTE = KARTEN[wahl] || KARTEN.delmenhorst, HEIM = KARTE === KARTEN.delmenhorst;
const ZETTEL = 'delmenhood-reise';
// Reisezettel lesen: { nach, wie, weiter } gilt zwei Minuten und nur bis zum Losgehen
export const reise = (() => { try { const z = JSON.parse(sessionStorage.getItem(ZETTEL) || 'null'); return z && z.nach === KARTE.id && Date.now() - z.zeit < 12e4 ? z : null; } catch { return null; } })();
// wie: 'bahn' | 'auto' | 'menue', weiter: Angaben für die Ankunft (Ort, Alltag)
export function reisen(nach, wie = 'menue', weiter = {}) {
  try { sessionStorage.setItem(ZETTEL, JSON.stringify({ nach, wie, weiter, zeit: Date.now() })); } catch { }
  const h = nach === 'delmenhorst' ? '' : '#' + nach; if (h === location.hash) location.reload(); else { history.replaceState(null, '', location.pathname + location.search + h); location.reload(); }
}
export async function ladeKarte() {
  const d = await holen(KARTE.id + '/karte.json'), hoehe = () => 0; hoehe.underpasses = () => { }; hoehe.plants = new Uint16Array(0); KARTE.d = d;
  return [[], d.data, hoehe, d.tiles, d.laeden || [], d.moebel || {}, { cut: [], spans: d.spans || [] }, null];
}
// Andere Module fragen nach Orten aus Delmenhorst. Auf den Nachbarkarten zeigen diese Namen auf etwas Passendes, ohne in Listen aufzutauchen
export function ersatzorte(land) {
  const L = Object.values(land), [x, z] = KARTE.ziel, da = { x, z }, m = land[KARTE.menue] || L[0] || da;
  for (const n of ['Bahnhof', 'City-Center', 'Nordwolle', 'Feuerwehr', 'Polizei', 'Stadtkirche', 'St. Marien', 'Burginsel', 'Turbinenhaus', 'Graftanlagen', 'Spielplatz am Horizont']) if (!land[n]) Object.defineProperty(land, n, { value: da, enumerable: false });
  if (!land['Wasserturm am Rathaus']) Object.defineProperty(land, 'Wasserturm am Rathaus', { value: m, enumerable: false });
}
// Ebene ohne Bahnhof: gleiche Fragen, einfache Antworten
export const ebene = () => ({ etage: () => 0, decke: () => 0, drin: () => false, step() { }, lift: () => null, automat: () => false, steig: () => 0 });
// Die Grünkohl-Geschichte spielt nur in Delmenhorst
export const ohneStory = ({ store }) => { store.save = () => { }; return { S: { ch: store.ch || 0, bag: 0, gun: 0, out: false, beer: 0, cd: 0, mag: 0, rel: 0, foes: [], shots: [], cust: [], cans: [], cast: {}, job: null, van: null }, P: {}, K: [], LAP: [], talk() { }, gunHud() { }, JOB: () => ({ t: '', need: '' }), go() { }, step() { }, camera() { }, nearBy: () => null, fire() { }, toggle() { }, info: () => '', school: () => null, adv() { }, talkOn: () => false, done: false, start: null }; };
// Zeile „Karte“ auf Startseite und Pause. Gewechselt wird sofort, die Stadt lädt dann frisch
export const fakten = n => `${n.toLocaleString('de-DE')} Gebäude. Häuser, Höhen und Luftbild: Landesamt GeoInformation Bremen (CC BY 4.0). Straßen und Wege: OpenStreetMap. Das Gelände ist hier vereinfacht eben. Läden, Räume und Sprüche sind erfunden.`;
function kartenwahl(nach, klasse) {
  if (!nach) return; const d = document.createElement('div'); d.className = 'karten ' + klasse; d.setAttribute('role', 'group'); d.setAttribute('aria-label', 'Karte wählen');
  for (const k of Object.values(KARTEN)) { if (k.bald) continue; const b = document.createElement('button'), t = document.createElement('b'), s = document.createElement('small'); t.textContent = k.n; s.textContent = k.t; b.append(t, s); if (k === KARTE) { b.className = 'an'; b.setAttribute('aria-current', 'true'); } b.addEventListener('click', () => { if (k !== KARTE) { d.classList.add('laedt'); reisen(k.id); } }); d.append(b); }
  nach.after(d);
}
document.querySelector('#play')?.addEventListener('click', () => { try { sessionStorage.removeItem(ZETTEL); } catch { } }, true);
kartenwahl(document.querySelector('#start .launch'), 'start'); kartenwahl(document.querySelector('#pause .row'), 'pause');
document.body.classList.toggle('ruhig', !!KARTE.ruhig);
if (!HEIM) { const p = document.querySelector('#ruheP p'); if (p) p.textContent = `Im Feierabend gibt es keine Uhr. Nur dich und ${KARTE.n}.`; }
if (reise?.wie === 'bahn') { const h = document.querySelector('#start h1'), p = document.querySelector('#start .sign p'), u = KARTE.id === 'uni'; if (h && p) { h.textContent = u ? 'Linie 6' : 'RS3'; p.textContent = 'Nächster Halt: ' + (u ? 'Universität/Zentralbereich' : 'Delmenhorst'); } } else if (!HEIM) { const p = document.querySelector('#start .sign p'); if (p) p.textContent = KARTE.land; }
