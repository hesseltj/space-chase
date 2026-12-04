// Sound effects: short recorded/rendered clips in public/audio/sfx, played through Web Audio with a
// little pitch variety so repeated sounds (like collecting) never feel robotic.
import { audioCtx, bufferNow, buses, loadBuffer, onUnlock } from './engine';
import { playCue } from './music';

export const SFX_NAMES = [
  'tap', 'back', 'open', 'whoosh', 'pop', 'boop', 'collect', 'star', 'bump', 'boost', 'ping', 'alarm', 'beep', 'go',
  'shutter', 'bloop', 'shell', 'drill', 'crack', 'splash', 'bubbles', 'sparkle', 'chime', 'correct', 'wrong', 'unlock',
  'card', 'cheer', 'levelup', 'wind', 'hop', 'slide', 'thud', 'zap', 'page', 'select',
] as const;
export type SfxName = (typeof SFX_NAMES)[number];

const url = (n: SfxName) => `${import.meta.env.BASE_URL}audio/sfx/${n}.mp3`;

onUnlock(() => SFX_NAMES.forEach((n) => void loadBuffer(url(n))));

let lastAt = new Map<SfxName, number>();
/** Plays a sound. `rate` changes pitch; `jitter` adds a random pitch wobble; `gain` is 0–1+. */
export function play(name: SfxName, { rate = 1, jitter = 0, gain = 1, pan = 0 }: { rate?: number; jitter?: number; gain?: number; pan?: number } = {}) {
  const c = audioCtx();
  const b = buses();
  if (!c || !b || c.state !== 'running') return;
  // The same sound fired twice in one frame just doubles the volume.
  const now = performance.now();
  if (now - (lastAt.get(name) ?? 0) < 35) return;
  lastAt.set(name, now);
  const buf = bufferNow(url(name));
  if (!buf) return;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
  const g = c.createGain();
  g.gain.value = gain;
  let node: AudioNode = src.connect(g);
  if (pan && c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    node = node.connect(p);
  }
  node.connect(b.sfx);
  src.start();
}

export const sfx = {
  tap: () => play('tap', { jitter: 0.04, gain: 0.7 }),
  back: () => play('back', { gain: 0.7 }),
  select: () => play('select', { jitter: 0.03 }),
  open: () => play('open'),
  page: () => play('page', { jitter: 0.05, gain: 0.8 }),
  whoosh: () => play('whoosh', { jitter: 0.08 }),
  pop: () => play('pop', { jitter: 0.1 }),
  boop: () => play('boop', { gain: 0.8 }),
  collect: () => play('collect', { jitter: 0.06 }),
  coin: () => play('collect', { rate: 1.12, jitter: 0.04 }),
  star: (i = 0) => play('star', { rate: 1 + i * 0.12 }),
  bump: () => play('bump', { jitter: 0.1 }),
  thud: () => play('thud', { jitter: 0.08 }),
  boost: () => play('boost', { jitter: 0.05 }),
  ping: (near = 0) => play('ping', { rate: 0.85 + near * 0.55, gain: 0.85 }),
  alarm: () => play('alarm', { gain: 0.8 }),
  beep: () => play('beep'),
  go: () => play('go'),
  shutter: () => play('shutter'),
  bloop: () => play('bloop', { jitter: 0.08 }),
  shell: () => play('shell'),
  drill: () => play('drill', { jitter: 0.15, gain: 0.8 }),
  crack: () => play('crack', { jitter: 0.1 }),
  splash: () => play('splash'),
  bubbles: () => play('bubbles', { jitter: 0.1, gain: 0.7 }),
  sparkle: () => play('sparkle', { jitter: 0.05 }),
  chime: () => play('chime', { jitter: 0.05 }),
  correct: () => play('correct'),
  wrong: () => play('wrong', { gain: 0.8 }),
  unlock: () => play('unlock'),
  card: () => play('card'),
  cheer: () => play('cheer'),
  levelUp: () => play('levelup'),
  wind: () => play('wind', { jitter: 0.1, gain: 0.7 }),
  hop: () => play('hop', { jitter: 0.06 }),
  slide: () => play('slide', { jitter: 0.06 }),
  zap: () => play('zap', { jitter: 0.08 }),
  fanfare: () => void playCue('cue_win'),
};
