// Einkaufszettel im Roland-Center: vier Dinge auf zwei Etagen für Frau Petersen, die unten an der Information wartet.
// Welcher Laden wo liegt, stammt aus OpenStreetMap. Zettel, Preise und Frau Petersen sind erfunden.
const R = Math.random, hyp = Math.hypot, pick = a => a[R() * a.length | 0], misch = a => a.map(q => [R(), q]).sort((x, y) => x[0] - y[0]).map(q => q[1]);
const el = (t, c, p, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; p?.append(e); return e; };
// Kurzname für den Knopf, Zeile auf dem Zettel, passende Branchen, Satz an der Kasse
const DINGE = [
  ['Socken', 'Graue Socken, zehn Paar', ['clothes', 'department_store'], 'Zehn Paar. Es fehlt jetzt schon eine.'],
  ['Schnürsenkel', 'Schnürsenkel, 120 cm', ['shoes'], 'Es gibt 90 und 140. Du nimmst 140.'],
  ['Zahnpasta', 'Zahnpasta, nicht die scharfe', ['chemist'], 'Geschmacksrichtung „Alpen“. Nicht scharf, nur steil.'],
  ['Ladekabel', 'Kabel fürs Telefon', ['mobile_phone', 'repair'], '„Welches Modell?“ „Das weiße.“ Es passt.'],
  ['Teelichter', 'Hundert Teelichter', ['variety_store'], 'Hundert Teelichter. Für alle Fälle, sagt sie.'],
  ['Glückwunschkarte', 'Karte für Onkel Uwe, 70', ['stationery', 'books'], 'Vorne ein Segelboot. Uwe wird seekrank.'],
  ['Krimi', 'Krimi, bitte nicht so blutig', ['books'], '„Tod am Deich“. Laut Klappentext eher feucht als blutig.'],
  ['Kniesalbe', 'Salbe fürs Knie, das linke', ['pharmacy'], '„Für links oder rechts?“ Endlich fragt mal jemand.'],
  ['Franzbrötchen', 'Zwei Franzbrötchen', ['bakery'], 'Zwei bestellt, drei bekommen. Das dritte ist für den Weg.'],
  ['Parfüm', 'Parfüm, wie Urlaub', ['perfumery'], 'Vierzig Proben. Du riechst jetzt wie ein Reisebus.'],
  ['Lesebrille', 'Lesebrille, plus zwei', ['optician'], 'Plus zwei. Den Preis konntest du auch so lesen.'],
  ['Passfoto', 'Passfoto von Uwe abholen', ['photographer'], 'Uwe guckt, als hätte er die Karte schon gesehen.'],
  ['Bausteine', 'Bausteine für den Enkel', ['toys'], 'Ab drei Jahren. Der Enkel ist 26.'],
  ['Ohrringe', 'Ohrringe, aber dezent', ['jewelry'], 'Dezent gab es nicht. Es sind Papageien geworden.'],
  ['Ostfriesentee', 'Ostfriesentee, lose', ['tea'], 'Lose, 250 Gramm. Die Verkäuferin nickt anerkennend.'],
  ['Katalog', 'Katalog: Busreise Harz', ['travel_agency'], 'Fünf Tage Harz im Januar. Frau Petersen ist mutig.'],
  ['Kleingeld', 'Zwanzig Euro in Zweiern', ['bank'], 'Zehn Münzen. Eine war aus Schokolade.'],
  ['Blumenkohl', 'Ein Blumenkohl', ['supermarket'], 'Der Kohl wiegt so viel wie ein Dackel.'],
  ['Nagelfeile', 'Nagelfeile', ['beauty', 'chemist'], 'Feile gekauft, Gespräch über Fingernägel gratis.']
];
const DANK = ['„Alles da? Du bist ein Schatz. Hier, kauf dir was Vernünftiges.“', '„So schnell war mein Mann in vierzig Jahren nicht.“', '„Und jetzt noch in den Keller damit. War ein Scherz.“'];
export function einkauf(X, HU) {
  const { G, me, W, snd, tip, msg } = X, O = HU.oma, hud = document.querySelector('#hud'), Z = el('div', 'einkauf', hud), kopf = el('b', '', Z, 'Einkaufszettel'), uhr = el('i', '', Z), L = el('ul', '', Z); Z.hidden = true; let S = null;
  const da = () => W.laeden.list.filter(q => q.stumm), oben = q => q.y > 0;
  // Vier Sachen, die es wirklich gibt: mindestens eine nur unten, eine nur oben
  const waehle = () => {
    const wo = DINGE.map(d => { const q = da().filter(q => d[2].includes(q.k)); return { kurz: d[0], n: d[1], arten: d[2], satz: d[3], u: q.some(q => !oben(q)), o: q.some(oben) }; }), nimm = (L, n) => misch(L).slice(0, n), u = nimm(wo.filter(d => d.u && !d.o), 2), o = nimm(wo.filter(d => d.o && !d.u), 1), r = nimm(wo.filter(d => (d.u || d.o) && !u.includes(d) && !o.includes(d)), 1); return misch([...u, ...o, ...r]).map(d => ({ ...d, wo: d.u && d.o ? 'beide Etagen' : d.o ? 'oben' : 'unten' }));
  };
  const male = () => { L.textContent = ''; for (const d of S.L) { const li = el('li', d.hat ? 'da' : '', L); el('span', '', li, d.n); el('small', '', li, d.hat ? 'erledigt' : d.wo); } }, zeit = () => { const s = Math.max(0, Math.ceil(S.t)); uhr.textContent = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; uhr.classList.toggle('knapp', s < 30); };
  const ende = (text, k) => { const s = S; S = null; Z.hidden = true; X.ziel(null); s.ok({ punkte: k.punkte, geld: k.geld, da: s.L.filter(d => d.hat).length, rest: Math.max(0, s.t) }); if (text) tip(text, 6); };
  const start = (t = 270) => new Promise(ok => { S = { L: waehle(), t, voll: t, ok }; Z.hidden = false; male(); zeit(); snd.click(); tip('Frau Petersen: „Vier Sachen, ich warte hier. Die Rolltreppe ist rechts den Gang runter.“', 6); });
  const abgeben = () => { const n = S.L.filter(d => d.hat).length, geld = 8 + n * 2 + Math.floor(Math.max(0, S.t) / 15), punkte = Math.max(1, Math.min(15, Math.round(n * 2 + S.t / S.voll * 11))); snd.jingle(true); ende(null, { punkte, geld }); msg('Alles besorgt', pick(DANK), 5); };
  // Knopf an der passenden Ladentür und bei Frau Petersen
  const nah = () => { if (me.car || G.state !== 'play') return null; if (S) { const q = W.laeden.near(me.x, me.z, 2.4), d = q?.stumm && S.L.find(d => !d.hat && d.arten.includes(q.k)); if (d) return [d.kurz + ' kaufen', () => { d.hat = 1; snd.jingle(true); male(); const alle = S.L.every(q => q.hat); tip(d.satz + (alle ? ' Das war alles, zurück zu Frau Petersen.' : ''), 5); if (alle) X.ziel({ x: O.x, z: O.z, i: W.nearest(O.x, O.z) }); }]; if (S.L.every(d => d.hat) && hyp(O.x - me.x, O.z - me.z) < 3 && me.y < 1.5) return ['Abgeben', abgeben]; } return null; };
  const step = dt => { if (!S || G.state !== 'play') return; S.t -= dt; zeit(); if (S.t <= 0) { snd.jingle(false); ende('Frau Petersen: „Mein Bus kommt. Den Rest hole ich morgen selbst.“', { punkte: S.L.filter(d => d.hat).length, geld: S.L.filter(d => d.hat).length * 2 }); } else if (!HU.drin(me.x, me.z) && hyp(O.x - me.x, O.z - me.z) > 160) ende('Einkauf abgebrochen. Frau Petersen fragt jetzt jemand anderen.', { punkte: 0, geld: 0 }); };
  return { start, nah, step, get liste() { return S?.L || null; }, weg() { if (S) { S = null; Z.hidden = true; } }, get an() { return !!S; }, beiOma: () => !me.car && me.y < 1.5 && hyp(O.x - me.x, O.z - me.z) < 2.6 };
}
