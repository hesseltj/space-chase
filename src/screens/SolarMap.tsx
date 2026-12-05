// The solar-system map that plays in the story whenever the crew flies on to a new world: the Sun on one
// side, the planets in order on their orbits, and the rocket flying the route. Sizes and distances are not to
// scale (the real outer planets are much farther apart), but the order is right.
// Wide screens lay it out left to right; tall screens top to bottom.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { Rocket } from '../art/Characters';
import { Planet } from '../art/Planet';
import SPRITES from '../art/planet-sprites.json';
import type { LevelId } from '../content/ids';
import { LEVEL_BY_ID } from '../content/levels';
import { useStageSize } from '../engine/hooks';
import type { CaptainLook } from '../save';
import { motionReduced } from '../ui/motion';

/** Places the rocket can fly between on the map. */
export type MapStop = LevelId;

/** Map units: distance from the Sun along the map (u) and across it (v). */
interface Pt { u: number; v: number }
interface Body extends Pt { id: MapStop; d: number; n?: number }

const LONG = 1600;
const SHORT = 720;
const SUN = { u: -190, v: 350, d: 440 };
const BELT = [722, 810] as const;

/** Orbit radius, angle on the orbit (degrees), disk size and order from the Sun. */
const ORBITS: { id: Exclude<MapStop, 'sun' | 'europa'>; r: number; a: number; d: number; n?: number }[] = [
  { id: 'mercury', r: 345, a: -17, d: 40, n: 1 },
  { id: 'venus', r: 440, a: 13, d: 58, n: 2 },
  { id: 'earth', r: 545, a: -10, d: 60, n: 3 },
  { id: 'mars', r: 650, a: 12, d: 48, n: 4 },
  { id: 'jupiter', r: 920, a: -7, d: 150, n: 5 },
  { id: 'saturn', r: 1110, a: 9, d: 112, n: 6 },
  { id: 'uranus', r: 1300, a: -6, d: 78, n: 7 },
  { id: 'neptune', r: 1480, a: 5, d: 76, n: 8 },
  { id: 'pluto', r: 1700, a: -3, d: 28 },
];

const rad = (deg: number) => (deg * Math.PI) / 180;
const PLANETS: Body[] = ORBITS.map((o) => ({ id: o.id, d: o.d, n: o.n, u: SUN.u + o.r * Math.cos(rad(o.a)), v: SUN.v + o.r * Math.sin(rad(o.a)) }));
const JUPITER = PLANETS.find((p) => p.id === 'jupiter')!;
/** Europa sits just off Jupiter: above it on a wide map, below it on a tall one (clear of Jupiter's label). */
const EUROPA_WIDE: Body = { id: 'europa', d: 22, u: JUPITER.u, v: JUPITER.v - 118 };
const EUROPA_TALL: Body = { id: 'europa', d: 22, u: JUPITER.u + 118, v: JUPITER.v };
const SUN_BODY: Body = { id: 'sun', ...SUN };
const SUN_LABEL: Pt = { u: SUN.u + 290, v: SUN.v + 235 };
const bodyOf = (id: MapStop, vertical: boolean): Body =>
  id === 'sun' ? SUN_BODY : id === 'europa' ? (vertical ? EUROPA_TALL : EUROPA_WIDE) : PLANETS.find((p) => p.id === id)!;
const EXT = SPRITES as Record<string, { w: number; h: number }>;

/** A few hundred rocks for the asteroid belt, the same every time. */
const ROCKS = (() => {
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: 220 }, () => {
    const a = rad(-58 + r() * 116);
    const d = BELT[0] + r() * (BELT[1] - BELT[0]);
    return { u: SUN.u + d * Math.cos(a), v: SUN.v + d * Math.sin(a), s: 1.6 + r() * 3.2, o: 0.35 + r() * 0.5 };
  });
})();

const toward = (p: Pt, q: Pt, dist: number): Pt => {
  const len = Math.hypot(q.u - p.u, q.v - p.v) || 1;
  return { u: p.u + ((q.u - p.u) / len) * dist, v: p.v + ((q.v - p.v) / len) * dist };
};

/** The route: leaves one world and swoops in a gentle arc (bulging toward the top of the map) to the next. */
function routeOf(from: MapStop, to: MapStop, vertical: boolean) {
  // Leaving the Sun, the rocket starts low on its edge so the short hop out to Mercury still shows.
  const sunStart = { u: SUN.u + (SUN.d / 2 + 14) * Math.cos(rad(30)), v: SUN.v + (SUN.d / 2 + 14) * Math.sin(rad(30)) };
  const A = from === 'sun' ? { ...sunStart, d: 0 } : bodyOf(from, vertical);
  const B = bodyOf(to, vertical);
  const len = Math.hypot(B.u - A.u, B.v - A.v);
  let px = (B.v - A.v) / len;
  let py = -(B.u - A.u) / len;
  if (py > 0) { px = -px; py = -py; }
  const bend = Math.min(160, len * 0.22);
  const ctrl = { u: (A.u + B.u) / 2 + px * bend, v: (A.v + B.v) / 2 + py * bend };
  // Start and stop just off each world, along the curve, so the rocket never sits on a name.
  const start = from === 'sun' ? sunStart : toward(A, ctrl, A.d / 2 + 12);
  const end = toward(B, ctrl, B.d / 2 + (to === 'sun' ? 34 : 30));
  return { start, ctrl, end };
}

export function SolarMap({ from, to, look, top, bottom }: { from: MapStop; to: MapStop; look?: CaptainLook; top: number; bottom: number }) {
  const [ref, { w, h }] = useStageSize<HTMLDivElement>();
  const vertical = h > w * 1.05;
  const VW = vertical ? SHORT : LONG;
  const VH = vertical ? LONG : SHORT;
  const s = w && h ? Math.min(w / VW, h / VH) : 0;
  const ox = (w - VW * s) / 2;
  const oy = (h - VH * s) / 2;
  // Map units → px inside the map box.
  const X = (p: Pt) => ox + (vertical ? p.v : p.u) * s;
  const Y = (p: Pt) => oy + (vertical ? p.u : p.v) * s;

  const route = useMemo(() => routeOf(from, to, vertical), [from, to, vertical]);
  const xy = (p: Pt) => `${vertical ? p.v : p.u} ${vertical ? p.u : p.v}`;
  const d = `M${xy(route.start)} Q${xy(route.ctrl)} ${xy(route.end)}`;

  const path = useRef<SVGPathElement>(null);
  const trail = useRef<SVGPathElement>(null);
  const rocket = useRef<HTMLDivElement>(null);
  const born = useRef(performance.now());
  const [arrived, setArrived] = useState(false);

  // Fly the rocket along the route (positions are set directly, frame by frame).
  useLayoutEffect(() => {
    const p = path.current;
    const t = trail.current;
    const r = rocket.current;
    if (!p || !t || !r || !s) return;
    const L = p.getTotalLength();
    const wait = 0.6;
    const dur = Math.min(3.6, 1.9 + L / 650);
    let raf = 0;
    let done = false;
    const place = (f: number) => {
      const at = p.getPointAtLength(f * L);
      const a = p.getPointAtLength(Math.max(0, f * L - 3));
      const b = p.getPointAtLength(Math.min(L, f * L + 3));
      const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90;
      r.style.transform = `translate(${ox + at.x * s}px, ${oy + at.y * s}px) translate(-50%, -50%) rotate(${deg}deg)`;
      t.style.strokeDashoffset = String(1 - f);
    };
    const frame = (now: number) => {
      const k = motionReduced() ? 1 : Math.min(1, Math.max(0, ((now - born.current) / 1000 - wait) / dur));
      place(k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
      if (k >= 1) {
        if (!done) { done = true; setArrived(true); }
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    frame(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [s, ox, oy, d]);

  useEffect(() => { if (arrived) sfx.sparkle(); }, [arrived]);

  const showEuropa = from === 'europa' || to === 'europa';
  const bodies = showEuropa ? [...PLANETS, vertical ? EUROPA_TALL : EUROPA_WIDE] : PLANETS;
  const font = Math.max(11, 27 * s);
  const sunC = { x: X(SUN), y: Y(SUN) };
  const rocketLen = 86 * s;

  return (
    <div className={`solar-map ${vertical ? 'vertical' : ''} ${arrived ? 'arrived' : ''}`} ref={ref} style={{ top, bottom }}>
      {s > 0 && (
        <>
          <svg className="sm-lines" width={w} height={h} aria-hidden="true">
            <g transform={`translate(${ox} ${oy}) scale(${s})`}>
              {ORBITS.map((o) => (
                <circle key={o.id} className={`sm-orbit ${o.id === to ? 'to' : ''} ${o.id === 'pluto' ? 'far' : ''}`}
                  cx={vertical ? SUN.v : SUN.u} cy={vertical ? SUN.u : SUN.v} r={o.r} />
              ))}
              {ROCKS.map((k, i) => <circle key={i} className="sm-rock" cx={vertical ? k.v : k.u} cy={vertical ? k.u : k.v} r={k.s} opacity={k.o} />)}
              <path className="sm-route-ghost" d={d} />
              <path className="sm-route" d={d} ref={trail} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1} />
              <path d={d} ref={path} fill="none" stroke="none" />
            </g>
          </svg>

          <span className="sm-sun" style={{ left: sunC.x, top: sunC.y, width: (SUN.d / 0.84) * s, height: (SUN.d / 0.84) * s }}>
            <Planet id="sun" />
          </span>
          <span className="sm-label sun" style={{ left: X(SUN_LABEL), top: Y(SUN_LABEL), fontSize: font }}>
            {LEVEL_BY_ID.sun.name}
          </span>

          {bodies.map((b) => {
            const box = (b.d / 0.84) * s;
            const e = EXT[b.id] ?? { w: 1.16, h: 1.16 };
            const isTo = b.id === to;
            const isFrom = b.id === from;
            // Labels go under the planet on wide maps and beside it (away from the middle) on tall ones.
            // Europa's goes beside it, on the side away from the rocket's way in.
            const place = b.id === 'europa' ? (vertical ? 'right' : 'left') : !vertical ? 'below' : b.v < SUN.v ? 'left' : 'right';
            const side = place === 'left' ? -1 : place === 'right' ? 1 : 0;
            const lx = X(b) + side * ((b.d * e.w) / 2 + 10) * s;
            const ly = Y(b) + (side ? 0 : ((b.d * Math.min(e.h, 1.16)) / 2 + 6) * s);
            return (
              <span key={b.id}>
                {isTo && <span className="sm-ring" style={{ left: X(b), top: Y(b), width: (b.d + 46) * s, height: (b.d + 46) * s }} />}
                <span className={`sm-planet ${isTo ? 'to' : ''}`} style={{ left: X(b), top: Y(b), width: box, height: box }}>
                  <Planet id={b.id} />
                </span>
                <span className={`sm-label ${place} ${isTo ? 'to' : ''} ${isFrom ? 'from' : ''}`} style={{ left: lx, top: ly, fontSize: font * (b.id === 'europa' || b.id === 'pluto' ? 0.9 : 1) }}>
                  {b.n && <b>{b.n}</b>}
                  {LEVEL_BY_ID[b.id].name}
                </span>
              </span>
            );
          })}

          <div className="sm-rocket" ref={rocket} style={{ width: rocketLen * (100 / 170), height: rocketLen }}>
            <Rocket look={look} flame={arrived ? 0.3 : 1} />
          </div>
          <span className="sm-note" style={{ fontSize: Math.max(10, 17 * s) }}>Not to scale</span>
        </>
      )}
    </div>
  );
}
