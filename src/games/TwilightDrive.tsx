// Mercury: no air means scorching days and freezing nights. Keep the rover on the twilight path in between.
import { emo } from '../ui/Emo';
import { useRef } from 'react';
import { sfx } from '../audio/sfx';
import { RoverTop } from '../art/Characters';
import { GameFrame } from '../engine/GameFrame';
import { approach, byTier, clamp, rand, starsFor, useFacts, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { Sprite } from '../engine/Sprite';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps } from '../content/types';
import { Obj, ObjInline } from '../ui/Obj';

/** Middle of the twilight path (0–1 of the stage height) at a world position measured in screen widths. */
export function pathY(x: number) {
  return clamp(0.52 + 0.17 * Math.sin(x * 2.1 + 0.3) + 0.07 * Math.sin(x * 4.7 + 1.1), 0.24, 0.8);
}

interface Bat { id: number; x: number; got?: boolean }
const ROVER_X = 0.22;

export function TwilightDrive({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.mercury;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const ptr = usePointer(stageRef);
  const keys = useKeys();
  const facts = useFacts(level.facts, [0.06, 0.3, 0.56, 0.82]);
  const { pops, add } = usePops();
  const duration = byTier(tier, 38, 44, 48);
  const speed = byTier(tier, 0.15, 0.19, 0.24);
  const half = byTier(tier, 0.13, 0.105, 0.085);
  const S = useRef({ t: 0, off: 0, y: 0.5, temp: 0, inBand: 0, bats: [] as Bat[], nextBat: 0.6, id: 0, got: 0, made: 0, warn: 0, craters: [] as { x: number; y: number; r: number }[] });
  const s = S.current;
  if (s.craters.length === 0) for (let i = 0; i < 14; i++) s.craters.push({ x: rand(0, 3), y: rand(0.05, 0.95), r: rand(0.02, 0.06) });
  const p = clamp(s.t / duration, 0, 1);
  const u = Math.min(w, h);

  useLoop((dt) => {
    s.t += dt;
    const prog = clamp(s.t / duration, 0, 1);
    facts.check(prog);
    s.off += speed * dt;
    const ky = (keys.current.has('ArrowDown') ? 1 : 0) - (keys.current.has('ArrowUp') ? 1 : 0);
    if (ky) s.y += ky * 0.7 * dt;
    else if (ptr.current.seen) s.y = approach(s.y, ptr.current.y / h, 7, dt);
    s.y = clamp(s.y, 0.06, 0.94);
    const d = (s.y - pathY(s.off + ROVER_X)) / half;
    s.warn = Math.max(0, s.warn - dt);
    if (d < -1) {
      s.temp = Math.min(1, s.temp + dt * 0.9);
      if (s.warn <= 0 && s.temp > 0.6) { s.warn = 2.5; sfx.boop(); add(ROVER_X * w, s.y * h - u * 0.1, 'Too hot! 🔥', 'bad'); }
    } else if (d > 1) {
      s.temp = Math.max(-1, s.temp - dt * 0.9);
      if (s.warn <= 0 && s.temp < -0.6) { s.warn = 2.5; sfx.boop(); add(ROVER_X * w, s.y * h - u * 0.1, 'Too cold! 🥶', 'bad'); }
    } else {
      s.temp = approach(s.temp, 0, 2.5, dt);
    }
    if (Math.abs(d) <= 1.15) s.inBand += dt;

    s.nextBat -= dt;
    if (s.nextBat <= 0 && prog < 0.95) { s.nextBat = rand(1.4, 2.2); s.made++; s.bats.push({ id: ++s.id, x: s.off + 1.08 }); }
    for (const b of s.bats) {
      const sx = b.x - s.off;
      if (!b.got && Math.hypot((sx - ROVER_X) * w, (pathY(b.x) - s.y) * h) < u * 0.09) {
        b.got = true; s.got++; sfx.collect(); add(sx * w, pathY(b.x) * h, '+1 🔋');
      }
    }
    s.bats = s.bats.filter((b) => !b.got && b.x - s.off > -0.1);
    for (const c of s.craters) if (c.x - s.off < -0.1) { c.x = s.off + rand(1.05, 1.6); c.y = rand(0.05, 0.95); }

    if (prog >= 1) {
      const f = s.inBand / Math.max(1, s.t);
      mission.win(starsFor(f, byTier(tier, 0.4, 0.5, 0.55), byTier(tier, 0.65, 0.72, 0.78)));
    }
  }, mission.running && w > 0);

  // Path shape for this frame.
  const top: string[] = [];
  const bottom: string[] = [];
  const mid: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const sx = -0.05 + i * 0.0275;
    const y = pathY(s.off + sx);
    top.push(`${sx * w},${(y - half) * h}`);
    bottom.push(`${sx * w},${(y + half) * h}`);
    mid.push(`${sx * w},${y * h}`);
  }
  const dayPoly = `${-0.05 * w},0 ${1.05 * w},0 ${[...top].reverse().join(' ')}`;
  const nightPoly = `${bottom.join(' ')} ${1.05 * w},${h} ${-0.05 * w},${h}`;
  const bandPoly = `${top.join(' ')} ${[...bottom].reverse().join(' ')}`;
  const roverW = u * 0.17;
  const state = s.temp > 0.35 ? 'hot' : s.temp < -0.35 ? 'cold' : 'ok';
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-mercury" progress={p} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<><span><ObjInline e="🔋" /> {s.got}</span><span className={`sp-temp ${state}`}>{emo(state === 'hot' ? '🔥 Hot!' : state === 'cold' ? '🥶 Cold!' : '😊 Just right')}</span></>}>
      {w > 0 && (
        <svg className="sp-fill" width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
          <defs>
            <linearGradient id="merc-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffb347" /><stop offset="1" stopColor="#ff6a3d" /></linearGradient>
            <linearGradient id="merc-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#24306b" /><stop offset="1" stopColor="#0b1033" /></linearGradient>
            <pattern id="merc-tex" patternUnits="userSpaceOnUse" width={u * 0.9} height={u * 0.9} x={-(s.off * w) % (u * 0.9)}>
              <image href={`${import.meta.env.BASE_URL}img/bg/mercury-ground.webp`} width={u * 0.9} height={u * 0.9} />
            </pattern>
          </defs>
          <rect width={w} height={h} fill="url(#merc-tex)" />
          <polygon points={dayPoly} fill="url(#merc-day)" opacity="0.55" style={{ mixBlendMode: 'multiply' }} />
          <polygon points={nightPoly} fill="url(#merc-night)" opacity="0.82" />
          <polygon points={bandPoly} fill="#b388ff" opacity="0.55" stroke="#e9ddff" strokeWidth="3" />
          <polyline points={mid.join(' ')} fill="none" stroke="#fff" strokeWidth="3" strokeDasharray="10 14" opacity="0.7" />
        </svg>
      )}
      <div className="sp-merc-sun" />
      <div className="sp-zone-label day"><ObjInline e="☀️" /> Day side: 800 °F</div>
      <div className="sp-zone-label night"><ObjInline e="🌙" /> Night side: −290 °F</div>
      {s.bats.map((b) => <Sprite key={b.id} x={(b.x - s.off) * w} y={pathY(b.x) * h} size={u * 0.085} className="k-bat"><Obj e="🔋" /></Sprite>)}
      <div className="sp-thermo" aria-hidden="true"><span style={{ height: `${50 + s.temp * 50}%`, background: s.temp > 0.35 ? '#ef4444' : s.temp < -0.35 ? '#38bdf8' : '#a78bfa' }} /></div>
      {w > 0 && (
        <div className={`sp-rover ${state}`} style={{ width: roverW, height: roverW * 1.2, transform: `translate(${ROVER_X * w - roverW / 2}px, ${s.y * h - roverW * 0.6}px) rotate(90deg)` }}>
          <RoverTop look={captain.look} />
        </div>
      )}
      {mission.phase === 'play' && s.t < 6 && <div className="sp-hint"><ObjInline e="↕️" /> Stay on the purple path!</div>}
    </GameFrame>
  );
}
