// Neptune: the fastest winds in the solar system blow the falling diamonds sideways. Catch them!
import { Icon } from '../ui/Icon';
import { useRef } from 'react';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { GAME_LINES } from '../content/lines';
import { Diamond, Rocket } from '../art/Characters';
import { GameFrame } from '../engine/GameFrame';
import { approach, byTier, clamp, rand, useFacts, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { Sprite } from '../engine/Sprite';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps, Stars } from '../content/types';
import { ObjInline } from '../ui/Obj';

interface Drop { id: number; x: number; y: number; hail: boolean; color: string; spin: number; done?: boolean }
const GEMS = ['#a5f3fc', '#c4b5fd', '#fbcfe8', '#bbf7d0', '#fde68a'];
const NET_Y = 0.74;

export function DiamondRain({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.neptune;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const ptr = usePointer(stageRef);
  const keys = useKeys();
  const facts = useFacts(level.facts, [0.04, 0.3, 0.55, 0.78, 0.95]);
  const { pops, add } = usePops();
  const goal = byTier(tier, 12, 16, 20);
  const fall = byTier(tier, 0.2, 0.25, 0.3);
  const maxWind = byTier(tier, 0.1, 0.17, 0.23);
  const hailEvery = byTier(tier, 4.5, 3, 2.1);
  const S = useRef({
    t: 0, x: 0.5, drops: [] as Drop[], nextGem: 0.4, nextHail: 3, id: 0, caught: 0, missed: 0, hits: 0, stun: 0,
    wind: 0, windTarget: maxWind * 0.6, windTimer: 5, warn: 0,
    streaks: Array.from({ length: 16 }, () => ({ x: rand(0, 1), y: rand(0, 1), len: rand(0.05, 0.12) })),
  });
  const s = S.current;
  const u = Math.min(w, h);

  useLoop((dt) => {
    s.t += dt;
    facts.check(s.caught / goal);
    s.windTimer -= dt;
    if (s.windTimer <= 1.2 && s.warn <= 0 && s.windTimer > 0) { s.warn = 1.2; sfx.whoosh(); }
    s.warn = Math.max(0, s.warn - dt);
    if (s.windTimer <= 0) {
      s.windTimer = rand(4, 6.5);
      const flip = Math.sign(s.windTarget) || 1;
      s.windTarget = -flip * rand(maxWind * 0.5, maxWind);
      say(s.windTarget > 0 ? GAME_LINES.windRight : GAME_LINES.windLeft, 'cosmo');
    }
    s.wind = approach(s.wind, s.windTarget, 1.5, dt);

    if (s.stun > 0) s.stun -= dt;
    else {
      const kx = (keys.current.has('ArrowRight') ? 1 : 0) - (keys.current.has('ArrowLeft') ? 1 : 0);
      if (kx) s.x += kx * 0.8 * dt;
      else if (ptr.current.seen) s.x = approach(s.x, ptr.current.x / w, 10, dt);
    }
    s.x = clamp(s.x, 0.07, 0.93);

    s.nextGem -= dt;
    if (s.nextGem <= 0 && s.caught < goal) {
      s.nextGem = byTier(tier, 1.0, 0.85, 0.75) * rand(0.8, 1.2);
      // Start upwind so the wind carries the diamond across the screen.
      const x = clamp(rand(0.15, 0.85) - s.windTarget * (NET_Y / fall) * 0.6, 0.05, 0.95);
      s.drops.push({ id: ++s.id, x, y: -0.06, hail: false, color: GEMS[s.id % GEMS.length], spin: rand(-30, 30) });
    }
    s.nextHail -= dt;
    if (s.nextHail <= 0 && s.caught < goal) {
      s.nextHail = hailEvery * rand(0.8, 1.3);
      s.drops.push({ id: ++s.id, x: rand(0.1, 0.9), y: -0.06, hail: true, color: '', spin: 0 });
    }
    const half = 0.11 * u / w;
    for (const d of s.drops) {
      d.y += fall * (d.hail ? 1.25 : 1) * dt;
      d.x += s.wind * dt * (d.hail ? 0.6 : 1);
      if (d.x < 0.03 || d.x > 0.97) d.x = clamp(d.x, 0.03, 0.97);
      if (d.done || d.y < NET_Y - 0.035 || d.y > NET_Y + 0.05) continue;
      if (Math.abs(d.x - s.x) > half) continue;
      d.done = true;
      if (d.hail) {
        if (s.stun <= 0) { s.hits++; s.stun = 1; sfx.bump(); add(s.x * w, NET_Y * h - u * 0.1, 'Brrr! 🧊', 'bad'); }
      } else {
        s.caught++; sfx.collect(); add(d.x * w, NET_Y * h - u * 0.08, '+1 💎');
      }
    }
    for (const d of s.drops) if (!d.done && !d.hail && d.y > 1.02) { d.done = true; s.missed++; }
    s.drops = s.drops.filter((d) => !d.done && d.y < 1.05);
    for (const st of s.streaks) {
      st.x += s.wind * dt * 9;
      if (st.x > 1.15) { st.x = -0.15; st.y = rand(0, 1); }
      if (st.x < -0.15) { st.x = 1.15; st.y = rand(0, 1); }
    }
    if (s.caught >= goal) {
      const ratio = s.caught / Math.max(1, s.caught + s.missed);
      let stars = 3;
      if (s.hits > byTier(tier, 2, 2, 1)) stars--;
      if (s.hits > byTier(tier, 5, 4, 3)) stars--;
      if (ratio < 0.45) stars--;
      mission.win(Math.max(1, stars) as Stars);
    }
  }, mission.running && w > 0);

  const shipH = u * 0.22;
  const windDir = s.windTarget > 0 ? 1 : -1;
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-neptune" progress={s.caught / goal} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<span><ObjInline e="💎" /> {s.caught}/{goal}</span>}>
      <div className="sp-neptune-spot" />
      {s.streaks.map((st, i) => (
        <span key={i} className="sp-streak" style={{ left: st.x * w, top: st.y * h, width: st.len * w * (0.4 + Math.abs(s.wind) * 5), opacity: 0.15 + Math.abs(s.wind) * 2.5 }} />
      ))}
      <div className={`sp-windsock ${s.warn > 0 ? 'warn' : ''}`}>
        <span style={{ transform: `scaleX(${s.wind >= 0 ? 1 : -1})` }}><ObjInline e="💨" /></span>
        <b>{s.warn > 0 ? 'Wind changing!' : `${Math.round(Math.abs(s.wind) * 5200)} mph`}</b>
        <i style={{ transform: `scaleX(${windDir})` }}><Icon name="right" size={28} /></i>
      </div>
      {s.drops.map((d) => d.hail
        ? <Sprite key={d.id} x={d.x * w} y={d.y * h} size={u * 0.08} className="k-hail"><span /></Sprite>
        : <Sprite key={d.id} x={d.x * w} y={d.y * h} size={u * 0.09} rot={d.spin + s.wind * 150} className="k-gem"><Diamond color={d.color} /></Sprite>)}
      {w > 0 && (
        <div className={`sp-catcher ${s.stun > 0 ? 'stunned' : ''}`} style={{ width: u * 0.24, transform: `translate(${s.x * w - u * 0.12}px, ${NET_Y * h - u * 0.05}px)` }}>
          <div className="sp-net"><span>{Array.from({ length: s.caught > 0 ? Math.min(3, 1 + Math.floor(s.caught / 6)) : 0 }, (_, k) => <ObjInline key={k} e="💎" />)}</span></div>
          <div className="sp-catcher-ship" style={{ width: shipH * 0.59 * 0.8, height: shipH * 0.8 }}><Rocket look={captain.look} flame={0.6} /></div>
        </div>
      )}
      {mission.phase === 'play' && s.t < 6 && <div className="sp-hint"><ObjInline e="👆" /> Drag to catch the diamonds!</div>}
    </GameFrame>
  );
}
