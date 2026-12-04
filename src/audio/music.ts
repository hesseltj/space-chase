// Background music: looping orchestral tracks that crossfade when the scene changes.
import { audioCtx, buses, loadBuffer, onUnlock, forgetBuffer } from './engine';
import manifest from './music-manifest.json';

export type TrackId = keyof typeof manifest;
interface TrackInfo { file: string; loopStart: number; loopEnd: number; gain: number }
const TRACKS = manifest as Record<string, TrackInfo>;

let wanted: TrackId | null = null;
let playing: { id: TrackId; src: AudioBufferSourceNode; gain: GainNode } | null = null;
let token = 0;

const url = (id: TrackId) => `${import.meta.env.BASE_URL}audio/music/${TRACKS[id].file}`;

/** Plays a track (or silence with null). Calling it again with the same track keeps it going. */
export function setMusic(id: TrackId | null) {
  if (id === wanted) return;
  wanted = id;
  onUnlock(() => void apply());
}

async function apply() {
  const my = ++token;
  const c = audioCtx();
  const b = buses();
  if (!c || !b) return;
  const id = wanted;
  if (playing && playing.id === id) return;
  const old = playing;
  playing = null;
  if (old) {
    old.gain.gain.cancelScheduledValues(c.currentTime);
    old.gain.gain.setTargetAtTime(0, c.currentTime, 0.45);
    old.src.stop(c.currentTime + 2.5);
    const oldId = old.id;
    setTimeout(() => { if (playing?.id !== oldId && wanted !== oldId) forgetBuffer(url(oldId)); }, 3000);
  }
  if (!id || !TRACKS[id]) return;
  const buf = await loadBuffer(url(id));
  if (!buf || my !== token) return;
  const t = TRACKS[id];
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = t.loopEnd > t.loopStart;
  src.loopStart = t.loopStart;
  src.loopEnd = Math.min(t.loopEnd, buf.duration);
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(t.gain, c.currentTime + 0.05, old ? 0.6 : 0.3);
  src.connect(gain).connect(b.music);
  // Each file has half a second of lead-in before the loop point, so start right on it.
  src.start(0, t.loopStart);
  playing = { id, src, gain };
}

/** Warms the cache so the next scene's music starts right away. */
export function preloadMusic(id: TrackId) {
  onUnlock(() => void loadBuffer(url(id)));
}

/** Plays a one-shot cue (like the victory fanfare) over the music. */
export async function playCue(id: TrackId, volume = 1) {
  const c = audioCtx();
  const b = buses();
  if (!c || !b || !TRACKS[id]) return;
  const buf = await loadBuffer(url(id));
  if (!buf) return;
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = TRACKS[id].gain * volume;
  src.connect(g).connect(b.music);
  src.start();
}
