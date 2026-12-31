// Was es zu kaufen gibt und was man daraus kocht. Alle Namen, Preise und Nährwerte sind erfunden.
// n Name, p Preis, o Ort im Haushalt, d haltbar in Spieltagen (0 = hält), u Portionen je Packung,
// s Sättigung, wenn man es einfach so isst (fehlt = roh nicht essbar), l Laune dazu, pf Pfand
export const WARE = {
  milch: { n: 'Milch 3,5 % Mitleid', k: 'Milch', p: 1.19, o: 'kuehl', d: 7, u: 3, s: 8 },
  butter: { n: 'Butter, streicht sich selbst', k: 'Butter', p: 2.29, o: 'kuehl', d: 20, u: 6 },
  kaese: { n: 'Käse, mittelalt wie Papa', k: 'Käse', p: 2.89, o: 'kuehl', d: 14, u: 4, s: 10, l: 1 },
  joghurt: { n: 'Joghurt, gehört nicht Kim', k: 'Joghurt', p: .89, o: 'kuehl', d: 10, u: 1, s: 14, l: 2 },
  eier: { n: 'Eier, 10 Charaktere', k: 'Eier', p: 2.79, o: 'kuehl', d: 16, u: 3 },
  hack: { n: 'Hack, halb und halb unentschlossen', k: 'Hack', p: 3.99, o: 'kuehl', d: 2, u: 1 },
  pinkel: { n: 'Pinkel, die Wurst', k: 'Pinkel', p: 3.49, o: 'kuehl', d: 12, u: 1 },
  banane: { n: 'Bananen', k: 'Bananen', p: 1.35, o: 'obst', d: 4, u: 3, s: 12, l: 1 },
  apfel: { n: 'Äpfel', k: 'Äpfel', p: 1.89, o: 'obst', d: 12, u: 4, s: 9, l: 1 },
  gurke: { n: 'Gurke', k: 'Gurke', p: .59, o: 'kuehl', d: 6, u: 1, s: 6 },
  tomate: { n: 'Tomaten', k: 'Tomaten', p: 2.19, o: 'obst', d: 5, u: 3, s: 5 },
  kartoffel: { n: 'Kartoffeln', k: 'Kartoffeln', p: 2.49, o: 'trocken', d: 20, u: 3 },
  zwiebel: { n: 'Zwiebeln', k: 'Zwiebeln', p: .99, o: 'trocken', d: 25, u: 5 },
  kohl: { n: 'Grünkohl, legal', k: 'Grünkohl', p: 1.29, o: 'kuehl', d: 8, u: 1 },
  brot: { n: 'Graubrot, sehr grau', k: 'Brot', p: 2.99, o: 'trocken', d: 5, u: 5, s: 14 },
  broetchen: { n: 'Brötchen von heute, sagt sie', k: 'Brötchen', p: 1.25, o: 'trocken', d: 1, u: 2, s: 15, l: 2 },
  kuchen: { n: 'Butterkuchen, Beerdigungsgröße', k: 'Butterkuchen', p: 3.49, o: 'trocken', d: 3, u: 3, s: 16, l: 6 },
  nudeln: { n: 'Nudeln Monatsende', k: 'Nudeln', p: .99, o: 'trocken', d: 0, u: 3 },
  reis: { n: 'Reis, zählt keiner nach', k: 'Reis', p: 1.29, o: 'trocken', d: 0, u: 4 },
  mehl: { n: 'Mehl Typ 405 Ausreden', k: 'Mehl', p: .79, o: 'trocken', d: 0, u: 4 },
  dose: { n: 'Ravioli Studentenglück', k: 'Ravioli', p: 1.79, o: 'trocken', d: 0, u: 1 },
  sosse: { n: 'Passierte Tomaten, ist halt passiert', k: 'Tomatensoße', p: .95, o: 'trocken', d: 0, u: 1 },
  kaffee: { n: 'Kaffee Frühschicht', k: 'Kaffee', p: 6.66, o: 'trocken', d: 0, u: 9 },
  schoko: { n: 'Schokolade fürs Herz', k: 'Schokolade', p: 1.49, o: 'trocken', d: 0, u: 2, s: 12, l: 7 },
  chips: { n: 'Chips Abendretter', k: 'Chips', p: 1.99, o: 'trocken', d: 0, u: 1, s: 18, l: 5 },
  kekse: { n: 'Kekse Prinzenrollo', k: 'Kekse', p: 1.79, o: 'trocken', d: 0, u: 3, s: 9, l: 4 },
  wasser: { n: 'Wasser, still beleidigt', k: 'Wasser', p: .49, o: 'trocken', d: 0, u: 1, s: 4, pf: .25 },
  limo: { n: 'Limo Blaulicht, macht wach', k: 'Limo', p: 1.09, o: 'kuehl', d: 0, u: 1, s: 6, l: 3, e: 9, pf: .25 },
  saft: { n: 'Saft aus Gerüchten', k: 'Saft', p: 1.69, o: 'kuehl', d: 9, u: 2, s: 8, l: 2 },
  pizza: { n: 'Pizza Vier Jahreszeiten', k: 'Pizza', p: 2.49, o: 'tk', d: 0, u: 1 },
  fischst: { n: 'Stäbchen vom Fisch, angeblich', k: 'Fischstäbchen', p: 2.99, o: 'tk', d: 0, u: 2 },
  klo: { n: 'Klopapier, 3-lagig gelogen', k: 'Klopapier', p: 4.45, o: 'haus', d: 0, u: 10 },
  spueli: { n: 'Spüli Zitronenduell', k: 'Spüli', p: 1.15, o: 'haus', d: 0, u: 9 },
  futter: { n: 'Katzenfutter Lachsverständnis', k: 'Katzenfutter', p: 2.49, o: 'haus', d: 0, u: 4 },
  tulpen: { n: 'Tulpen zur Versöhnung', k: 'Tulpen', p: 3.99, o: 'haus', d: 5, u: 1 },
  // Nicht im Laden: gekochte Reste und was man aus der Graft mitbringt
  fang: { n: 'Selbst geangelter Fisch', k: 'Fisch aus der Graft', p: 0, o: 'kuehl', d: 2, u: 1 },
  rest: { n: 'Rest von gestern', k: 'Rest', p: 0, o: 'kuehl', d: 3, u: 1, s: 30, l: 3 }
};
// Altes Format für Kasse und Regale einräumen
export const WAREN = Object.fromEntries(Object.entries(WARE).filter(([, w]) => w.p).map(([k, w]) => [k, ['banane', 'apfel', 'gurke', 'tomate', 'kartoffel', 'zwiebel'].includes(k) ? [w.n, w.p, 'waage'] : [w.n, w.p]])); WAREN.korn = ['Korn 32 %', 7.99, 'ab18'];
for (const [k, n] of [['schoko', 'Schokolade fürs Herz'], ['spueli', 'Spüli Zitronenduell']]) WAREN[k][0] = n;

// z Zutaten, t Schritte, p Portionen, s Sättigung je Portion, e Energie, l Laune, nacht Energie am nächsten Morgen, m Minuten
export const REZEPT = [
  { id: 'kohl', n: 'Grünkohl mit Pinkel', z: ['kohl', 'pinkel', 'kartoffel', 'zwiebel'], t: ['schneiden', 'topf'], p: 4, s: 55, e: 16, l: 14, nacht: 10, m: 70, d: 4, w: 'Reicht für vier. Am zweiten Tag besser.', f: '#3f6b32' },
  { id: 'bolo', n: 'Nudeln Bolognese', z: ['nudeln', 'sosse', 'hack', 'zwiebel'], t: ['schneiden', 'topf'], p: 3, s: 48, e: 15, l: 11, nacht: 5, m: 40, w: 'Kim riecht das bis in ihr Zimmer.', f: '#a8432a' },
  { id: 'fisch', n: 'Graftfisch mit Kartoffeln', z: ['fang', 'kartoffel', 'zwiebel'], t: ['schneiden', 'pfanne'], p: 2, s: 50, e: 18, l: 16, nacht: 9, m: 35, w: 'Selbst geangelt. Das muss jeder erfahren.', f: '#d9b06a' },
  { id: 'kartoffeln', n: 'Bratkartoffeln', z: ['kartoffel', 'zwiebel'], t: ['schneiden', 'pfanne'], p: 2, s: 42, e: 13, l: 8, nacht: 4, m: 30, w: 'Mit Kruste, wenn du wartest.', f: '#d9a03c' },
  { id: 'pfannkuchen', n: 'Pfannkuchen', z: ['milch', 'eier', 'mehl'], t: ['pfanne'], p: 2, s: 38, e: 12, l: 13, nacht: 2, m: 20, w: 'Der erste wird nie was.', f: '#e6b45a' },
  { id: 'nudeln', n: 'Nudeln mit Tomatensoße', z: ['nudeln', 'sosse'], t: ['topf'], p: 2, s: 38, e: 11, l: 6, nacht: 2, m: 20, w: 'Der Klassiker ab dem Zwanzigsten.', f: '#c8482e' },
  { id: 'reis', n: 'Gemüsereis', z: ['reis', 'tomate', 'zwiebel'], t: ['schneiden', 'topf'], p: 3, s: 34, e: 14, l: 6, nacht: 6, m: 30, w: 'Gesund. Merkt man auch.', f: '#d9a86a' },
  { id: 'salat', n: 'Bauernsalat', z: ['gurke', 'tomate', 'zwiebel', 'kaese'], t: ['schneiden'], p: 1, s: 26, e: 16, l: 5, nacht: 6, m: 12, w: 'Leicht. Danach hast du noch Hunger.', f: '#7fae48' },
  { id: 'fischst', n: 'Fischstäbchen und Kartoffeln', z: ['fischst', 'kartoffel'], t: ['ofen'], p: 2, s: 40, e: 10, l: 12, nacht: 0, m: 25, w: 'Schmeckt wie Grundschule.', f: '#e0a040' },
  { id: 'pizza', n: 'Pizza aus der Truhe', z: ['pizza'], t: ['ofen'], p: 1, s: 46, e: 8, l: 11, nacht: -3, m: 15, w: 'Vier Jahreszeiten, eine Tomate.', f: '#d9923a' },
  { id: 'ravioli', n: 'Ravioli', z: ['dose'], t: ['topf'], p: 1, s: 34, e: 7, l: 2, nacht: 0, m: 8, w: 'Niemand muss davon wissen.', f: '#c2552e' },
  { id: 'kaesebrot', n: 'Käsebrot', z: ['brot', 'kaese'], t: [], p: 1, s: 27, e: 8, l: 4, nacht: 0, m: 4, w: 'Geht immer.', f: '#e0b45a' }
];
export const euro = v => v.toFixed(2).replace('.', ',') + ' €';
// Fester Zufall je Spieltag: Angebote stehen den ganzen Tag, morgen gibt es andere
export const wurf = (tag, i) => { const v = Math.sin((tag + 1) * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };
const LADEN = Object.keys(WARE).filter(k => WARE[k].p);
export const angebote = tag => { const L = LADEN.filter(k => WARE[k].p > .9), a = L[wurf(tag, 1) * L.length | 0]; let b = a; for (let i = 2; b === a; i++) b = L[wurf(tag, i) * L.length | 0]; return { [a]: .6, [b]: .7 }; };
export const reduziert = tag => { const L = LADEN.filter(k => WARE[k].d > 1 && WARE[k].d < 21), o = []; for (let i = 20; o.length < 4 && i < 90; i++) { const k = L[wurf(tag, i) * L.length | 0]; if (!o.includes(k)) o.push(k); } return o; };
export const preis = (k, tag, rest) => Math.round(WARE[k].p * (rest ? .5 : angebote(tag)[k] || 1) * 100) / 100;
