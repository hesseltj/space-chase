// Offline play. The service worker saves the whole game the first time it opens: code, pictures, every
// voice line, all the music and sounds (about 18 MB). This tracks how far that has got, so the title
// screen and settings can say when a tablet is ready to play without internet.
import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';
import music from './audio/music-manifest.json';
import vo from './audio/vo-manifest.json';
import { SFX_NAMES } from './audio/sfx';

export type OfflineStatus = 'saving' | 'ready' | 'unavailable';
export interface OfflineState { status: OfflineStatus; percent: number; justFinished: boolean }

const TOTAL_AUDIO = Object.keys(vo).length + Object.keys(music).length + SFX_NAMES.length;

let state: OfflineState = { status: 'unavailable', percent: 0, justFinished: false };
const listeners = new Set<() => void>();
function set(next: Partial<OfflineState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

/** How many sound files the service worker has saved so far. */
async function savedAudio(): Promise<number> {
  let n = 0;
  for (const name of await caches.keys()) {
    if (!name.includes('precache')) continue;
    const keys = await (await caches.open(name)).keys();
    n += keys.filter((r) => new URL(r.url).pathname.includes('/audio/')).length;
  }
  return n;
}

let timer: ReturnType<typeof setTimeout> | undefined;
async function check(firstLook: boolean) {
  clearTimeout(timer);
  let saved = 0;
  try {
    saved = await savedAudio();
  } catch {
    set({ status: 'unavailable' }); // storage is blocked (private browsing): it just plays online
    return;
  }
  // The service worker finishes installing only once every file is saved.
  const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  const installed = !!reg?.active && !reg.installing;
  if (saved >= TOTAL_AUDIO && installed) {
    const justFinished = !firstLook && state.status === 'saving';
    set({ status: 'ready', percent: 100, justFinished });
    if (justFinished) setTimeout(() => set({ justFinished: false }), 7000);
    return;
  }
  set({ status: 'saving', percent: Math.min(99, Math.floor((saved / TOTAL_AUDIO) * 100)) });
  timer = setTimeout(() => void check(false), 1200);
}

export function startOffline() {
  if (import.meta.env.DEV || typeof navigator === 'undefined' || !('serviceWorker' in navigator) || typeof caches === 'undefined') {
    registerSW({ immediate: true });
    return;
  }
  registerSW({
    immediate: true,
    onOfflineReady: () => void check(false),
  });
  void check(true);
}

export function useOffline(): OfflineState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, () => state, () => state);
}
