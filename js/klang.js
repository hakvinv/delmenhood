import * as snd from './audio.js';
// Geräusche für Wohnung, Mensa, Bahnsteig und Freizeit. Alles gerechnet, keine Aufnahmen.
// Läuft über dieselbe Klangkette wie der Rest (audio.js: roh), also gelten Pause und Stummschaltung.
const rr = (a, b) => a + Math.random() * (b - a), an = () => snd.roh?.() || null;
const stoss = (q, T, d, f, g, typ = 'bandpass', Q = 1) => { const s = q.A.createBufferSource(), b = q.A.createBiquadFilter(), a = q.A.createGain(); s.buffer = q.noise; b.type = typ; b.frequency.value = f; b.Q.value = Q; a.gain.setValueAtTime(g, T); a.gain.exponentialRampToValueAtTime(.001, T + d); s.connect(b).connect(a).connect(q.out); s.start(T, Math.random() * .5); s.stop(T + d + .02); };
const ton = (q, T, f, d, g, typ = 'sine', bis = f) => { const o = q.A.createOscillator(), a = q.A.createGain(); o.type = typ; o.frequency.setValueAtTime(f, T); if (bis !== f) o.frequency.exponentialRampToValueAtTime(bis, T + d); a.gain.setValueAtTime(0, T); a.gain.linearRampToValueAtTime(g, T + .012); a.gain.exponentialRampToValueAtTime(.001, T + d); o.connect(a).connect(q.out); o.start(T); o.stop(T + d + .05); };
const mach = f => (...a) => { const q = an(); if (q) f(q, q.A.currentTime, ...a); };
// Dauergeräusche: pegel('pfanne', 0..1). Jede Schleife entsteht beim ersten Mal und bleibt dann stumm liegen
const ART = { pfanne: ['highpass', 3600, .4, .16], dusche: ['bandpass', 2100, .35, .3], rollen: ['lowpass', 210, .6, .9], bremse: ['bandpass', 3100, 9, .12], kugel: ['lowpass', 320, .8, .8], menge: ['bandpass', 760, .5, .22], bohrer: ['bandpass', 1500, 2.4, .3], wasser: ['bandpass', 1300, .6, .2] }, L = {};
export const pegel = (n, v) => { const q = an(); if (!q) return; let l = L[n]; if (!l) { if (v <= 0) return; const a = ART[n], s = q.A.createBufferSource(), b = q.A.createBiquadFilter(), g = q.A.createGain(); s.buffer = q.noise; s.loop = true; b.type = a[0]; b.frequency.value = a[1]; b.Q.value = a[2]; g.gain.value = 0; s.connect(b).connect(g).connect(q.out); s.start(); l = L[n] = { g, k: a[3] }; if (n === 'bohrer') { const o = q.A.createOscillator(), m = q.A.createGain(); o.type = 'sawtooth'; o.frequency.value = 94; m.gain.value = .5; o.connect(m).connect(g); o.start(); } } l.g.gain.setTargetAtTime(Math.max(0, v) * l.k, q.A.currentTime, .09); };
export const stille = () => { for (const n in L) pegel(n, 0); };
export const kauen = mach((q, T) => { for (let i = 0; i < 3; i++) stoss(q, T + i * .13, .06, rr(700, 1500), .22 - i * .04); });
export const klirr = mach((q, T, k = 1) => { for (const f of [2650, 3920, 5300]) ton(q, T, f * rr(.97, 1.03), .16, .05 * k, 'triangle'); });
export const scherben = mach((q, T) => { for (let i = 0; i < 9; i++) ton(q, T + rr(0, .32), rr(2200, 6200), .14, .06, 'triangle'); stoss(q, T, .3, 4200, .35, 'highpass'); });
export const karte = mach((q, T) => { stoss(q, T, .09, 2600, .22); stoss(q, T + .07, .05, 4200, .12); });
export const zahn = mach((q, T) => stoss(q, T, .1, 5200, .13, 'bandpass', 1.6));
export const piep = mach((q, T, hoch = 1) => ton(q, T, hoch ? 1980 : 420, hoch ? .13 : .26, .1, 'square'));
export const tuer = mach((q, T) => { for (let i = 0; i < 3; i++) ton(q, T + i * .24, 1760, .15, .09, 'triangle'); stoss(q, T + .75, .5, 520, .3, 'lowpass'); });
export const gong = mach((q, T) => { [[0, 659], [.32, 523], [.64, 784]].forEach(([t, f]) => { ton(q, T + t, f, 1.1, .11); ton(q, T + t, f * 2, .5, .03); }); });
export const stossen = mach((q, T, k = 1) => { stoss(q, T, .07, 210, .5 * k, 'lowpass'); stoss(q, T + .1, .07, 170, .42 * k, 'lowpass'); });
export const kick = mach((q, T, k = 1) => { ton(q, T, 170, .16, .5 * k, 'sine', 55); stoss(q, T, .05, 1500, .28 * k); });
export const holz = mach((q, T, n = 1) => { for (let i = 0; i < Math.min(12, n); i++) { const t = T + i * rr(.012, .05); stoss(q, t, .05, rr(900, 1900), .42, 'bandpass', 3); ton(q, t, rr(520, 980), .07, .11, 'triangle'); } });
export const dart = mach((q, T) => { stoss(q, T, .05, 520, .5, 'lowpass'); ton(q, T, 310, .05, .12, 'square', 180); });
export const jubel = mach((q, T, k = 1) => { for (let i = 0; i < 7; i++) stoss(q, T + i * .07, 1.1, rr(600, 1500), .11 * k, 'bandpass', .7); for (let i = 0; i < 10 * k; i++) ton(q, T + rr(.05, .7), rr(320, 760), .34, .022, 'sawtooth', rr(380, 900)); });
export const klatsch = mach((q, T, n = 16) => { for (let i = 0; i < n; i++) stoss(q, T + rr(0, 1.3), .03, rr(1100, 2300), .2); });
export const platsch = mach((q, T, k = 1) => { stoss(q, T, .9, 620, .85 * k, 'lowpass'); stoss(q, T + .03, .6, 2600, .4 * k, 'highpass'); for (let i = 0; i < 8; i++) ton(q, T + .3 + i * .08, rr(280, 520), .09, .06, 'sine', rr(620, 1100)); });
export const miau = mach((q, T) => { const o = q.A.createOscillator(), b = q.A.createBiquadFilter(), a = q.A.createGain(); o.type = 'sawtooth'; const f = rr(.92, 1.12); o.frequency.setValueAtTime(430 * f, T); o.frequency.linearRampToValueAtTime(690 * f, T + .18); o.frequency.linearRampToValueAtTime(390 * f, T + .62); b.type = 'bandpass'; b.Q.value = 3; b.frequency.setValueAtTime(900, T); b.frequency.linearRampToValueAtTime(1900, T + .2); b.frequency.linearRampToValueAtTime(800, T + .6); a.gain.setValueAtTime(0, T); a.gain.linearRampToValueAtTime(.2, T + .09); a.gain.exponentialRampToValueAtTime(.001, T + .66); o.connect(b).connect(a).connect(q.out); o.start(T); o.stop(T + .7); });
export const klingel = mach((q, T) => { ton(q, T, 830, .8, .17); ton(q, T, 1660, .4, .05); ton(q, T + .42, 622, 1.1, .17); ton(q, T + .42, 1244, .5, .05); });
export const brumm = mach((q, T) => { for (const t of [0, .28]) for (let i = 0; i < 7; i++) ton(q, T + t + i * .028, 155, .03, .09, 'square'); });
export const tuete = mach((q, T) => { for (let i = 0; i < 9; i++) stoss(q, T + rr(0, .5), .03, rr(3000, 6500), .13); });
export const spuelung = mach((q, T) => { stoss(q, T, 2.4, 900, .4, 'lowpass'); stoss(q, T + .2, 1.6, 2300, .18); ton(q, T + 1.6, 220, .6, .07, 'sine', 90); });
export const pixel = mach((q, T, f = 520, bis = 780, d = .09) => ton(q, T, f, d, .07, 'square', bis));
export const note = mach((q, T, f) => { ton(q, T, f, .55, .16, 'triangle'); ton(q, T, f * 2, .3, .04); });
// Möwe: drei fallende Schreie
export const moewe = mach((q, T, k = 1) => { for (let i = 0; i < 3; i++) { const t = T + i * .26, o = q.A.createOscillator(), b = q.A.createBiquadFilter(), a = q.A.createGain(), f = rr(.94, 1.08); o.type = 'sawtooth'; o.frequency.setValueAtTime(880 * f, t); o.frequency.linearRampToValueAtTime(1480 * f, t + .06); o.frequency.exponentialRampToValueAtTime(760 * f, t + .23); b.type = 'bandpass'; b.frequency.value = 1900; b.Q.value = 1.4; a.gain.setValueAtTime(.0001, t); a.gain.linearRampToValueAtTime(.2 * k, t + .03); a.gain.exponentialRampToValueAtTime(.001, t + .25); o.connect(b).connect(a).connect(q.out); o.start(t); o.stop(t + .27); } });
