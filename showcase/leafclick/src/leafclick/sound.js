// Synthesize short mono contacts locally. No requests, recordings or timers.
let ctx;
const cache = new Map();
let lastDown = -1, lastUp = -1;

// Call synchronously from the first pointer/key gesture, before any await.
export function warmAudio() {
  try {
    const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctx) return;
    const fresh = !ctx || ctx.state === 'closed';
    if (fresh) {
      try { ctx = new Ctx({latencyHint: 'interactive'}); }
      catch { ctx = new Ctx(); }
      lastDown = lastUp = -1;
      cache.clear();
    }
    if (ctx.state !== 'running') ctx.resume()?.catch(() => {});
    if (fresh || ctx.state === 'interrupted') {
      // Older iOS WebKit also needs a source started inside the gesture.
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      s.connect(ctx.destination);
      s.start(0);
    }
    return ctx;
  } catch { /* Keep the controls usable when audio is unavailable. */ }
}

const switches = {
  // Pitch multiplier, high-frequency contact, decay, peak.
  brown: [1.00, .68, 1.00, .52],
  blue:  [1.09, .96,  .91, .56],
  red:   [ .91, .51, 1.06, .48],
  silent:[ .84, .16,  .47, .22]
};

function render(kind, low, up) {
  const sr = ctx.sampleRate;
  const b = ctx.createBuffer(1, Math.ceil(sr * .118), sr);
  const x = b.getChannelData(0);
  const [tone, hard, decay, peak] = switches[kind];
  const pitch = tone * (low ? 1.27 : 1) * (up ? 1.16 : 1);
  const life = decay * (low ? .74 : 1) * (up ? .78 : 1);
  const index = ms => Math.round(ms * sr / 1000);

  // Two one-pole filters bound the noise of sliding plastic and short impacts.
  function noise(ms, duration, level, lower, upper) {
    const lo = 1 - Math.exp(-6.283 * lower / sr);
    const hi = 1 - Math.exp(-6.283 * upper / sr);
    const fall = Math.exp(-1000 / (duration * sr));
    let a = 0, c = 0, env = level, attack = 1;
    for (let i = index(ms); i < x.length && env > .0001; i++) {
      const v = Math.random() * 2 - 1;
      a += hi * (v - a);
      c += lo * (v - c);
      x[i] += (a - c) * env * (1 - attack);
      attack *= .76;
      env *= fall;
    }
  }

  // A short impulse excites the cavity, plate, keycap and spring. Oscillators
  // start at zero and decay independently, with a little part-to-part variation.
  function ring(ms, hz, duration, level) {
    const w = 6.283 * hz * (.985 + Math.random() * .03) / sr;
    if (w > 2.86) return;
    const r = Math.exp(-1000 / (duration * sr));
    const k = 2 * r * Math.cos(w);
    let a = 0, c = -level * Math.sin(w);
    const end = Math.min(x.length, index(ms + 8 * duration));
    for (let i = index(ms); i < end; i++) {
      const v = k * a - r * r * c;
      x[i] += v;
      c = a;
      a = v;
    }
  }

  const at = (low ? .61 : 1) * (kind === 'blue' ? 10 : 6);
  noise(0, at * .65, .095 + hard * .09, 650, 4800);
  if (kind === 'blue') {
    // The click jacket snaps independently of the bottom stop.
    noise(.1, 1.6, 1.06, 1250, 11000);
    ring(.22, 3290 * pitch, 2.1, .49);
    ring(.42, 4610 * pitch, 1.4, .24);
    noise(2.6, .85, .53, 1800, 8500);
  } else if (kind === 'brown') {
    noise(.45, 1.5, .59, 750, 5900);
    ring(.6, 1660 * pitch, 1.9, .22);
  }

  noise(at, 2.9 * life, .85 + hard * .6, 350, 1600 + hard * 7500);
  noise(at + 1.6, 5 * life, .19, 180, 2900);
  ring(at,        265 * (low ? 1.13 : 1), 12 * life, up ? .10 : .20);
  ring(at + .32,  526 * pitch, 8.1 * life, up ? .13 : .28);
  ring(at + .13,  894 * pitch, 5.5 * life, .29);
  ring(at + .64, 1310 * pitch, 4.4 * life, .17);
  ring(at + .05, 2135 * pitch, 3.1 * life, hard * .31);
  ring(at + .47, 3620 * pitch, 2.0 * life, hard * .18);
  ring(at + 1.8, 2780 * pitch, 16 * life, hard * .022);

  let max = .01;
  for (let i = 0; i < x.length; i++) {
    x[i] *= Math.min(1, (x.length - i - 1) / index(5));
    max = Math.max(max, Math.abs(x[i]));
  }
  const scale = peak * (up ? .62 : 1) / max;
  for (let i = 0; i < x.length; i++) x[i] *= scale;
  return b;
}

export function playKey(kind = 'brown', height = 'normal', phase = 'down') {
  if (!warmAudio()) return;
  try {
    if (!Object.hasOwnProperty.call(switches, kind)) kind = 'brown';
    const low = height === 'low', up = phase === 'up';
    const now = ctx.currentTime;
    // Bound the number of voices, even with key repeat or duplicate touch events.
    const start = up ? Math.max(now, lastDown + .036) : now;
    if (start - (up ? lastUp : lastDown) < .032) return;
    const id = kind + low + up + (Math.random() < .5);
    if (!cache.has(id)) cache.set(id, render(kind, low, up));
    const s = ctx.createBufferSource();
    s.buffer = cache.get(id);
    s.playbackRate.value = .978 + Math.random() * .044;
    s.connect(ctx.destination);
    s.onended = () => s.disconnect();
    s.start(start);
    if (up) lastUp = start;
    else lastDown = start;
  } catch { /* Audio is optional, including during Safari audio-route changes. */ }
}
