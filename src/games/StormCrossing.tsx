// Jupiter: hop across the cloud stripes. Winds blow each stripe a different way; dodge the storms.
import { Icon } from '../ui/Icon';
import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { sfx } from '../audio/sfx';
import { AlienShip, Rocket } from '../art/Characters';
import { GameFrame } from '../engine/GameFrame';
import { approach, byTier, clamp, rand, useFacts, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps, Stars, Tier } from '../content/types';
import { ObjInline } from '../ui/Obj';

interface Storm { x: number; w: number; red?: boolean }
interface Lane { dir: 1 | -1; speed: number; storms: Storm[]; color: string }
const LOOP = 1.6; // storms wrap around a loop a bit wider than the screen
const COLORS = ['#f3e2c6', '#d9a46c', '#efd9b4', '#c98a5a', '#f5e6cc', '#b9704a', '#e8c9a0'];

export function makeLanes(n: number, tier: Tier, round: number): Lane[] {
  const red = Math.floor(n / 2) + (round % 2);
  return Array.from({ length: n }, (_, i) => {
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const speed = byTier(tier, 0.1, 0.13, 0.16) * (1 + round * 0.18) * rand(0.8, 1.25);
    if (i + 1 === red) return { dir, speed: speed * 0.55, storms: [{ x: rand(0, 1), w: byTier(tier, 0.26, 0.3, 0.32), red: true }], color: COLORS[i % COLORS.length] };
    const k = byTier(tier, 1, 2, 2) + (round > 0 && Math.random() < 0.4 ? 1 : 0);
    const storms = Array.from({ length: k }, (_, j) => ({ x: (j * LOOP) / k + rand(0, 0.2), w: rand(0.12, Math.min(0.2, 0.55 / k)) }));
    return { dir, speed, storms, color: COLORS[i % COLORS.length] };
  });
}

export function StormCrossing({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.jupiter;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const facts = useFacts(level.facts);
  const { pops, add } = usePops();
  const nLanes = byTier(tier, 4, 5, 6);
  const total = byTier(tier, 2, 3, 3);
  const S = useRef({ t: 0, lanes: makeLanes(nLanes, tier, 0), row: 0, vy: 0, x: 0.5, slide: 0, crossings: 0, hits: 0, inv: 0, spin: 0, redSeen: false, busy: 0 });
  const s = S.current;
  const rows = nLanes + 2;
  const rh = h / rows;
  const u = Math.min(w, h);

  const hop = useCallback((d: 1 | -1) => {
    if (!mission.running || s.busy > 0) return;
    const next = clamp(s.row + d, 0, nLanes + 1);
    if (next === s.row) return;
    s.row = next;
    sfx.whoosh();
  }, [mission.running, nLanes, s]);

  useKeys((k) => { if (k === 'ArrowUp' || k === ' ') hop(1); if (k === 'ArrowDown') hop(-1); });
  const keys = useKeys();
  usePointer(stageRef, () => hop(1));

  useLoop((dt) => {
    s.t += dt;
    if (s.t > 0.6) facts.showIndex(0);
    s.inv = Math.max(0, s.inv - dt);
    s.spin = Math.max(0, s.spin - dt);
    s.busy = Math.max(0, s.busy - dt);
    s.vy = approach(s.vy, s.row, 14, dt);
    const kx = (keys.current.has('ArrowRight') ? 1 : 0) - (keys.current.has('ArrowLeft') ? 1 : 0);
    s.x += (kx || s.slide) * 0.42 * dt;
    for (const lane of s.lanes) for (const st of lane.storms) {
      st.x += lane.dir * lane.speed * dt;
      if (st.x > 1 + 0.3) st.x -= LOOP;
      if (st.x < -0.3) st.x += LOOP;
    }
    const laneIdx = s.row - 1;
    const lane = s.lanes[laneIdx];
    if (lane) s.x += lane.dir * byTier(tier, 0.025, 0.04, 0.05) * dt;
    s.x = clamp(s.x, 0.06, 0.94);
    if (lane?.storms.some((st) => st.red) && !s.redSeen) { s.redSeen = true; facts.showIndex(2); }

    // Hit a storm? Only once the ship has finished hopping into the lane.
    if (lane && s.inv <= 0 && Math.abs(s.vy - s.row) < 0.25) {
      const shipHalf = (rh * 0.28) / w;
      if (lane.storms.some((st) => Math.abs(st.x - s.x) < st.w / 2 + shipHalf)) {
        s.hits++; s.inv = 1.4; s.spin = 0.7; sfx.bump();
        add(s.x * w, h - (s.row + 0.5) * rh - rh * 0.5, 'Whoa! 🌀', 'bad');
        s.row = Math.max(0, s.row - 1);
      }
    }
    if (s.row === nLanes + 1 && Math.abs(s.vy - s.row) < 0.1 && s.busy <= 0) {
      s.crossings++;
      sfx.collect();
      if (s.crossings >= total) {
        let stars = 3;
        if (s.hits > byTier(tier, 2, 2, 1)) stars--;
        if (s.hits > byTier(tier, 5, 5, 4)) stars--;
        mission.win(stars as Stars);
      } else {
        add(s.x * w, rh, `Crossing ${s.crossings} of ${total}! <ObjInline e="✅" />`);
        facts.showIndex(s.crossings === 1 ? 1 : 3);
        s.busy = 0.8;
        s.lanes = makeLanes(nLanes, tier, s.crossings);
        s.row = 0;
      }
    }
  }, mission.running && w > 0);

  const progress = (s.crossings + Math.min(s.row, nLanes + 1) / (nLanes + 1)) / total;
  const shipH = Math.min(rh * 0.95, u * 0.2);
  const shipY = h - (s.vy + 0.5) * rh;
  const slide = (d: number) => ({
    onPointerDown: (e: ReactPointerEvent) => { e.preventDefault(); s.slide = d; },
    onPointerUp: () => { s.slide = 0; }, onPointerLeave: () => { s.slide = 0; }, onPointerCancel: () => { s.slide = 0; },
  });
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-jupiter" progress={mission.phase === 'won' ? 1 : progress} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<span><ObjInline e="🌀" /> {s.crossings}/{total}</span>}
      controls={<>
        <button className="sp-ctl" {...slide(-1)} aria-label="Slide left"><Icon name="left" size={34} /></button>
        <button className="sp-ctl big" onClick={() => hop(1)} aria-label="Hop up"><Icon name="up" size={38} /></button>
        <button className="sp-ctl" onClick={() => hop(-1)} aria-label="Hop down"><Icon name="down" size={34} /></button>
        <button className="sp-ctl" {...slide(1)} aria-label="Slide right"><Icon name="right" size={34} /></button>
      </>}>
      {h > 0 && <>
        <div className="sp-jup-strip goal" style={{ top: 0, height: rh }}>
          <span className="sp-jup-alien"><AlienShip /></span>
        </div>
        {s.lanes.map((lane, i) => {
          const top = h - (i + 1.5) * rh;
          return (
            <div key={i} className="sp-jup-lane" style={{ top, height: rh, background: `${lane.color}a6`, ['--flow' as string]: `${lane.dir * 40}px` }}>
              <span className="sp-jup-wind"><Icon name={lane.dir > 0 ? 'right' : 'left'} size={26} /></span>
              {lane.storms.map((st, j) => (
                <div key={j} className={`sp-storm-oval ${st.red ? 'red' : ''}`} style={{ left: (st.x - st.w / 2) * w, width: st.w * w, height: rh * 0.84, top: rh * 0.08 }}>
                  <svg viewBox="0 0 100 50" preserveAspectRatio="none" width="100%" height="100%">
                    <ellipse cx="50" cy="25" rx="48" ry="23" fill={st.red ? '#c2410c' : '#fff8ec'} stroke={st.red ? '#f8d2b0' : '#c9a27a'} strokeWidth="3" />
                    <path className="sp-swirl" d="M50 25 m-30 0 a30 14 0 1 0 60 0 a22 10 0 1 0 -44 0 a14 6 0 1 0 28 0" fill="none" stroke={st.red ? '#ffb38a' : '#d9b48c'} strokeWidth="3" />
                  </svg>
                  {!st.red && (i + j) % 3 === 0 && <span className="sp-zap"><ObjInline e="⚡" /></span>}
                </div>
              ))}
            </div>
          );
        })}
        <div className="sp-jup-strip start" style={{ top: h - rh, height: rh }}><span>Start</span></div>
      </>}
      {w > 0 && (
        <div className={`sp-ship ${s.inv > 0 ? 'hurt' : ''} ${s.spin > 0 ? 'spin' : ''}`} style={{
          width: shipH * 0.59, height: shipH, transform: `translate(${s.x * w - shipH * 0.295}px, ${shipY - shipH * 0.5}px)`,
        }}>
          <Rocket look={captain.look} flame={0.5} />
        </div>
      )}
      {mission.phase === 'play' && s.t < 6 && s.crossings === 0 && <div className="sp-hint"><Icon name="up" size={24} /> Tap to hop up a stripe!</div>}
    </GameFrame>
  );
}
