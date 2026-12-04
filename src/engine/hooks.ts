import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState, type RefObject } from 'react';
import { say } from '../audio/voice';
import { sfx } from '../audio/sfx';
import type { Stars, Tier } from '../content/types';

export const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
/** Move `cur` toward `target` smoothly, independent of frame rate. */
export const approach = (cur: number, target: number, rate: number, dt: number) => cur + (target - cur) * (1 - Math.exp(-rate * dt));

/** Pick a value by difficulty tier. */
export const byTier = <T,>(tier: Tier, easy: T, mid: T, hard: T): T => (tier === 0 ? easy : tier === 1 ? mid : hard);

/** 3 stars for `score >= three`, 2 for `score >= two`, else 1. */
export function starsFor(score: number, two: number, three: number): Stars {
  return score >= three ? 3 : score >= two ? 2 : 1;
}

/** Size of an element in CSS pixels, kept up to date. */
export function useStageSize<T extends HTMLElement>(): [RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setSize((s) => (s.w === el.clientWidth && s.h === el.clientHeight ? s : { w: el.clientWidth, h: el.clientHeight }));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size];
}

/** Runs `step(dt)` every animation frame while `running`, then re-renders. */
export function useLoop(step: (dt: number) => void, running: boolean) {
  const stepRef = useRef(step);
  stepRef.current = step;
  const [, force] = useReducer((x: number) => (x + 1) % 1e9, 0);
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      stepRef.current(dt);
      force();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}

export interface PointerState { x: number; y: number; down: boolean; seen: boolean }

/** Tracks the finger/mouse over the stage. `onDown` fires for each new touch. */
export function usePointer(ref: RefObject<HTMLElement | null>, onDown?: (x: number, y: number) => void, onUp?: () => void) {
  const p = useRef<PointerState>({ x: 0, y: 0, down: false, seen: false });
  const downRef = useRef(onDown);
  downRef.current = onDown;
  const upRef = useRef(onUp);
  upRef.current = onUp;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const pos = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      p.current.x = e.clientX - r.left;
      p.current.y = e.clientY - r.top;
      p.current.seen = true;
    };
    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button')) return;
      pos(e);
      p.current.down = true;
      try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      downRef.current?.(p.current.x, p.current.y);
    };
    const move = (e: PointerEvent) => { if (p.current.down || e.pointerType === 'mouse') pos(e); };
    const up = () => { if (p.current.down) { p.current.down = false; upRef.current?.(); } };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('lostpointercapture', up);
    };
  }, [ref]);
  return p;
}

/** Keys currently held, plus a callback for each new press. */
export function useKeys(onPress?: (key: string) => void) {
  const keys = useRef(new Set<string>());
  const pressRef = useRef(onPress);
  pressRef.current = onPress;
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      if (!keys.current.has(e.key)) pressRef.current?.(e.key);
      keys.current.add(e.key);
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key);
    const blur = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur); };
  }, []);
  return keys;
}

export type Phase = 'count' | 'play' | 'won';

export interface Mission {
  phase: Phase;
  paused: boolean;
  running: boolean;
  stars: Stars;
  start: () => void;
  pause: (on: boolean) => void;
  win: (stars: Stars) => void;
  onQuit: () => void;
}

/** Mission state shared by every planet game: countdown → play → won (→ onWin after the celebration). */
export function useMission(onWin: (s: Stars) => void, onQuit: () => void): Mission {
  const [phase, setPhase] = useState<Phase>('count');
  const [paused, setPaused] = useState(false);
  const [stars, setStars] = useState<Stars>(3);
  const winRef = useRef(onWin);
  winRef.current = onWin;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const won = useRef(false);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const win = useCallback((s: Stars) => {
    if (won.current) return;
    won.current = true;
    setStars(s);
    setPhase('won');
    sfx.fanfare();
    timer.current = setTimeout(() => winRef.current(s), 2800);
  }, []);
  return {
    phase, paused, stars, win, onQuit,
    running: phase === 'play' && !paused,
    start: useCallback(() => setPhase('play'), []),
    pause: setPaused,
  };
}

export interface FactBanner { text: string; id: number }

/** Pops a spoken fact banner, each fact once, when progress passes its threshold. */
export function useFacts(facts: string[], at?: number[]) {
  const [fact, setFact] = useState<FactBanner | null>(null);
  const shown = useRef(new Set<number>());
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (hide.current) clearTimeout(hide.current); }, []);
  const show = useCallback((text: string) => {
    setFact({ text, id: Date.now() });
    void say(text, 'cosmo');
    if (hide.current) clearTimeout(hide.current);
    hide.current = setTimeout(() => setFact(null), 4800);
  }, []);
  const thresholds = at ?? facts.map((_, i) => (i + 0.5) / facts.length);
  const check = useCallback((progress: number) => {
    for (let i = 0; i < facts.length; i++) {
      if (progress >= thresholds[i] && !shown.current.has(i)) {
        shown.current.add(i);
        show(facts[i]);
        return;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [facts, show]);
  const showIndex = useCallback((i: number) => {
    if (i < 0 || i >= facts.length || shown.current.has(i)) return;
    shown.current.add(i);
    show(facts[i]);
  }, [facts, show]);
  return { fact, check, show, showIndex };
}

/** A short-lived flag for hit wobbles and flashes. */
export function useFlash(ms = 600): [boolean, () => void] {
  const [on, setOn] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);
  const fire = useCallback(() => {
    setOn(true);
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setOn(false), ms);
  }, [ms]);
  return [on, fire];
}

/** Floating "+1"/"Bonk!" labels. */
export interface Pop { id: number; x: number; y: number; text: string; kind: 'good' | 'bad' }
export function usePops() {
  const [pops, setPops] = useState<Pop[]>([]);
  const n = useRef(0);
  const add = useCallback((x: number, y: number, text: string, kind: Pop['kind'] = 'good') => {
    const id = ++n.current;
    setPops((p) => [...p.slice(-6), { id, x, y, text, kind }]);
    setTimeout(() => setPops((p) => p.filter((q) => q.id !== id)), 900);
  }, []);
  return { pops, add };
}
