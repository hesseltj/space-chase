// Venus: thick clouds hide the ground. Radar pings see through them and say "warmer" or "colder".
import { Icon } from '../ui/Icon';
import { useRef, useState } from 'react';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { GAME_LINES } from '../content/lines';
import { Cosmo, Rocket } from '../art/Characters';
import { GameFrame } from '../engine/GameFrame';
import { byTier, clamp, rand, starsFor, useFacts, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { Sprite } from '../engine/Sprite';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps } from '../content/types';
import { ObjInline } from '../ui/Obj';

interface Spot { x: number; y: number; found?: boolean; kind?: 'volcano' | 'mountain' | 'crater' }
interface Ping { x: number; y: number; age: number; id: number }

/** Random spots, spread apart (positions are 0–1 of the stage). */
export function scatter(n: number, minGap: number, avoid: Spot[] = []): Spot[] {
  const out: Spot[] = [];
  for (let tries = 0; out.length < n && tries < 4000; tries++) {
    const c = { x: rand(0.08, 0.92), y: rand(0.34, 0.9) };
    if ([...out, ...avoid].every((o) => Math.hypot(o.x - c.x, (o.y - c.y) * 0.7) >= minGap)) out.push(c);
  }
  while (out.length < n) out.push({ x: rand(0.1, 0.9), y: rand(0.35, 0.9) });
  return out;
}

/** Ring radius (0–1) over a ping's life. */
export function pingRadius(age: number) {
  if (age < 0.35) return age / 0.35;
  if (age < 1.9) return 1;
  return Math.max(0, 1 - (age - 1.9) / 0.4);
}

export function CloudRadar({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.venus;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const facts = useFacts(level.facts);
  const { pops, add } = usePops();
  const count = byTier(tier, 4, 5, 6);
  const [world] = useState(() => {
    const beacons = scatter(count, 0.2);
    const features = scatter(4, 0.16, beacons).map((f, i) => ({ ...f, kind: (['volcano', 'mountain', 'volcano', 'crater'] as const)[i] }));
    return { beacons, features };
  });
  const S = useRef({ ping: null as Ping | null, pings: 0, found: 0, misses: 0, hint: null as null | { text: string; tone: string }, arrow: null as null | { x: number; y: number; angle: number }, id: 0, featureFact: false, doneAt: 0, t: 0 });
  const s = S.current;
  const u = Math.min(w, h);
  const R = byTier(tier, 0.21, 0.18, 0.15) * u;

  usePointer(stageRef, (x, y) => {
    if (!mission.running || y < u * 0.16) return;
    s.ping = { x, y, age: 0, id: ++s.id };
    s.pings++;
    s.arrow = null;
    const left = world.beacons.filter((b) => !b.found);
    let best = left[0];
    let d = Infinity;
    for (const b of left) {
      const bd = Math.hypot(b.x * w - x, b.y * h - y);
      if (bd < d) { d = bd; best = b; }
    }
    sfx.ping(clamp(1 - d / (5 * R), 0, 1));
    // Features revealed by this ping.
    const seen = world.features.filter((f) => Math.hypot(f.x * w - x, f.y * h - y) < R);
    if (best && d < R * 0.92) {
      s.misses = 0;
      s.hint = { text: GAME_LINES.radarFound, tone: 'found' };
      say(GAME_LINES.radarFound, 'cosmo');
      const target = best;
      setTimeout(() => {
        if (target.found) return;
        target.found = true;
        s.found++;
        sfx.collect();
        add(target.x * w, target.y * h - u * 0.08, 'Found it! ✨');
        facts.showIndex(s.found - 1);
        if (s.found >= world.beacons.length) s.doneAt = s.t + 1.2;
      }, 380);
      return;
    }
    s.misses++;
    const [line, tone] = d < 2 * R ? [GAME_LINES.radarHot, 'hot'] : d < 3.6 * R ? [GAME_LINES.radarWarm, 'warm'] : [GAME_LINES.radarCold, 'cold'];
    const text = line;
    s.hint = { text, tone };
    if (seen.some((f) => f.kind === 'volcano') && !s.featureFact) { s.featureFact = true; facts.show(level.facts[6]); }
    else say(line, 'cosmo');
    if (best && s.misses >= byTier(tier, 2, 3, 4)) {
      s.arrow = { x, y, angle: Math.atan2(best.y * h - y, best.x * w - x) };
    }
  });

  useLoop((dt) => {
    s.t += dt;
    if (s.ping) { s.ping.age += dt; if (s.ping.age > 2.3) s.ping = null; }
    if (s.doneAt && s.t >= s.doneAt) {
      s.doneAt = 0;
      const per = s.pings / world.beacons.length;
      mission.win(starsFor(-per, -byTier(tier, 5, 4.2, 3.6), -byTier(tier, 3, 2.6, 2.2)));
    }
  }, mission.running && w > 0);

  const r = s.ping ? pingRadius(s.ping.age) * R : 0;
  const mask = s.ping && r > 2 ? `radial-gradient(circle ${r}px at ${s.ping.x}px ${s.ping.y}px, transparent ${r * 0.78}px, #000 ${r}px)` : undefined;
  const shipH = u * 0.17;
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-venus" progress={s.found / world.beacons.length} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<><span><ObjInline e="🫧" /> {s.found}/{world.beacons.length}</span><span><ObjInline e="📡" /> {s.pings}</span></>}>
      <div className="sp-venus-ground">
        {world.features.map((f, i) => (
          <Sprite key={i} x={f.x * w} y={f.y * h} size={u * (f.kind === 'crater' ? 0.14 : 0.16)} className={`k-${f.kind}`}>
            {f.kind === 'volcano' ? '🌋' : f.kind === 'mountain' ? '⛰️' : ''}
          </Sprite>
        ))}
        {world.beacons.map((b, i) => !b.found && <Sprite key={i} x={b.x * w} y={b.y * h} size={u * 0.1} className="k-beacon"><span /></Sprite>)}
      </div>
      <div className="sp-venus-clouds" style={mask ? { WebkitMaskImage: mask, maskImage: mask } : undefined}><i /><i /></div>
      {world.beacons.map((b, i) => b.found && <Sprite key={i} x={b.x * w} y={b.y * h} size={u * 0.1} className="k-beacon found"><span /></Sprite>)}
      {s.ping && (
        <>
          <svg className="sp-fill" width={w} height={h}>
            <line x1={w / 2} y1={shipH * 0.9} x2={s.ping.x} y2={s.ping.y} stroke="#7cf7ff" strokeWidth="3" strokeDasharray="8 10" className="sp-beam" />
          </svg>
          <div key={s.ping.id} className={`sp-ping-ring ${s.hint?.tone ?? ''}`} style={{ left: s.ping.x, top: s.ping.y, width: R * 2, height: R * 2 }} />
        </>
      )}
      {s.arrow && (
        <div className="sp-helper" style={{ left: s.arrow.x, top: s.arrow.y }}>
          <span className="sp-helper-arrow" style={{ transform: `rotate(${s.arrow.angle}rad) translateX(${u * 0.12}px)` }}><Icon name="right" size={44} /></span>
          <span className="sp-helper-cosmo"><Cosmo /></span>
        </div>
      )}
      {w > 0 && (
        <div className="sp-ship hover" style={{ width: shipH * 0.59, height: shipH, transform: `translate(${w / 2 - shipH * 0.295}px, ${-shipH * 0.05}px) rotate(0deg)` }}>
          <Rocket look={captain.look} flame={0.3} />
        </div>
      )}
      {s.hint && mission.phase === 'play' && <div key={s.pings} className={`sp-radar-hint ${s.hint.tone}`}>{s.hint.text}</div>}
      {mission.phase === 'play' && s.pings === 0 && <div className="sp-hint"><ObjInline e="👆" /> Tap the clouds to send a radar ping!</div>}
    </GameFrame>
  );
}
