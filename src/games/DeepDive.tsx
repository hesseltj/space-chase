// Europa: drill through the ice shell, then dive into the dark ocean and follow the glowing lights.
import { useRef } from 'react';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { GAME_LINES } from '../content/lines';
import { Bloop, Rocket, Sub } from '../art/Characters';
import { Planet } from '../art/Planet';
import { GameFrame } from '../engine/GameFrame';
import { approach, byTier, clamp, rand, useFacts, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { Sprite } from '../engine/Sprite';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps, Stars } from '../content/types';
import { ObjInline } from '../ui/Obj';

interface Thing { id: number; x: number; y: number; kind: 'orb' | 'ice' | 'jelly'; r: number; done?: boolean; hue: number }
interface Chip { id: number; x: number; y: number; vx: number; vy: number; life: number }
const DRILL_SHARE = 0.25;

export function DeepDive({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.europa;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const facts = useFacts(level.facts);
  const { pops, add } = usePops();
  const taps = byTier(tier, 14, 18, 22);
  const diveTime = byTier(tier, 32, 36, 40);
  const rise = byTier(tier, 0.13, 0.16, 0.19);
  const S = useRef({
    phase: 'drill' as 'drill' | 'splash' | 'dive', drilled: 0, t: 0, splashT: 0, x: 0.5, y: 0.35,
    things: [] as Thing[], chips: [] as Chip[], nextOrb: 0.5, nextIce: 2, nextJelly: 3, id: 0, got: 0, made: 0, hits: 0, inv: 0,
  });
  const s = S.current;
  const u = Math.min(w, h);

  const drill = () => {
    if (!mission.running || s.phase !== 'drill') return;
    s.drilled++;
    sfx.drill();
    for (let i = 0; i < 4; i++) s.chips.push({ id: ++s.id, x: 0.5, y: 0.2 + (s.drilled / taps) * 0.55, vx: rand(-0.5, 0.5), vy: rand(-0.7, -0.2), life: 0.6 });
    if (s.drilled === 1) facts.showIndex(0);
    if (s.drilled === Math.ceil(taps / 2)) facts.showIndex(1);
    if (s.drilled >= taps) {
      s.phase = 'splash';
      s.splashT = 0;
      sfx.splash();
      setTimeout(() => say(GAME_LINES.europaSplash, 'cosmo'), 300);
    }
  };
  const ptr = usePointer(stageRef, drill);
  const keys = useKeys((k) => { if (k === ' ') drill(); });

  useLoop((dt) => {
    for (const c of s.chips) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 1.6 * dt; c.life -= dt; }
    s.chips = s.chips.filter((c) => c.life > 0);
    if (s.phase === 'splash') {
      s.splashT += dt;
      if (s.splashT > 2.2) { s.phase = 'dive'; s.t = 0; }
      return;
    }
    if (s.phase !== 'dive') return;
    s.t += dt;
    const prog = clamp(s.t / diveTime, 0, 1);
    if (prog > 0.08) facts.showIndex(2);
    if (prog > 0.45) facts.showIndex(3);
    if (prog > 0.8) facts.showIndex(4);
    s.inv = Math.max(0, s.inv - dt);
    const kx = (keys.current.has('ArrowRight') ? 1 : 0) - (keys.current.has('ArrowLeft') ? 1 : 0);
    const ky = (keys.current.has('ArrowDown') ? 1 : 0) - (keys.current.has('ArrowUp') ? 1 : 0);
    if (kx || ky) { s.x += kx * 0.6 * dt; s.y += ky * 0.6 * dt; }
    else if (ptr.current.seen) { s.x = approach(s.x, ptr.current.x / w, 6, dt); s.y = approach(s.y, ptr.current.y / h, 6, dt); }
    s.x = clamp(s.x, 0.08, 0.92);
    s.y = clamp(s.y, 0.12, 0.88);

    if (prog < 0.93) {
      s.nextOrb -= dt;
      if (s.nextOrb <= 0) {
        s.nextOrb = byTier(tier, 0.75, 0.7, 0.65);
        s.made++;
        const pathX = 0.5 + 0.3 * Math.sin(s.t * 0.55) + 0.08 * Math.sin(s.t * 1.7);
        s.things.push({ id: ++s.id, kind: 'orb', x: pathX, y: 1.08, r: 0.045, hue: rand(160, 320) });
      }
      s.nextIce -= dt;
      if (s.nextIce <= 0) {
        s.nextIce = byTier(tier, 2.6, 1.9, 1.4) * rand(0.8, 1.2);
        s.things.push({ id: ++s.id, kind: 'ice', x: rand(0.08, 0.92), y: 1.1, r: rand(0.05, 0.07), hue: 0 });
      }
      s.nextJelly -= dt;
      if (s.nextJelly <= 0) {
        s.nextJelly = rand(3, 5);
        s.things.push({ id: ++s.id, kind: 'jelly', x: rand(0.05, 0.95), y: 1.1, r: 0.06, hue: rand(160, 330) });
      }
    }
    for (const t of s.things) {
      t.y -= rise * dt * (t.kind === 'jelly' ? 0.7 : 1);
      if (t.done || t.kind === 'jelly') continue;
      const d = Math.hypot((t.x - s.x) * w, (t.y - s.y) * h);
      if (d > (t.r + 0.06) * u) continue;
      if (t.kind === 'orb') { t.done = true; s.got++; sfx.collect(); add(t.x * w, t.y * h, '+1 ✨'); }
      else if (s.inv <= 0) { t.done = true; s.hits++; s.inv = 1.2; sfx.bump(); add(s.x * w, s.y * h - u * 0.08, 'Bonk!', 'bad'); }
    }
    s.things = s.things.filter((t) => t.y > -0.15 && !(t.done && t.kind === 'orb'));
    if (prog >= 1) {
      const ratio = s.made ? s.got / s.made : 1;
      let stars = 3;
      if (s.hits > byTier(tier, 2, 2, 1)) stars--;
      if (s.hits > byTier(tier, 5, 4, 3)) stars--;
      if (ratio < 0.45) stars--;
      mission.win(Math.max(1, stars) as Stars);
    }
  }, mission.running && w > 0);

  const dive = s.phase === 'dive' ? clamp(s.t / diveTime, 0, 1) : 0;
  const progress = s.phase === 'drill' ? (s.drilled / taps) * DRILL_SHARE : DRILL_SHARE + dive * (1 - DRILL_SHARE);
  const light = byTier(tier, 0.38, 0.33, 0.29) * u;
  const holeY = 0.2 + (s.drilled / taps) * 0.55;
  const shipH = u * 0.2;
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-europa" progress={mission.phase === 'won' ? 1 : progress} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={s.phase === 'drill' ? <span><ObjInline e="🧊" /> {Math.max(0, taps - s.drilled)}</span> : <span><ObjInline e="✨" /> {s.got}</span>}>
      {s.phase !== 'dive' && h > 0 && (
        <div className={`sp-drill-scene ${s.phase === 'splash' ? 'splash' : ''}`}>
          <div className="sp-drill-sky"><span className="sp-drill-jupiter"><Planet id="jupiter" /></span></div>
          <div className="sp-drill-ice" style={{ top: h * 0.2 }}>
            <div className="sp-drill-ocean" />
            <div className="sp-drill-hole" style={{ height: Math.max(0, holeY * h - h * 0.2 + shipH * 0.2), width: shipH * 0.45 }} />
          </div>
          <div className={`sp-ship drilling ${s.drilled ? 'buzz' : ''}`} key={s.drilled % 2}
            style={{ width: shipH * 0.59, height: shipH, transform: `translate(${w / 2 - shipH * 0.295}px, ${holeY * h - shipH * 1.05}px) rotate(180deg)` }}>
            <Rocket flame={0} />
            <span className="sp-drillbit" />
          </div>
          {s.chips.map((c) => <Sprite key={c.id} x={c.x * w} y={c.y * h} size={u * 0.04} className="k-chip"><span /></Sprite>)}
          {s.phase === 'drill' && <div className="sp-tapfast"><ObjInline e="👆" /> Tap tap tap!</div>}
          {s.phase === 'splash' && <div className="sp-splash-text">SPLASH! <ObjInline e="🌊" /></div>}
        </div>
      )}
      {s.phase === 'dive' && (
        <>
          <div className="sp-ocean" />
          {s.things.filter((t) => t.kind === 'ice').map((t) => (
            <Sprite key={t.id} x={t.x * w} y={t.y * h} size={t.r * 2.2 * u} className={`k-iceshard${t.done ? ' bonked' : ''}`}><span /></Sprite>
          ))}
          <div className="sp-dark" style={{ background: `radial-gradient(circle ${light}px at ${s.x * w}px ${s.y * h}px, transparent 30%, #020617f2 100%)` }} />
          {s.things.filter((t) => t.kind !== 'ice').map((t) => (
            <Sprite key={t.id} x={t.x * w} y={t.y * h} size={t.r * 2 * u} className={`k-${t.kind}`} style={{ ['--hue' as string]: t.hue }}>
              {t.kind === 'jelly' ? <span className="sp-jelly"><Bloop kind={t.hue > 260 ? 'purple' : 'gold'} /></span> : <span />}
            </Sprite>
          ))}
          {dive > 0.86 && <div className="sp-city-glow" style={{ opacity: (dive - 0.86) / 0.14 }} />}
          {w > 0 && (
            <div className={`sp-sub ${s.inv > 0 ? 'hurt' : ''}`} style={{ width: u * 0.22, height: u * 0.15, transform: `translate(${s.x * w - u * 0.11}px, ${s.y * h - u * 0.075}px)` }}>
              <Sub look={captain.look} />
            </div>
          )}
          {s.t < 5 && mission.phase === 'play' && <div className="sp-hint"><ObjInline e="👆" /> Drag to steer. Follow the lights!</div>}
        </>
      )}
    </GameFrame>
  );
}
