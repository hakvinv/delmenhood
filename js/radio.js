// Nur den gewählten Sender im PCM-Speicher halten. Die Uhr läuft auch
// beim Aussteigen weiter. Pause stoppt die AudioContext-Uhr.
export const stations = ['Radio aus', 'Delme Welle', 'Graft FM'];
export const titles = ['', 'Spätschicht', 'Nachtring'];
const files = ['Tuer', 'Spaetschicht', 'Nachtring'];

export function player(ctx, music, effects) {
  let selected = 0, live = null, pending, doorBuffer, cached;
  const level = ctx.createGain();
  level.connect(music);
  async function load(i, signal) {
    const url = new URL('../audio/' + files[i] + '.mp3', import.meta.url);
    const res = await fetch(url, {signal});
    if (!res.ok) throw Error(res.status);
    return ctx.decodeAudioData(await res.arrayBuffer());
  }
  load(0).then(b => { doorBuffer = b; }).catch(() => {});
  function door(open) {
    if (!doorBuffer) return false;
    const s = ctx.createBufferSource(), gain = ctx.createGain();
    gain.gain.value = .74;
    s.buffer = doorBuffer;
    s.connect(gain).connect(effects);
    s.start(ctx.currentTime, open ? 0 : 1, open ? 1 : .91);
    return true;
  }
  function stop() {
    if (!live) return;
    live.gain.gain.setTargetAtTime(0, ctx.currentTime, .085);
    live.s.stop(ctx.currentTime + .5);
    live = null;
  }
  async function tune(i) {
    selected = i;
    pending?.abort();
    stop();
    if (!i) return;
    pending = new AbortController();
    const {signal} = pending;
    try {
      if (cached?.i !== i) cached = null;
      const buffer = cached?.buffer || await load(i, signal);
      if (signal.aborted) return;
      cached = {i, buffer};
      const s = ctx.createBufferSource(), gain = ctx.createGain();
      s.buffer = buffer;
      s.loop = true;
      s.connect(gain).connect(level);
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(1, ctx.currentTime, .12);
      s.start(0, ctx.currentTime % buffer.duration);
      s.onended = () => { s.disconnect(); gain.disconnect(); };
      live = {s, gain};
    } catch {
      if (!signal.aborted) pending = null;
    }
  }
  let duck;
  function play(i, talk) {
    if (i !== selected) tune(i);
    if (duck !== talk) {
      duck = talk;
      level.gain.setTargetAtTime(talk ? .23 : 1, ctx.currentTime, .16);
    }
    return !i ? '' : live ? titles[i] : pending ? 'Lädt …' : 'Nicht verfügbar';
  }
  return {play, door};
}
