// Everything the game remembers, kept in this browser's local storage: the captains (players),
// their stars, quiz results and settings. Components read it with useSave().
import { useSyncExternalStore } from 'react';
import { LEVEL_IDS, isLevelId, type LevelId } from './content/ids';
import type { Stars, Tier } from './content/types';
import { uid } from './core/random';

export type HairStyle = 'short' | 'curly' | 'long' | 'puffs' | 'spiky' | 'braids';
export interface CaptainLook { skin: string; hair: HairStyle; hairColor: string; suit: string }
export type CaptainVoice = 'a' | 'b';

export interface Captain {
  id: string;
  name: string;
  look: CaptainLook;
  tier: Tier;
  voice: CaptainVoice;
  /** Best stars per finished mission. */
  stars: Partial<Record<LevelId, number>>;
  /** Missions whose quiz was answered right on the first try. */
  quizAce: Partial<Record<LevelId, boolean>>;
  createdAt: number;
  lastPlayed: number;
}

export interface Settings {
  /** 0–1 volumes. */
  music: number;
  sfx: number;
  voice: number;
  /** Fewer moving things on screen. 'auto' follows the device setting. */
  motion: 'auto' | 'less' | 'full';
}

export interface SaveData {
  v: 1;
  captains: Captain[];
  currentId: string | null;
  settings: Settings;
}

export const MAX_CAPTAINS = 4;
const KEY = 'space-chase-save';
export const DEFAULT_SETTINGS: Settings = { music: 0.7, sfx: 0.8, voice: 1, motion: 'auto' };
const EMPTY: SaveData = { v: 1, captains: [], currentId: null, settings: DEFAULT_SETTINGS };

const clamp01 = (n: unknown, d: number) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : d);

/** Reads saved data, repairing anything missing or malformed instead of failing. */
export function parseSave(raw: string | null): SaveData {
  if (!raw) return EMPTY;
  try {
    const d = JSON.parse(raw) as Partial<SaveData>;
    const s = (d.settings ?? {}) as Partial<Settings>;
    const captains = (Array.isArray(d.captains) ? d.captains : []).filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string')
      .slice(0, MAX_CAPTAINS).map((c): Captain => ({
        id: c.id,
        name: c.name.slice(0, 16),
        look: { ...DEFAULT_LOOK, ...(c.look ?? {}) },
        tier: c.tier === 0 || c.tier === 1 || c.tier === 2 ? c.tier : 1,
        voice: c.voice === 'b' ? 'b' : 'a',
        stars: Object.fromEntries(Object.entries(c.stars ?? {}).filter(([k, v]) => isLevelId(k) && typeof v === 'number' && v >= 1)
          .map(([k, v]) => [k, Math.min(3, Math.round(v as number))])),
        quizAce: Object.fromEntries(Object.entries(c.quizAce ?? {}).filter(([k, v]) => isLevelId(k) && v === true)),
        createdAt: typeof c.createdAt === 'number' ? c.createdAt : Date.now(),
        lastPlayed: typeof c.lastPlayed === 'number' ? c.lastPlayed : 0,
      }));
    return {
      v: 1,
      captains,
      currentId: captains.some((c) => c.id === d.currentId) ? d.currentId! : null,
      settings: {
        music: clamp01(s.music, DEFAULT_SETTINGS.music),
        sfx: clamp01(s.sfx, DEFAULT_SETTINGS.sfx),
        voice: clamp01(s.voice, DEFAULT_SETTINGS.voice),
        motion: s.motion === 'less' || s.motion === 'full' ? s.motion : 'auto',
      },
    };
  } catch {
    return EMPTY;
  }
}

export const DEFAULT_LOOK: CaptainLook = { skin: '#e0a47a', hair: 'short', hairColor: '#3b2416', suit: '#ff7a3d' };

function load(): SaveData {
  try { return parseSave(localStorage.getItem(KEY)); } catch { return EMPTY; }
}

let data: SaveData = typeof window === 'undefined' ? EMPTY : load();
const listeners = new Set<() => void>();

function commit(next: SaveData) {
  data = next;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* private mode or full: keep playing */ }
  listeners.forEach((l) => l());
}

export function getSave() { return data; }
export function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export function useSave<T>(pick: (d: SaveData) => T): T {
  return useSyncExternalStore(subscribe, () => pick(data), () => pick(EMPTY));
}
export const currentCaptain = (d: SaveData = data) => d.captains.find((c) => c.id === d.currentId) ?? null;

export function createCaptain(name: string, look: CaptainLook, tier: Tier, voice: CaptainVoice): Captain {
  const c: Captain = { id: uid(), name: name.trim().slice(0, 16) || 'Captain', look, tier, voice, stars: {}, quizAce: {}, createdAt: Date.now(), lastPlayed: Date.now() };
  commit({ ...data, captains: [...data.captains, c].slice(-MAX_CAPTAINS), currentId: c.id });
  return c;
}

export function updateCaptain(id: string, patch: Partial<Pick<Captain, 'name' | 'look' | 'tier' | 'voice'>>) {
  commit({ ...data, captains: data.captains.map((c) => (c.id === id ? { ...c, ...patch, name: (patch.name ?? c.name).trim().slice(0, 16) || c.name } : c)) });
}

export function deleteCaptain(id: string) {
  commit({ ...data, captains: data.captains.filter((c) => c.id !== id), currentId: data.currentId === id ? null : data.currentId });
}

export function selectCaptain(id: string | null) {
  commit({ ...data, currentId: id, captains: data.captains.map((c) => (c.id === id ? { ...c, lastPlayed: Date.now() } : c)) });
}

export function setSettings(patch: Partial<Settings>) {
  commit({ ...data, settings: { ...data.settings, ...patch } });
}

export interface MissionResult {
  level: LevelId;
  stars: Stars;
  bestBefore: number;
  firstClear: boolean;
  newBest: boolean;
}

/** Saves a finished mission and says what changed. */
export function recordMission(captainId: string, level: LevelId, stars: Stars): MissionResult {
  const c = data.captains.find((x) => x.id === captainId);
  const bestBefore = c?.stars[level] ?? 0;
  if (c) {
    commit({ ...data, captains: data.captains.map((x) => (x.id === captainId
      ? { ...x, stars: { ...x.stars, [level]: Math.max(bestBefore, stars) }, lastPlayed: Date.now() } : x)) });
  }
  return { level, stars, bestBefore, firstClear: bestBefore === 0, newBest: bestBefore > 0 && stars > bestBefore };
}

export function setQuizAce(captainId: string, level: LevelId) {
  commit({ ...data, captains: data.captains.map((x) => (x.id === captainId ? { ...x, quizAce: { ...x.quizAce, [level]: true } } : x)) });
}

export const totalStars = (c: Captain) => LEVEL_IDS.reduce((a, id) => a + (c.stars[id] ?? 0), 0);
export const missionsDone = (c: Captain) => LEVEL_IDS.filter((id) => c.stars[id]).length;

/** Dev and test helper: replace everything. */
export function _setSaveForTests(d: SaveData) { data = d; listeners.forEach((l) => l()); }
