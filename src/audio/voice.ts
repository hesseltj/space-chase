// Narration and character voices. Every line in the game is pre-recorded (see tools/make_vo.py) and looked
// up by who says it and its text. A line without a recording falls back to the device's speech voice.
import manifest from './vo-manifest.json';
import { audioCtx, buses, duckMusic, loadBuffer, voiceOn } from './engine';

export type Who = 'narrator' | 'cosmo' | 'captain' | 'zib' | 'pip' | 'bloops';
export type VoiceId = Exclude<Who, 'captain'> | 'captainA' | 'captainB';
export const VOICE_IDS: VoiceId[] = ['narrator', 'cosmo', 'captainA', 'captainB', 'zib', 'pip', 'bloops'];

const CLIPS = manifest as Record<string, number>;

/** Curly quotes, ellipses and spacing don't change what is said. */
export function normalizeLine(text: string) {
  return text.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/\s+/g, ' ').trim();
}

/** 32-bit FNV-1a, as 8 hex digits. The Python generator uses the same function. */
export function fnv1a(s: string) {
  let h = 0x811c9dc5;
  const bytes = new TextEncoder().encode(s);
  for (const b of bytes) {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

export const voKey = (voice: VoiceId, text: string) => `${voice}-${fnv1a(normalizeLine(text))}`;

/**
 * What the recording actually says. Recordings can't know the player's name, so "{name}" is spoken as
 * "Captain", and symbols are written out the way a person would read them.
 */
export function spokenText(text: string) {
  return normalizeLine(text)
    .replace(/Captain \{name\}/g, 'Captain').replace(/\{name\}/g, 'Captain')
    .replace(/(\d) ?°F/g, '$1 degrees Fahrenheit').replace(/(\d) ?°C/g, '$1 degrees Celsius')
    .replace(/km\/h/g, 'kilometers an hour').replace(/\bkm\b/g, 'kilometers').replace(/\bmph\b/g, 'miles per hour')
    .replace(/#(\d)/g, 'number $1').replace(/[−–](\d)/g, 'minus $1').replace(/(\d)½/g, '$1 and a half')
    .replace(/\b([A-Z]{2,})\b/g, (w) => (w === 'OK' ? w : w[0] + w.slice(1).toLowerCase()))
    .replace(/[★✓▶]/g, '').replace(/\s+/g, ' ').trim();
}

/** "{name}" in a line becomes the captain's name on screen. */
export const fillName = (text: string, name: string) => text.replaceAll('{name}', name);

let who2 = { name: 'Captain', captainVoice: 'a' as 'a' | 'b' };
export function setVoiceContext(name: string, captainVoice: 'a' | 'b') { who2 = { name, captainVoice }; }
export const voiceFor = (who: Who): VoiceId => (who === 'captain' ? (who2.captainVoice === 'b' ? 'captainB' : 'captainA') : who);

/** How long a recorded line lasts, in seconds (null if it has no recording). */
export function lineDuration(text: string, who: Who = 'narrator'): number | null {
  return CLIPS[voKey(voiceFor(who), text)] ?? null;
}
export const hasRecording = (text: string, who: Who = 'narrator') => lineDuration(text, who) !== null;

const clipUrl = (key: string) => `${import.meta.env.BASE_URL}audio/vo/${key}.mp3`;

/** Fetches the recordings for these lines in the background. */
export function preloadLines(lines: string[], who: Who = 'narrator') {
  for (const t of lines) {
    const key = voKey(voiceFor(who), t);
    if (key in CLIPS) void loadBuffer(clipUrl(key));
  }
}

let seq = 0;
let stopCurrent: (() => void) | null = null;
const listeners = new Set<(talking: boolean) => void>();
export function onTalking(fn: (talking: boolean) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
const emit = (on: boolean) => listeners.forEach((l) => l(on));

export function stopVoice() {
  seq++;
  stopCurrent?.();
  stopCurrent = null;
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}

export type LineSpec = string | { text: string; who?: Who };

/** Says one or more lines in order. Resolves true when finished, false if something else interrupted it. */
export async function say(lines: LineSpec | LineSpec[], who: Who = 'narrator', gap = 0.25): Promise<boolean> {
  stopVoice();
  const my = seq;
  const list = Array.isArray(lines) ? lines : [lines];
  if (!voiceOn()) return true;
  emit(true);
  try {
    for (let i = 0; i < list.length; i++) {
      const l = list[i];
      const text = typeof l === 'string' ? l : l.text;
      const w = typeof l === 'string' ? who : l.who ?? who;
      if (!text.trim()) continue;
      await sayOne(text, w, my);
      if (my !== seq) return false;
      if (i < list.length - 1) await new Promise((r) => setTimeout(r, gap * 1000));
      if (my !== seq) return false;
    }
    return true;
  } finally {
    if (my === seq) emit(false);
  }
}

async function sayOne(text: string, who: Who, my: number) {
  const key = voKey(voiceFor(who), text);
  const c = audioCtx();
  const b = buses();
  if (key in CLIPS && c && b) {
    const buf = await loadBuffer(clipUrl(key));
    if (my !== seq) return;
    if (buf) {
      if (c.state === 'suspended') await c.resume().catch(() => {});
      await new Promise<void>((resolve) => {
        const src = c.createBufferSource();
        src.buffer = buf;
        src.connect(b.voice);
        const unduck = duckMusic();
        let done = false;
        const finish = () => { if (done) return; done = true; unduck(); resolve(); };
        src.onended = finish;
        stopCurrent = () => { try { src.stop(); } catch { /* already stopped */ } finish(); };
        src.start();
        // Safety net in case onended never fires (tab hidden, context suspended).
        setTimeout(finish, (buf.duration + 1.5) * 1000);
      });
      return;
    }
  }
  await speakFallback(spokenText(fillName(text, who2.name)), who, my);
}

// ---- Device speech, only for lines without a recording ----
let chosen: SpeechSynthesisVoice | null | undefined;
function bestVoice(): SpeechSynthesisVoice | null {
  if (chosen !== undefined) return chosen;
  if (typeof speechSynthesis === 'undefined') return (chosen = null);
  const all = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (!all.length) return null;
  const score = (v: SpeechSynthesisVoice) => {
    const n = v.name.toLowerCase();
    let s = 0;
    if (/natural|neural|premium|enhanced/.test(n)) s += 6;
    if (/google|samantha|ava|allison|aria|jenny|serena/.test(n)) s += 3;
    if (v.lang === 'en-US') s += 1;
    if (v.localService) s += 1;
    return s;
  };
  return (chosen = [...all].sort((a, b) => score(b) - score(a))[0]);
}
if (typeof speechSynthesis !== 'undefined') speechSynthesis.addEventListener?.('voiceschanged', () => { chosen = undefined; });

const PITCH: Record<Who, number> = { narrator: 1, captain: 1.15, cosmo: 1.35, zib: 1.5, pip: 1.6, bloops: 1.5 };

function speakFallback(text: string, who: Who, my: number): Promise<void> {
  if (typeof speechSynthesis === 'undefined' || my !== seq) return Promise.resolve();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    const v = bestVoice();
    if (v) u.voice = v;
    u.rate = 0.95;
    u.pitch = PITCH[who];
    const unduck = duckMusic();
    let done = false;
    const finish = () => { if (done) return; done = true; unduck(); resolve(); };
    u.onend = finish;
    u.onerror = finish;
    stopCurrent = finish;
    speechSynthesis.speak(u);
    setTimeout(finish, 2000 + text.length * 110);
  });
}
