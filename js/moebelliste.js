// Was man fürs Zimmer kaufen kann. w ist der Wohnwert, er hebt morgens die Laune. Namen und Preise sind erfunden.
export const moebelListe = {
  kette: { n: 'Lichterkette GLÜMMER', p: 9, w: 3, s: 'Macht aus jeder Bude eine Bude mit Licht.' },
  poster: { n: 'Poster: Stadtplan und Periodensystem', p: 12, w: 2, s: 'Der Stadtplan stimmt. Gemessen.' },
  pflanze: { n: 'Zimmerpflanze ÜBERLEB', p: 14, w: 2, s: 'Für die Fensterbank. Verzeiht viel.' },
  nachttisch: { n: 'Nachttisch WECKNAH', p: 25, w: 2, s: 'Der Umzugskarton darf in Rente.' },
  teppich: { n: 'Teppich FUSSGLÜCK', p: 29, w: 3, s: 'Der Laminatboden war immer so ehrlich.' },
  vorhang: { n: 'Vorhänge PSSST', p: 32, w: 3, s: 'Die Nachbarn hatten sich gerade gewöhnt.' },
  regal: { n: 'Regal SCHIEFLAG mit Büchern', p: 39, w: 3, s: 'Hält bis zum ersten Buch. Meistens länger.' },
  pfanne: { n: 'Gusseiserne Pfanne OMA 2', p: 32, w: 0, s: 'Eine Portion mehr aus jeder Pfanne.' },
  tisch: { n: 'Schreibtisch KLAUSUR mit Stuhl', p: 79, w: 4, s: 'Lernen im eigenen Zimmer bringt mehr.' },
  schrank: { n: 'Kleiderschrank HAUFENWEG', p: 89, w: 4, s: 'Die Kleiderstange war ein Provisorium. Zwei Jahre.' },
  bett: { n: 'Bettgestell HOCHOBEN mit Matratze', p: 119, w: 6, s: 'Nie wieder vom Boden aufstehen. 12 Energie mehr.' }
};
export const wohnwert = l => Object.keys(l.moebel || {}).reduce((s, k) => s + (moebelListe[k]?.w || 0), 0);
