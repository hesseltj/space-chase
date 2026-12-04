// Ice-slide puzzles: you slide in a direction until a rock or the edge stops you. The portal catches
// you as soon as you slide over it. Puzzles are generated and checked with a breadth-first search.
import type { Rng } from '../core/random';

export type Dir = 'up' | 'down' | 'left' | 'right';
export const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export const DIR_LIST: Dir[] = ['up', 'right', 'down', 'left'];

export interface Puzzle { n: number; rocks: boolean[]; start: number; exit: number; best: number }

export function slide(p: Pick<Puzzle, 'n' | 'rocks' | 'exit'>, from: number, dir: Dir): { end: number; steps: number; exited: boolean } {
  const [dx, dy] = DIRS[dir];
  let x = from % p.n;
  let y = Math.floor(from / p.n);
  let steps = 0;
  for (;;) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= p.n || ny >= p.n || p.rocks[ny * p.n + nx]) break;
    x = nx; y = ny; steps++;
    if (y * p.n + x === p.exit) return { end: p.exit, steps, exited: true };
  }
  return { end: y * p.n + x, steps, exited: false };
}

/** Shortest list of moves from `from` to the exit, or null if it can't be reached. */
export function solve(p: Pick<Puzzle, 'n' | 'rocks' | 'exit'>, from: number): Dir[] | null {
  if (from === p.exit) return [];
  const prev = new Map<number, { at: number; dir: Dir }>();
  const seen = new Set([from]);
  let frontier = [from];
  while (frontier.length) {
    const next: number[] = [];
    for (const at of frontier) {
      for (const dir of DIR_LIST) {
        const r = slide(p, at, dir);
        if (r.steps === 0 || seen.has(r.end)) continue;
        seen.add(r.end);
        prev.set(r.end, { at, dir });
        if (r.exited) {
          const path: Dir[] = [];
          for (let c = r.end; c !== from;) { const s = prev.get(c)!; path.unshift(s.dir); c = s.at; }
          return path;
        }
        next.push(r.end);
      }
    }
    frontier = next;
  }
  return null;
}

/** Fallback if random generation is unlucky: an open board, bottom-left to top-right in two moves. */
function fallback(n: number): Puzzle {
  return { n, rocks: Array(n * n).fill(false), start: (n - 1) * n, exit: n - 1, best: 2 };
}

export function generatePuzzle(n: number, minMoves: number, maxMoves: number, rng: Rng): Puzzle {
  for (let attempt = 0; attempt < 3000; attempt++) {
    const density = 0.14 + rng() * 0.12;
    const rocks = Array.from({ length: n * n }, () => rng() < density);
    const open = rocks.map((r, i) => (r ? -1 : i)).filter((i) => i >= 0);
    if (open.length < 4) continue;
    const start = open[Math.floor(rng() * open.length)];
    const exit = open[Math.floor(rng() * open.length)];
    if (start === exit) continue;
    const p = { n, rocks, start, exit, best: 0 };
    const path = solve(p, start);
    if (!path || path.length < minMoves || path.length > maxMoves) continue;
    p.best = path.length;
    return p;
  }
  return fallback(n);
}
