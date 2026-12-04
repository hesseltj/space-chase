// The full voice script: every line the game can say, with who says it. tools/export-vo-lines.ts hands this
// list to the voice recorder, and a test checks every line has a recording.
import type { Who } from '../audio/voice';
import { LEVELS } from './levels';
import { CAPTAIN_SAMPLE, GAME_LINES, LINES, PLUTO_SIGHTS } from './lines';
import { SOUVENIRS } from './souvenirs';
import { CHAPTERS } from './story';

export type LineKey = keyof typeof LINES;

/** Cosmo cheers and reacts; the narrator explains. */
const COSMO_LINES: LineKey[] = ['go', 'paused', 'win3', 'win2', 'win1', 'newBest', 'quizRight', 'quizRightAfter', 'quizWrong', 'allSet', 'mapLost'];
export const lineWho = (k: LineKey): Who => (COSMO_LINES.includes(k) ? 'cosmo' : 'narrator');

export interface ScriptLine { who: Who; text: string }

function flatten(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => flatten(x, out));
  return out;
}

export function voiceScript(): ScriptLine[] {
  const out: ScriptLine[] = [];
  const add = (who: Who, text: string) => out.push({ who, text });
  for (const ch of CHAPTERS) {
    add('narrator', ch.title);
    for (const b of ch.beats) add(b.who, b.text);
  }
  for (const l of LEVELS) {
    add('narrator', l.name);
    add('narrator', l.game);
    add('narrator', l.how);
    l.brief.forEach((t) => add('narrator', t));
    l.facts.forEach((t) => add('cosmo', t));
    add('narrator', l.card.wow);
    for (const q of [l.quiz.young, l.quiz.old]) {
      add('narrator', q.q);
      q.options.forEach((o) => add('narrator', o.text));
      add('narrator', q.why);
    }
  }
  for (const k of Object.keys(LINES) as LineKey[]) add(lineWho(k), LINES[k]);
  flatten(GAME_LINES).forEach((t) => add('cosmo', t));
  for (const s of Object.values(PLUTO_SIGHTS)) { add('cosmo', s.name); add('narrator', s.fact); }
  for (const s of Object.values(SOUVENIRS)) { add('narrator', s.name); add('narrator', s.line); }
  add('captain', CAPTAIN_SAMPLE);
  // Remove repeats.
  const seen = new Set<string>();
  return out.filter((l) => { const k = `${l.who}|${l.text}`; if (seen.has(k)) return false; seen.add(k); return true; });
}
