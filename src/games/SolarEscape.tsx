// The Sun: hold to fire the boosters against the Sun's gravity. Dodge flares, grab ice to cool off.
import { Backdrop } from '../ui/Backdrop';
import { useRef } from 'react';
import { sfx } from '../audio/sfx';
import { Rocket } from '../art/Characters';
import { GameFrame } from '../engine/GameFrame';
import { approach, byTier, clamp, lerp, rand, useFacts, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { Sprite } from '../engine/Sprite';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps, Stars } from '../content/types';
import { Obj, ObjInline } from '../ui/Obj';

interface Flare { id: number; x: number; age: number; height: number; width: number }
interface Ice { id: number; x: number; y: number; got?: boolean }

const WARN = 1.1, RISE = 0.45, HOLD = 1.3, FALL = 0.5;
/** How tall a flare is (0–1 of its full height) at a given age. */
export function flareHeight(age: number) {
  if (age < WARN) return 0;
  if (age < WARN + RISE) return (age - WARN) / RISE;
  if (age < WARN + RISE + HOLD) return 1;
  return Math.max(0, 1 - (age - WARN - RISE - HOLD) / FALL);
}

export function SolarEscape({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.sun;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const ptr = usePointer(stageRef, () => { if (mission.running) sfx.boost(); });
  const keys = useKeys((k) => { if ((k === ' ' || k === 'ArrowUp') && mission.running) sfx.boost(); });
  const facts = useFacts(level.facts, [0.06, 0.32, 0.58, 0.84]);
  const { pops, add } = usePops();
  const duration = byTier(tier, 40, 44, 48);
  const gravity = byTier(tier, 0.8, 1.0, 1.2);
  const flareEvery = byTier(tier, 2.8, 2.1, 1.6);
  const scroll = byTier(tier, 0.2, 0.24, 0.28);
  const S = useRef({ t: 0, y: 0.35, vy: 0, flares: [] as Flare[], ice: [] as Ice[], nextFlare: 2.5, nextIce: 1, id: 0, hits: 0, got: 0, made: 0, inv: 0, thrust: false });
  const s = S.current;
  const p = clamp(s.t / duration, 0, 1);
  const u = Math.min(w, h);
  const surface = 1 - lerp(0.34, 0.12, p);
  const shipX = 0.26;

  useLoop((dt) => {
    s.t += dt;
    const prog = clamp(s.t / duration, 0, 1);
    facts.check(prog);
    const surf = 1 - lerp(0.34, 0.12, prog);
    s.thrust = ptr.current.down || keys.current.has(' ') || keys.current.has('ArrowUp');
    const g = gravity * (1 - 0.45 * prog);
    s.vy += (s.thrust ? -g * 2.2 : g) * dt;
    s.vy *= Math.exp(-1.4 * dt);
    s.vy = clamp(s.vy, -0.85, 0.85);
    s.y += s.vy * dt;
    s.inv = Math.max(0, s.inv - dt);
    const rr = 0.05 * u / h;
    if (s.y < 0.1) { s.y = 0.1; s.vy = Math.max(0, s.vy); }

    const hit = (text: string) => {
      if (s.inv > 0) return;
      s.hits++; s.inv = 1.3; sfx.bump(); add(shipX * w, s.y * h - u * 0.1, text, 'bad');
    };
    if (s.y + rr > surf) { s.y = surf - rr; s.vy = -0.75; hit('Too hot!'); }

    if (prog < 0.95) {
      s.nextFlare -= dt;
      if (s.nextFlare <= 0) {
        s.nextFlare = flareEvery * rand(0.8, 1.2);
        s.flares.push({ id: ++s.id, x: 1.1, age: 0, height: rand(0.28, 0.5), width: rand(0.07, 0.11) });
      }
      s.nextIce -= dt;
      if (s.nextIce <= 0) {
        s.nextIce = rand(1.0, 1.6);
        s.made++;
        // Ice turns up near the rocket's height, so it can be reached.
        s.ice.push({ id: ++s.id, x: 1.08, y: clamp(s.y + rand(-0.22, 0.22), 0.16, surf - 0.16) });
      }
    }
    for (const f of s.flares) {
      f.x -= scroll * dt;
      f.age += dt;
      const top = surf - f.height * flareHeight(f.age);
      const halfW = (f.width * w) / 2 + 0.04 * u;
      if (Math.abs((f.x - shipX) * w) < halfW && s.y * h > top * h - 0.03 * u && flareHeight(f.age) > 0.3) hit('Ouch, a flare!');
    }
    for (const c of s.ice) {
      // Ice drifts slower than the flares, and a gentle pull draws it in when the rocket is close.
      c.x -= scroll * 0.7 * dt;
      if (Math.hypot((c.x - shipX) * w, (c.y - s.y) * h) < 0.28 * u) {
        c.x = approach(c.x, shipX, 3, dt);
        c.y = approach(c.y, s.y, 3, dt);
      }
      if (!c.got && Math.hypot((c.x - shipX) * w, (c.y - s.y) * h) < 0.12 * u) {
        c.got = true; s.got++; sfx.collect(); add(c.x * w, c.y * h, 'Cool! ❄️');
      }
    }
    s.flares = s.flares.filter((f) => f.x > -0.2 && f.age < WARN + RISE + HOLD + FALL + 0.2);
    s.ice = s.ice.filter((c) => c.x > -0.1 && !c.got);

    if (prog >= 1) {
      const ratio = s.made ? s.got / s.made : 1;
      let stars = 3;
      if (s.hits > byTier(tier, 3, 2, 1)) stars--;
      if (s.hits > byTier(tier, 7, 5, 4)) stars--;
      if (ratio < 0.35) stars--;
      mission.win(Math.max(1, stars) as Stars);
    }
  }, mission.running && w > 0);

  const shipH = u * 0.2;
  const heat = clamp((s.y - 0.35) / (surface - 0.35), 0, 1);
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-sun" progress={p} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<span><ObjInline e="❄️" /> {s.got}</span>}>
      <Backdrop bg="space-warm" stars={90} drift={140} angle={180} />
      <div className="sp-heat" style={{ opacity: 0.15 + heat * 0.7 }} />
      {h > 0 && <div className="sp-sun-surface" style={{ top: surface * h, width: w * 3, height: w * 3, left: -w }} />}
      {s.flares.map((f) => {
        const fh = flareHeight(f.age) * f.height * h;
        return (
          <div key={f.id} className={`sp-flare ${f.age < WARN ? 'warn' : ''}`}
            style={{ left: f.x * w - (f.width * w) / 2, top: surface * h - fh, width: f.width * w, height: Math.max(fh, 1) }}>
            {f.age < WARN && <span className="sp-flare-warn" style={{ top: -u * 0.06 }}><ObjInline e="⚠️" /></span>}
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">
              <path d="M8 100 Q-4 40 50 0 Q104 40 92 100 Z" fill="#ff8a1c" />
              <path d="M26 100 Q18 52 50 18 Q82 52 74 100 Z" fill="#ffe14d" />
            </svg>
          </div>
        );
      })}
      {s.ice.map((c) => <Sprite key={c.id} x={c.x * w} y={c.y * h} size={u * 0.1} className="k-ice"><Obj e="❄️" /></Sprite>)}
      {w > 0 && (
        <div className={`sp-ship ${s.inv > 0 ? 'hurt' : ''} ${heat > 0.6 ? 'hot' : ''} ${mission.phase === 'won' ? 'fly-out-right' : ''}`} style={{
          width: shipH * 0.59, height: shipH,
          transform: `translate(${shipX * w - shipH * 0.295}px, ${s.y * h - shipH * 0.5}px) rotate(${90 + clamp(s.vy * 40, -25, 25)}deg)`,
        }}>
          <Rocket look={captain.look} flame={s.thrust ? 1 : 0.15} />
        </div>
      )}
      {mission.phase === 'play' && s.t < 6 && <div className="sp-hint"><ObjInline e="✋" /> Hold to fly up!</div>}
    </GameFrame>
  );
}
