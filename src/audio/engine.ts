// One Web Audio graph for the whole game: music (with ducking under narration), sound effects and voice,
// each on its own volume. Browsers only allow sound after a tap, so unlockAudio() runs on the first touch.
let ctx: AudioContext | null = null;
let bus: { master: GainNode; music: GainNode; duck: GainNode; sfx: GainNode; voice: GainNode } | null = null;
const unlockListeners = new Set<() => void>();
let unlocked = false;

export function audioCtx(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC({ latencyHint: 'interactive' });
  const master = ctx.createGain();
  // A gentle limiter keeps stacked sounds from clipping on small speakers.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 6;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.2;
  master.connect(limiter).connect(ctx.destination);
  const duck = ctx.createGain();
  const music = ctx.createGain();
  music.connect(duck).connect(master);
  const sfx = ctx.createGain();
  sfx.connect(master);
  const voice = ctx.createGain();
  voice.connect(master);
  bus = { master, music, duck, sfx, voice };
  applyVolumes();
  return ctx;
}

export function buses() {
  audioCtx();
  return bus;
}

let vols = { music: 0.7, sfx: 0.8, voice: 1 };
/** Volumes are 0–1 sliders; ears hear loudness roughly as the square. */
export function setVolumes(v: { music: number; sfx: number; voice: number }) {
  vols = v;
  applyVolumes();
}
export const voiceOn = () => vols.voice > 0.001;
function applyVolumes() {
  if (!ctx || !bus) return;
  const t = ctx.currentTime;
  bus.music.gain.setTargetAtTime(vols.music ** 2 * 0.9, t, 0.05);
  bus.sfx.gain.setTargetAtTime(vols.sfx ** 2, t, 0.05);
  bus.voice.gain.setTargetAtTime(vols.voice ** 2 * 1.1, t, 0.05);
}

let duckCount = 0;
/** Lowers the music while someone is talking. Call the returned function when they stop. */
export function duckMusic(): () => void {
  const c = audioCtx();
  if (!c || !bus) return () => {};
  duckCount++;
  bus.duck.gain.setTargetAtTime(0.38, c.currentTime, 0.06);
  let done = false;
  return () => {
    if (done || !ctx || !bus) return;
    done = true;
    duckCount = Math.max(0, duckCount - 1);
    if (duckCount === 0) bus.duck.gain.setTargetAtTime(1, ctx.currentTime + 0.15, 0.35);
  };
}

export function isUnlocked() { return unlocked; }
export function onUnlock(fn: () => void) {
  if (unlocked) fn();
  else unlockListeners.add(fn);
}

/** Call from a user gesture. Safe to call many times. */
export function unlockAudio() {
  const c = audioCtx();
  if (!c) return;
  if (c.state === 'suspended') void c.resume();
  if (unlocked) return;
  // iOS needs a sound started inside the gesture.
  const b = c.createBuffer(1, 1, 22050);
  const s = c.createBufferSource();
  s.buffer = b;
  s.connect(c.destination);
  s.start(0);
  unlocked = true;
  unlockListeners.forEach((fn) => fn());
  unlockListeners.clear();
}

const buffers = new Map<string, Promise<AudioBuffer | null>>();
/** Fetches and decodes a sound file once; later calls share the result. Missing files resolve to null. */
export function loadBuffer(url: string): Promise<AudioBuffer | null> {
  let p = buffers.get(url);
  if (!p) {
    const c = audioCtx();
    p = !c ? Promise.resolve(null) : fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((a) => c.decodeAudioData(a))
      .catch(() => { buffers.delete(url); return null; });
    buffers.set(url, p);
  }
  return p;
}
/** Already decoded, or null (and starts loading it). */
const ready = new Map<string, AudioBuffer>();
export function bufferNow(url: string): AudioBuffer | null {
  const b = ready.get(url);
  if (b) return b;
  void loadBuffer(url).then((x) => { if (x) ready.set(url, x); });
  return null;
}
export function forgetBuffer(url: string) { buffers.delete(url); ready.delete(url); }

// Pause everything when the tab is hidden, like a native app.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend();
    else if (unlocked) void ctx.resume();
  });
}
