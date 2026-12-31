import {player, stations} from './radio.js';
export {stations};
let musG, ambG, output, drive, deck;
export let meter;
let A, master, power, sirG, sir, noise, mode = 1;
const buses = {};
export const levels = {music: 78, engine: 76, surroundings: 80, effects: 85};
export function mix(values, station) {
  if (Number.isInteger(station) && stations[station]) mode = station;
  for (const k of Object.keys(levels)) {
    if (Number.isFinite(values?.[k])) levels[k] = Math.min(100, Math.max(0, values[k]));
    if (A) buses[k].gain.setTargetAtTime(levels[k]/100, A.currentTime, .025);
  }
}
function bus() {
  const g = A.createGain();
  g.connect(output);
  return g;
}
export function start() {
  if (A) { A.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; A = new X(); output = A.createGain(); output.gain.value = .55; { const lim = A.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .2; output.connect(lim).connect(A.destination); meter = A.createAnalyser(); lim.connect(meter); }
  master = buses.effects = bus();
  drive = buses.engine = bus();
  buses.surroundings = bus();
  buses.music = bus();
  mix();
  deck = player(A, buses.music, master);
  musG = A.createGain(); musG.gain.value = 0; musG.connect(buses.music); ambG = A.createGain(); ambG.gain.value = .5; ambG.connect(buses.surroundings);
  sir = A.createOscillator(); sir.type = 'triangle'; sirG = A.createGain(); sirG.gain.value = 0; sir.connect(sirG).connect(master); sir.start();
  noise = A.createBuffer(1, A.sampleRate, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

}
export const mute = m => { if (output) output.gain.setTargetAtTime(m ? 0 : .55, A.currentTime, .012); };
export const pause = p => { if (A) p ? A.suspend() : A.resume(); };
// Harmonische Verbrennungsimpulse, Ansauggeräusch und Rollgeräusch laufen
// kontinuierlich. Der Schaltvorgang kommt direkt aus dem Antriebsmodell.
function motor(){
  const filter=A.createBiquadFilter(), gain=A.createGain();
  filter.type='lowpass';filter.Q.value=.72;gain.gain.value=0;
  filter.connect(gain).connect(drive);
  function source(partials,volume){
    const o=A.createOscillator(),level=A.createGain();
    level.gain.value=volume;
    o.setPeriodicWave(A.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials)));
    o.connect(level).connect(filter);o.start();return o;
  }
  return {
    low:source([0,.53,.9,.28,.25,.14,.08,.04,.05],.55),
    exhaust:source([0,.94,.46,.32,.13,.18,.09,.04,.07,.02,.04,.02],.8),
    intake:loop('bandpass',380,.85), tyres:loop('bandpass',990,.62),
    air:loop('lowpass',550,.5), gravel:loop('bandpass',185,.8),
    spray:loop('highpass',3100,.7), filter,gain
  };
}
export function engine(car,wet=0,inside=false){
  if(!A || (!car&&!power))return;
  const m=power ||= motor(), t=A.currentTime;
  const set=(param,value,time=.075)=>param.setTargetAtTime(value,t,time);
  if(!car){
    if(m.active){
      for(const node of [m.gain,m.intake,m.tyres,m.air,m.gravel,m.spray])set(node.gain,0);
      m.active=null;
    }
    return;
  }
  const heavy=car.type==='bus'||car.type==='bulli', sport=car.type==='sport';
  const rpm=car.rpm||820, speed=Math.min(1.7,Math.abs(car.f||0)/30);
  const load=car.load||0, cabin=inside?.54:1;
  const rate=rpm/60*(sport||car.type==='bus'?3:2)*(1+Math.sin(t*7.9)*.004);
  set(m.low.frequency,rate*.501,.042);
  set(m.exhaust.frequency,rate,.036);
  set(m.filter.frequency,(heavy?190:280)+rpm*.075+load*(inside?350:690));
  set(m.gain.gain,(heavy?.14:.112)+load*.125+speed*.018);
  set(m.intake.gain,.012+load*.11);
  set(m.tyres.gain,cabin*speed*(car.off?.055:.125));
  set(m.gravel.gain,cabin*speed*(car.off?.52:car.cobbles?.29:.04));
  set(m.spray.gain,cabin*speed*wet*.073);
  set(m.air.gain,cabin*speed*speed*.14,.22);
  if(m.active===car && m.gear!==car.gear){
    burst(t,.12,175,.22,'lowpass',drive);
    burst(t+.07,.056,870,.046,'bandpass',drive);
  }
  m.active=car;m.gear=car.gear;
}
export function siren(d) { if (!A) return; const t = A.currentTime; sir.frequency.setValueAtTime(Math.floor(t / .55) % 2 ? 580 : 435, t); sirG.gain.setTargetAtTime(d < 160 ? .13 * (1 - d / 160) : 0, t, .1); }
const burst = (T, dur, f, g, type, out) => { const s = A.createBufferSource(), q = A.createBiquadFilter(), a = A.createGain(); s.buffer = noise; q.type = type; q.frequency.value = f; a.gain.setValueAtTime(g, T); a.gain.exponentialRampToValueAtTime(.001, T + dur); s.connect(q).connect(a).connect(out); s.start(T, Math.random() * .5); s.stop(T + dur); };
export const crash = k => { if (A) { burst(A.currentTime, .15 + k * .35, 500 + k * 900, Math.min(.8, .15 + k), 'lowpass', master); } };
let lastSk = 0; export const skid = () => { if (A && A.currentTime - lastSk > .12) { lastSk = A.currentTime; burst(A.currentTime, .16, 1900, .05, 'bandpass', master); } };
const tone = (T, f, dur, g, type, out) => { const o = A.createOscillator(), a = A.createGain(); o.type = type; o.frequency.value = f; a.gain.setValueAtTime(0, T); a.gain.linearRampToValueAtTime(g, T + .015); a.gain.exponentialRampToValueAtTime(.001, T + dur); o.connect(a).connect(out); o.start(T); o.stop(T + dur + .05); };
export const jingle = ok => { if (A) (ok ? [523, 659, 784, 1047] : [392, 330, 262]).forEach((f, i) => tone(A.currentTime + i * .1, f, .35, .16, 'triangle', master)); };
export const blip = () => { if (A) tone(A.currentTime, 988, .15, .12, 'triangle', master); };
export const horn = () => { if (A) { tone(A.currentTime, 399, .32, .14, 'triangle', master); tone(A.currentTime+.012, 502, .31, .116, 'triangle', master); burst(A.currentTime,.028,950,.08,'bandpass',master); } };
export const nextStation = () => mode = (mode + 1) % stations.length;
export const station = () => mode;
const hz = n => 440 * 2 ** ((n - 69) / 12);
export function radio(inCar, talk) {
  return deck?.play(inCar && musOn && levels.music ? mode : 0, talk) || '';
}

// Vorbeifahrt des nächsten rollenden Fahrzeugs, Kamerarichtung als Stereomitte.
let trafficBed, nextTraffic = 0;
export function traffic(cars, me, yaw, inside) {
  if (!A || A.currentTime < nextTraffic) return;
  const t = A.currentTime;
  nextTraffic = t + .055;
  if (!trafficBed) {
    const pan = A.createStereoPanner();
    pan.connect(buses.surroundings);
    trafficBed = {pan, low:loop('lowpass', 280, .75, pan), high:loop('bandpass', 1450, .65, pan)};
  }
  let energy = 0, side = 0;
  for (const c of cars) {
    if (!c.driver || c === me.car || c.type === 'rad') continue;
    const x = c.x-me.x, z = c.z-me.z, d = Math.hypot(x,z);
    if (d >= 37) continue;
    const k = Math.min(1, Math.abs(c.f||0)/13) * (1-d/37)**2;
    if (k <= energy) continue;
    energy = k;
    side = (z*Math.sin(yaw)-x*Math.cos(yaw))/Math.max(1,d);
  }
  const {pan,low,high} = trafficBed;
  pan.pan.setTargetAtTime(side*.88,t,.065);
  low.gain.setTargetAtTime(energy*(inside?.14:.34),t,.08);
  high.gain.setTargetAtTime(energy*(inside?.033:.13),t,.06);
}

let lastShot = 0; export const shot = k => { if (!A || A.currentTime - lastShot < .03) return; lastShot = A.currentTime; const T = A.currentTime; burst(T, .09, 2600, .55 * k, 'lowpass', master); burst(T + .01, .3, 480, .4 * k, 'lowpass', master); };
export const ding = () => { if (A) tone(A.currentTime, 1760, .12, .14, 'square', master); };
export const gulp = () => { if (A) for (let i = 0; i < 3; i++) tone(A.currentTime + i * .16, 190 - i * 25, .1, .25, 'sine', master); };

// ---------- Geräusche
const glide = (T, a, b, dur, g, type, out = master, vib = 0) => { const o = A.createOscillator(), v = A.createGain(); o.type = type; o.frequency.setValueAtTime(Math.max(20, a), T); o.frequency.exponentialRampToValueAtTime(Math.max(20, b), T + dur); if (vib) { const l = A.createOscillator(), m = A.createGain(); l.frequency.value = 6.5; m.gain.value = vib; l.connect(m).connect(o.frequency); l.start(T); l.stop(T + dur + .1); } v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g, T + .012); v.gain.setValueAtTime(g, T + dur * .6); v.gain.exponentialRampToValueAtTime(.001, T + dur); o.connect(v).connect(out); o.start(T); o.stop(T + dur + .05); };
const now = () => A.currentTime, rr = (a, b) => a + Math.random() * (b - a);
export const click = () => { if (A) tone(now(), 660, .05, .1, 'square', master); };
export const foot = (soft, run) => { if (A) { const T = now(); burst(T, soft ? .09 : .05, soft ? rr(700, 1000) : rr(1500, 2300), (soft ? .13 : .1) * (run ? 1.5 : 1), soft ? 'lowpass' : 'bandpass', master); if (!soft) tone(T, rr(85, 110), .05, .12, 'sine', master); } };
export const jump = () => { if (A) glide(now(), 240, 620, .2, .13, 'sine'); };
export const land = () => { if (A) { burst(now(), .12, 420, .3, 'lowpass', master); tone(now(), 70, .12, .3, 'sine', master); } };
export const door = open => { if (A && !deck.door(open)) { const T = now(); burst(T, .05, 2400, .16, 'bandpass', master); burst(T + (open ? .1 : .16), .14, 320, .6, 'lowpass', master); if (!open) for (let i = 0; i < 4; i++) burst(T + .35 + i * .09, .07, 700, .16, 'bandpass', master); } };
export const cash = () => { if (A) { const T = now(); burst(T, .04, 3500, .2, 'highpass', master); tone(T + .06, 1568, .5, .12, 'triangle', master); tone(T + .14, 2093, .6, .12, 'triangle', master); for (let i = 0; i < 4; i++) tone(T + .2 + i * .045, rr(3200, 4800), .09, .04, 'square', master); } };
export const splash = () => { if (A) { const T = now(); burst(T, .7, 900, .6, 'lowpass', master); burst(T + .05, .5, 3000, .25, 'highpass', master); for (let i = 0; i < 6; i++) glide(T + .3 + i * .11, rr(300, 500), rr(700, 1100), .08, .08, 'sine'); } };
export const burp = () => { if (A) { const T = now(); glide(T, 125, 62, .55, .3, 'sawtooth', master, 26); burst(T, .5, 380, .16, 'lowpass', master); } };
export const reload = () => { if (A) { const T = now(); for (const [t, f] of [[0, 1900], [.32, 1300], [.62, 2300], [.74, 1500]]) burst(T + t, .05, f, .3, 'bandpass', master); } };
export const dry = () => { if (A) burst(now(), .03, 2600, .14, 'bandpass', master); };
export const ouch = (k = 1) => { if (A) { const f = rr(190, 330); glide(now(), f * 1.4, f * .7, .24, .2 * k, 'sawtooth', master, 14); } };
export const scream = k => { if (A) { const f = rr(420, 760); glide(now(), f, f * 1.7, .16, .1 * k, 'sawtooth', master, 18); glide(now() + .16, f * 1.7, f * .9, .4, .1 * k, 'sawtooth', master, 30); } };
export const fall = () => { if (A) { glide(now(), 900, 160, .5, .12, 'sine'); burst(now() + .48, .16, 300, .5, 'lowpass', master); } };
export const quack = (k = 1) => { if (A) { const n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) { const T = now() + i * .19, o = A.createOscillator(), q = A.createBiquadFilter(), v = A.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(rr(230, 260), T); o.frequency.exponentialRampToValueAtTime(150, T + .15); q.type = 'bandpass'; q.Q.value = 5; q.frequency.setValueAtTime(1250, T); q.frequency.linearRampToValueAtTime(800, T + .15); v.gain.setValueAtTime(.5 * k, T); v.gain.exponentialRampToValueAtTime(.001, T + .17); o.connect(q).connect(v).connect(ambG); o.start(T); o.stop(T + .2); } } };
const bird = k => { const T = now(), n = 2 + Math.random() * 5 | 0, f = rr(2300, 4300); for (let i = 0; i < n; i++) glide(T + i * rr(.09, .15), f * rr(.85, 1.1), f * rr(.95, 1.4), .07, .07 * k, 'sine', ambG); };
const cricket = () => { const T = now(), f = rr(4100, 4500); for (let i = 0; i < 5; i++) tone(T + i * .055, f, .035, .035, 'square', ambG); };
const owl = () => { const T = now(); glide(T, 390, 340, .35, .16, 'sine', ambG); glide(T + .6, 370, 400, .15, .12, 'sine', ambG); glide(T + .8, 400, 330, .7, .16, 'sine', ambG, 6); };
export const flatter = (k = 1) => { if (A) { const T = now(); for (let i = 0; i < 9; i++) burst(T + i * .055 + Math.random() * .02, .045, rr(700, 1500), .16 * k * (1 - i / 11), 'bandpass', master); } };
export const wuff = (s = 1) => { if (A) { const T = now(), f = 520 / (s + .35); for (let i = 0; i < 1 + (Math.random() * 2 | 0); i++) { glide(T + i * .24, f * 1.1, f * .55, .11, .16, 'sawtooth', master); burst(T + i * .24, .08, f * 2.4, .16, 'bandpass', master); } } };
const dog = () => { const T = now(); for (let i = 0; i < 2 + Math.random() * 2; i++) { glide(T + i * .32, 420, 210, .12, .1, 'sawtooth', ambG); burst(T + i * .32, .1, 900, .12, 'bandpass', ambG); } };
export const bell = n => { if (A) for (let i = 0; i < n; i++) for (const [m, g] of [[1, .22], [2.02, .1], [2.76, .08], [4.1, .04]]) tone(now() + i * 1.5, 262 * m, 2.6, g, 'sine', ambG); };
export const train = k => { if (A) { const T = now(); for (const t of [0, .13]) burst(T + t, .1, 260, .45 * k, 'lowpass', ambG); burst(T, .5, 700, .1 * k, 'bandpass', ambG); } };
// Gebrabbel zu den Dialogen: jede Figur hat ihre eigene Tonlage
let bab = 0; export const babble = (who, len) => { if (!A) return; const T0 = now(), my = ++bab, base = { Kalle: 105, Mona: 235, Du: 160 }[who.split(' ')[0]] || 140 + who.length * 13; for (let i = 0; i < Math.min(16, 3 + len / 8); i++) setTimeout(() => { if (my !== bab || A.state !== 'running') return; const T = now(), o = A.createOscillator(), q = A.createBiquadFilter(), v = A.createGain(), f = base * rr(.86, 1.25); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, T); o.frequency.linearRampToValueAtTime(f * rr(.85, 1.2), T + .1); q.type = 'bandpass'; q.Q.value = 3.5; q.frequency.setValueAtTime(rr(450, 1500), T); q.frequency.linearRampToValueAtTime(rr(450, 1500), T + .1); v.gain.setValueAtTime(.42, T); v.gain.exponentialRampToValueAtTime(.001, T + .12); o.connect(q).connect(v).connect(master); o.start(T); o.stop(T + .14); }, i * 105); };
export const hush = () => { bab++; };

// ---------- Umgebung: Vögel und Enten am Tag, Grillen und Eule nachts, Glocke zur vollen Stunde
let tA = 2, tT = 0, hr = -1; export function ambient(o, dt) {
  if (!A || A.state !== 'running') return; const h = Math.floor(o.hour % 24); if (hr >= 0 && h !== hr && o.church < 900) { ambG.gain.value = .5; bell(Math.min(4, h % 12 || 12)); } hr = h;
  if ((tT -= dt) <= 0) { tT = .55; if (o.train < 130 && o.trainV > 2) train(1 - o.train / 130); }
  if ((tA -= dt) > 0) return; tA = o.park ? rr(.7, 2.4) : rr(2, 6); const r = Math.random(), k = o.car ? .35 : 1; if (o.night > .6) r < .7 ? cricket() : r < .8 ? owl() : r < .9 && dog(); else if (o.park && r < .3) quack(k); else if (r < .85) bird(k); else if (!o.park) dog();
}

// ---------- Hintergrundmusik: schräge Blaskapelle, komplett erzeugt
let lastC = 0, musOn = true, mNext = 0, mStep = 0, mMode = '', mel = []; export const music = v => (musOn = v ?? !musOn);
const SC = { dur: [0, 2, 4, 5, 7, 9, 11], moll: [0, 2, 3, 5, 7, 8, 11], klez: [0, 1, 4, 5, 7, 8, 10] };
const MU = { // Stil: Tempo je Achtel, Skala, Grundton, Akkordstufen, Takt in Achteln
  bummel: { t: .2, s: 'dur', k: 53, c: [0, 0, 3, 4, 0, 5, 4, 0], n: 8 }, park: { t: .235, s: 'dur', k: 55, c: [0, 3, 0, 4, 5, 3, 4, 0], n: 8 }, nacht: { t: .27, s: 'moll', k: 50, c: [0, 0, 5, 4, 0, 3, 4, 0], n: 8 }, jagd: { t: .128, s: 'klez', k: 52, c: [0, 0, 1, 0, 3, 3, 1, 0], n: 8 }, suff: { t: .25, s: 'dur', k: 51, c: [0, 4, 0, 3, 0, 1, 4, 0], n: 6 }, ruhe: { t: .37, s: 'dur', k: 49, c: [0, 5, 3, 4, 2, 5, 1, 4], n: 8 }, fahrt: { t: .165, s: 'dur', k: 50, c: [0, 0, 3, 0, 4, 3, 0, 4], n: 8 } };
const deg = (M, d) => { const S = SC[M.s], o = Math.floor(d / 7); return M.k + o * 12 + S[(d % 7 + 7) % 7]; };
const newMel = M => { const mot = []; let d = 7 + (Math.random() * 4 | 0); for (let i = 0; i < M.n; i++) { mot.push(Math.random() < (i % 2 ? .45 : .82) ? d : null); d += [-2, -1, -1, 1, 1, 2, 3, -3][Math.random() * 8 | 0]; d = Math.max(5, Math.min(14, d)); } const alt = mot.map(v => v === null ? null : v + (Math.random() < .5 ? 1 : -1)); const end = mot.map((v, i) => i < M.n / 2 ? v : i === M.n / 2 ? 7 : null); return [mot, alt, mot, end]; };
const tuba = (T, n, d, g) => { glide(T, hz(n) * .94, hz(n), d, g, 'triangle', musG); tone(T, hz(n) * 2, d * .7, g * .16, 'sawtooth', musG); };
const quetsche = (T, n, d, g, det) => { for (const x of [-1, 1]) tone(T, hz(n) * (1 + x * det), d, g, 'square', musG); };
const kazoo = (T, n, d, g, w) => { const o = A.createOscillator(), q = A.createBiquadFilter(), v = A.createGain(), l = A.createOscillator(), m = A.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(n) * .93, T); o.frequency.exponentialRampToValueAtTime(hz(n), T + .06); l.frequency.value = 5.6; m.gain.value = hz(n) * w; l.connect(m).connect(o.frequency); q.type = 'bandpass'; q.frequency.value = 1500; q.Q.value = 1.4; v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g, T + .03); v.gain.setValueAtTime(g, T + d * .7); v.gain.linearRampToValueAtTime(0.0001, T + d); o.connect(q).connect(v).connect(musG); for (const z of [o, l]) { z.start(T); z.stop(T + d + .05); } };
const pfiff = (T, n, d, g) => glide(T, hz(n) * .97, hz(n), d, g, 'sine', musG, hz(n) * .012), holz = (T, f, g) => tone(T, f, .05, g, 'triangle', musG), xylo = (T, n, g) => { tone(T, hz(n), .22, g, 'triangle', musG); tone(T, hz(n) * 4, .06, g * .4, 'sine', musG); };
const flaeche = (T, n, d, g) => { for (const x of [-1, 1]) { const o = A.createOscillator(), q = A.createBiquadFilter(), v = A.createGain(); o.type = 'sawtooth'; o.frequency.value = hz(n) * (1 + x * .0032); q.type = 'lowpass'; q.frequency.setValueAtTime(420, T); q.frequency.linearRampToValueAtTime(980, T + d * .45); q.frequency.linearRampToValueAtTime(380, T + d); v.gain.setValueAtTime(0, T); v.gain.linearRampToValueAtTime(g, T + d * .28); v.gain.setValueAtTime(g, T + d * .7); v.gain.linearRampToValueAtTime(0, T + d); o.connect(q).connect(v).connect(musG); o.start(T); o.stop(T + d + .05); } };
const epiano = (T, n, d, g) => { tone(T, hz(n), d, g, 'sine', musG); tone(T, hz(n) * 2.001, d * .5, g * .22, 'sine', musG); tone(T, hz(n) * 7.01, .07, g * .07, 'sine', musG); };
const sub = (T, n, d, g) => { tone(T, hz(n), d, g, 'sine', musG); tone(T, hz(n) * 2, d * .6, g * .13, 'triangle', musG); };
// Naturflächen für die ruhigen Momente: Wasser am Ufer und Wind in den Bäumen
let waG, wiG, wT = 0; export function natur(wasser, wind) { if (!A || A.state !== 'running') return; waG ||= loop('lowpass', 620, .8, buses.surroundings); wiG ||= loop('bandpass', 380, .6, buses.surroundings); const t = now(); waG.gain.setTargetAtTime(wasser * (.075 + .045 * Math.sin(t * .9) * Math.sin(t * .37)), t, .6); wiG.gain.setTargetAtTime(wind * (.05 + .035 * Math.sin(t * .23) + .02 * Math.sin(t * .61)), t, .9); if (wasser > .5 && t > wT) { wT = t + rr(1.4, 4.5); glide(t, rr(380, 620), rr(700, 1100), .09, .035, 'sine', buses.surroundings); } }
export const plopp = () => { if (A) { const T = now(); glide(T, 320, 900, .11, .2, 'sine'); burst(T, .14, 1200, .16, 'lowpass', master); } };
export const schlag = () => { if (A) { const T = now(); burst(T, .55, 700, .2, 'lowpass', master); burst(T + .08, .3, 2400, .07, 'bandpass', master); } };
export const kurbel = () => { if (A) for (let i = 0; i < 9; i++) burst(now() + i * .07, .02, 3200, .09, 'bandpass', master); };
export const klick = () => { if (A) { burst(now(), .03, 3200, .3, 'bandpass', master); burst(now() + .07, .04, 1900, .25, 'bandpass', master); } };
export function score(o) { // o: heat, fight, beer, night, park, car, talk
  if (!A || A.state !== 'running') return; const quiet = o.car && !(o.ruhe && !mode); musG.gain.setTargetAtTime(!musOn || quiet ? 0 : (o.talk ? .045 : .155) * (o.leise ?? 1), now(), .25); if (!musOn || quiet) { mNext = 0; return; }
  const want = o.ruhe ? 'ruhe' : o.heat || o.fight ? 'jagd' : o.beer > 1.5 ? 'suff' : o.car ? 'fahrt' : o.night > .6 ? 'nacht' : o.park ? 'park' : 'bummel'; if (mNext < now()) mNext = now() + .06;
  const ah = Math.max(.3, Math.min(1.4, (now() - lastC) * 2)); lastC = now(); while (mNext < now() + ah) {
    if (want !== mMode && mStep % (MU[mMode]?.n || 1) === 0) { mMode = want; mStep = 0; mel = newMel(MU[want]); } const M = MU[mMode], s = mStep % M.n, bar = Math.floor(mStep / M.n), c = M.c[bar % 8], T = mNext + (s % 2 ? M.t * .12 : 0), drunk = mMode === 'suff', w = drunk ? Math.sin(mStep * .37) * .8 : 0;
    if (mStep && mStep % (M.n * 16) === 0) mel = newMel(M); const ch = [c, c + 2, c + 4].map(d => deg(M, d) + 12 + w), m = mel[Math.floor(bar) % 4]?.[s], solo = Math.floor(bar / 8) % 3, n = m === null || m === undefined ? null : deg(M, m) + 12 + w, dn = M.t * (Math.random() < .3 ? 1.7 : .9);
    if (mMode === 'ruhe') { // Lo-Fi: Flächen, E-Piano, weicher Bass, Besen und etwas Knistern
      const sw = s % 2 ? M.t * .16 : 0, V = [c, c + 2, c + 4, c + 6].map(d => deg(M, d) + 12); if (s === 0) { for (const x of V) flaeche(T, x, M.t * 8.6, .05); sub(T, deg(M, c) - 12, M.t * 3.2, .5); } if (s === 5) sub(T + sw, deg(M, c + (bar % 2 ? 4 : 0)) - 12, M.t * 1.6, .34);
      if (s === 0 || s === 3 || (s === 6 && bar % 2)) V.forEach((x, i) => epiano(T + sw + i * .018, x + (i === 0 && bar % 4 === 3 ? 12 : 0), M.t * 3.4, .1 - i * .012)); if (s % 4 === 2) burst(T, .16, 1700, .075, 'bandpass', musG); if (s % 4 === 0) { glide(T, 96, 44, .2, .3, 'sine', musG); } burst(T + sw, .045, 7200, s % 2 ? .028 : .017, 'highpass', musG); if (Math.random() < .5) burst(T + Math.random() * M.t, .012, 3800 + Math.random() * 3000, .03, 'bandpass', musG);
      if (n !== null && bar % 8 > 1 && Math.random() < .62) { const p = [0, 2, 4, 7, 9][((m % 5) + 5) % 5] + M.k + 24 + (m > 10 ? 12 : 0) - 12; epiano(T + sw, p, M.t * 3, .15); epiano(T + sw + M.t * 3, p, M.t * 2, .045); }
    } else if (M.n === 6) { if (s === 0) tuba(T, deg(M, c) - 12 + w, M.t * 1.7, .6); if (s === 2 || s === 4) for (const x of ch) quetsche(T, x, M.t * .7, .045, .014); if (n !== null && s % 2 === 0) kazoo(T, n, M.t * 1.8, .4, .03); if (s === 5 && Math.random() < .12) { glide(T, 125, 65, .4, .3, 'sawtooth', musG, 25); } }
    else if (mMode === 'nacht') { if (s === 0 || s === 4) tuba(T, deg(M, s ? c + 4 : c) - 12, M.t * .5, .5); if (s === 2 || s === 6) for (const x of ch) xylo(T, x, .09); if (n !== null) solo === 1 ? pfiff(T, n + 12, dn * 1.5, .13) : xylo(T, n, .26); if (s === 7 && bar % 4 === 3) for (let i = 0; i < 4; i++) holz(T + i * .05, 900 - i * 110, .2); }
    else { if (s % 4 === 0) tuba(T, deg(M, s ? c + 4 : c) - 12, M.t * 1.1, .6); if (s % 4 === 2) { for (const x of ch) quetsche(T, x, M.t * .55, .042, .006); burst(T, .06, 2600, .2, 'bandpass', musG); } if (mMode === 'jagd' && s % 2) burst(T, .03, 6500, .16, 'highpass', musG); if (mMode === 'jagd' && s === 6 && bar % 2) burst(T, .12, 1700, .5, 'bandpass', musG); if (n !== null) solo === 0 ? kazoo(T, n, dn, .38, .018) : solo === 1 ? pfiff(T, n + 12, dn, .15) : xylo(T, n + 12, .24); if (mMode === 'park' && s === 7 && bar % 4 === 3) quack(.5); if (s === 7 && bar % 8 === 7) glide(T, 380, 1500, M.t * 1.4, .16, 'sine', musG); if (s === 3 && bar % 8 === 3) { holz(T, 1150, .25); holz(T + M.t / 2, 850, .25); } }
    mStep++; mNext += M.t;
  }
}
export const _state = () => ({ mMode, mStep, g: musG?.gain.value, st: A?.state });

let rnG, roG; const loop = (type, f, q, out = drive) => { const s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(out); s.start(); return g; };
export const rain = k => { if (!A) return; rnG ||= loop('bandpass', 2600, .5, buses.surroundings); rnG.gain.setTargetAtTime(k * .16, now(), .4); };
export const rotor = k => { if (!A) return; if (!roG) { roG = loop('lowpass', 260, 1, master); const l = A.createOscillator(), m = A.createGain(), t = A.createGain(); l.type = 'sawtooth'; l.frequency.value = 13; m.gain.value = .6; roG.disconnect(); roG.connect(t).connect(master); t.gain.value = .6; l.connect(m).connect(t.gain); l.start(); } roG.gain.setTargetAtTime(k * .8, now(), .2); };
export const thunder = d => { if (A) { const T = now() + d; burst(T, .35, 1400, .5 / (1 + d * .4), 'lowpass', master); burst(T + .1, 2.8, 160, .9 / (1 + d * .3), 'lowpass', master); burst(T + .9, 2, 110, .6, 'lowpass', master); } };
export const bike = () => { if (A) for (const t of [0, .16]) { tone(now() + t, 2350, .5, .12, 'sine', master); tone(now() + t, 3120, .4, .07, 'sine', master); } };

// Frühe Reflexionen an Betonwänden. Nur der Motorbus speist die Verzögerung.
let room;
export function underpass(cover){
  if(!A || (!room && cover<.01))return;
  if(!room){
    const send=A.createGain(),filter=A.createBiquadFilter();
    filter.type='lowpass';filter.frequency.value=1850;
    send.gain.value=0;
    drive.connect(send).connect(filter);
    for(const [seconds,pan,level] of [[.023,-.54,.30],[.041,.54,.24],[.078,.12,.14]]){
      const delay=A.createDelay(.1),p=A.createStereoPanner(),gain=A.createGain();
      delay.delayTime.value=seconds;p.pan.value=pan;gain.gain.value=level;
      filter.connect(delay).connect(p).connect(gain).connect(output);
    }
    room=send;
  }
  if(Math.abs((room.last||0)-cover)<.003)return;
  room.gain.setTargetAtTime(cover,A.currentTime,.034);
  room.last=cover;
}
export const roh = () => A && A.state === 'running' ? { A, out: master, noise } : null; // Zugang für klang.js
