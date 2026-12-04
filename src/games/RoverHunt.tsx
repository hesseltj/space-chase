// Mars: drive the rover to glowing rocks the aliens left behind. Dust devils spin you around.
import { useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { GAME_LINES } from '../content/lines';
import { RoverTop } from '../art/Characters';
import { GameFrame } from '../engine/GameFrame';
import { byTier, rand, useFacts, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { Sprite } from '../engine/Sprite';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps, Stars } from '../content/types';
import { scatter } from './CloudRadar';
import { Obj, ObjInline } from '../ui/Obj';

interface Devil { x: number; y: number; vx: number; vy: number; turn: number }

export function RoverHunt({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.mars;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const keys = useKeys();
  const facts = useFacts(level.facts);
  const { pops, add } = usePops();
  const count = byTier(tier, 5, 6, 7);
  const devilSpeed = byTier(tier, 0.07, 0.1, 0.13);
  const [world] = useState(() => {
    const start = { x: 0.5, y: 0.85 };
    const rocks = scatter(count, 0.19, [start]).map((r) => ({ ...r, y: r.y - 0.22 }));
    const decor = Array.from({ length: 10 }, () => ({ x: rand(0, 1), y: rand(0.05, 1), r: rand(0.03, 0.08), crater: Math.random() < 0.5 }));
    const devils: Devil[] = Array.from({ length: byTier(tier, 1, 2, 3) }, (_, i) => ({ x: 0.2 + i * 0.3, y: 0.2 + (i % 2) * 0.2, vx: rand(-1, 1), vy: rand(-1, 1), turn: rand(1, 3) }));
    return { rocks, decor, devils };
  });
  const S = useRef({ x: 0.5, y: 0.85, tx: 0.5, ty: 0.85, angle: 0, spin: 0, got: 0, hits: 0, storm: false, done: false });
  const s = S.current;
  const u = Math.min(w, h);
  const ptr = usePointer(stageRef, (x, y) => { s.tx = x / w; s.ty = y / h; });

  useLoop((dt) => {
    if (ptr.current.down) { s.tx = ptr.current.x / w; s.ty = ptr.current.y / h; }
    const kx = (keys.current.has('ArrowRight') ? 1 : 0) - (keys.current.has('ArrowLeft') ? 1 : 0);
    const ky = (keys.current.has('ArrowDown') ? 1 : 0) - (keys.current.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { s.tx = s.x + kx * 0.2; s.ty = s.y + ky * 0.2; }
    const speed = byTier(tier, 0.36, 0.4, 0.46) * u;
    if (s.spin > 0) {
      s.spin -= dt;
      s.angle += dt * 900;
    } else {
      const dx = (s.tx - s.x) * w;
      const dy = (s.ty - s.y) * h;
      const d = Math.hypot(dx, dy);
      if (d > 4) {
        const step = Math.min(d, speed * dt);
        s.x += (dx / d) * step / w;
        s.y += (dy / d) * step / h;
        const want = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
        const diff = ((want - s.angle) % 360 + 540) % 360 - 180;
        s.angle += diff * Math.min(1, dt * 10);
      }
    }
    s.x = Math.min(0.96, Math.max(0.04, s.x));
    s.y = Math.min(0.95, Math.max(0.05, s.y));

    for (const r of world.rocks) {
      if (r.found || Math.hypot((r.x - s.x) * w, (r.y - s.y) * h) > u * 0.09) continue;
      r.found = true;
      s.got++;
      sfx.collect();
      add(r.x * w, r.y * h - u * 0.08, 'Got it! 🪨');
      facts.showIndex(s.got - 1);
      if (tier > 0 && !s.storm && s.got >= Math.ceil(count / 2)) {
        s.storm = true;
        setTimeout(() => { sfx.whoosh(); say(GAME_LINES.marsDust, 'cosmo'); }, 4200);
      }
    }
    for (const dv of world.devils) {
      dv.turn -= dt;
      if (dv.turn <= 0) { dv.turn = rand(1.5, 3.5); const a = rand(0, Math.PI * 2); dv.vx = Math.cos(a); dv.vy = Math.sin(a); }
      dv.x += dv.vx * devilSpeed * dt * (u / w);
      dv.y += dv.vy * devilSpeed * dt * (u / h);
      if (dv.x < 0.05 || dv.x > 0.95) dv.vx = -dv.vx;
      if (dv.y < 0.08 || dv.y > 0.95) dv.vy = -dv.vy;
      dv.x = Math.min(0.95, Math.max(0.05, dv.x));
      dv.y = Math.min(0.95, Math.max(0.08, dv.y));
      const dx = (s.x - dv.x) * w;
      const dy = (s.y - dv.y) * h;
      const d = Math.hypot(dx, dy);
      if (d < u * 0.1 && s.spin <= 0) {
        s.spin = 0.9; s.hits++; sfx.bump(); add(s.x * w, s.y * h - u * 0.1, 'Whirr! 🌪️', 'bad');
        const push = (u * 0.16) / Math.max(1, d);
        s.x += (dx * push) / w; s.y += (dy * push) / h; s.tx = s.x; s.ty = s.y;
      }
    }
    if (s.got >= world.rocks.length && !s.done) {
      s.done = true;
      let stars = 3;
      if (s.hits > byTier(tier, 2, 1, 1)) stars--;
      if (s.hits > byTier(tier, 5, 4, 3)) stars--;
      setTimeout(() => mission.win(stars as Stars), 900);
    }
  }, mission.running && w > 0);

  const roverW = u * 0.13;
  const stormOn = s.storm && s.got < world.rocks.length;
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-mars" progress={s.got / world.rocks.length} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<span><ObjInline e="🪨" /> {s.got}/{world.rocks.length}</span>}>
      <div className="sp-mars-ground" />
      {world.decor.map((d, i) => d.crater
        ? <div key={i} className="sp-crater" style={{ left: d.x * w, top: d.y * h, width: d.r * u * 2, height: d.r * u * 1.4 }} />
        : <Sprite key={i} x={d.x * w} y={d.y * h} size={d.r * u * 1.4} className="k-pebble"><Obj e="🪨" /></Sprite>)}
      {world.rocks.map((r, i) => !r.found && <Sprite key={i} x={r.x * w} y={r.y * h} size={u * 0.09} className="k-glowrock"><span /></Sprite>)}
      {w > 0 && (
        <div className={`sp-rover ${s.spin > 0 ? 'spinning' : ''}`} style={{ width: roverW, height: roverW * 1.2, transform: `translate(${s.x * w - roverW / 2}px, ${s.y * h - roverW * 0.6}px) rotate(${s.angle}deg)` }}>
          <RoverTop look={captain.look} />
        </div>
      )}
      {world.devils.map((d, i) => <Sprite key={i} x={d.x * w} y={d.y * h} size={u * 0.16} className="k-devil"><Obj e="🌪️" /></Sprite>)}
      {stormOn && w > 0 && (
        <div className="sp-storm" style={{ background: `radial-gradient(circle ${u * 0.28}px at ${s.x * w}px ${s.y * h}px, transparent 40%, #b4532acc 100%)` }} />
      )}
      {stormOn && world.rocks.map((r, i) => !r.found && <Sprite key={`g${i}`} x={r.x * w} y={r.y * h} size={u * 0.06} className="k-glowrock faint"><span /></Sprite>)}
      {mission.phase === 'play' && s.got === 0 && <div className="sp-hint"><ObjInline e="👆" /> Tap where you want the rover to go!</div>}
    </GameFrame>
  );
}
