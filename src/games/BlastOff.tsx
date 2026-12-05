// Earth: fly up through the layers of the sky into space. The sky darkens as the rocket climbs.
import { useRef } from 'react';
import { sfx } from '../audio/sfx';
import { Rocket } from '../art/Characters';
import { Planet } from '../art/Planet';
import { StarCanvas } from '../ui/Backdrop';
import { GameFrame } from '../engine/GameFrame';
import { approach, byTier, clamp, rand, useFacts, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { Sprite } from '../engine/Sprite';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps, Stars } from '../content/types';
import { ObjInline } from '../ui/Obj';

type Kind = 'star' | 'bird' | 'plane' | 'balloon' | 'meteor' | 'sat' | 'junk' | 'cloud' | 'iss';
interface Obj { id: number; kind: Kind; x: number; y: number; vx: number; vy: number; r: number; spin: number; gone?: boolean }
const EMOJI: Record<Kind, string> = { star: '⭐', bird: '🐦', plane: '✈️', balloon: '🎈', meteor: '☄️', sat: '🛰️', junk: '🔩', cloud: '☁️', iss: '🛰️' };
const HAZARD: Record<Kind, boolean> = { star: false, cloud: false, iss: false, bird: true, plane: true, balloon: true, meteor: true, sat: true, junk: true };

/** Miles above the ground for mission progress p. */
export function altitudeMiles(p: number) {
  const seg: [number, number][] = [[0, 0], [0.25, 7], [0.45, 31], [0.65, 62], [1, 250]];
  for (let i = 1; i < seg.length; i++) {
    if (p <= seg[i][0]) return seg[i - 1][1] + ((p - seg[i - 1][0]) / (seg[i][0] - seg[i - 1][0])) * (seg[i][1] - seg[i - 1][1]);
  }
  return 250;
}


export function BlastOff({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.earth;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const ptr = usePointer(stageRef);
  const keys = useKeys();
  const facts = useFacts(level.facts, [0.05, 0.17, 0.33, 0.5, 0.66, 0.86]);
  const { pops, add } = usePops();
  const duration = byTier(tier, 52, 50, 50);
  const speed = byTier(tier, 0.3, 0.38, 0.48);
  const hazardEvery = byTier(tier, 1.7, 1.2, 0.85);
  const W = useRef({ t: 0, x: 0.5, objs: [] as Obj[], nextHaz: 1.5, nextStar: 0.6, nextCloud: 0, hits: 0, got: 0, made: 0, inv: 0, id: 0, iss: false });
  const s = W.current;
  const p = clamp(s.t / duration, 0, 1);
  const u = Math.min(w, h);

  useLoop((dt) => {
    s.t += dt;
    const prog = clamp(s.t / duration, 0, 1);
    facts.check(prog);
    // Steering: follow the finger, or arrow keys.
    const kx = (keys.current.has('ArrowRight') ? 1 : 0) - (keys.current.has('ArrowLeft') ? 1 : 0);
    if (kx) s.x += kx * 0.9 * dt;
    else if (ptr.current.seen) s.x = approach(s.x, ptr.current.x / w, 9, dt);
    s.x = clamp(s.x, 0.06, 0.94);
    s.inv = Math.max(0, s.inv - dt);

    const spawn = (o: Omit<Obj, 'id' | 'spin'>) => s.objs.push({ ...o, id: ++s.id, spin: rand(-40, 40) });
    if (prog < 0.97) {
      s.nextStar -= dt;
      if (s.nextStar <= 0) {
        s.nextStar = rand(0.55, 0.9);
        s.made++;
        // Stars appear within reach of the rocket and fall a bit slower than everything else.
        spawn({ kind: 'star', x: clamp(s.x + rand(-0.32, 0.32), 0.1, 0.9), y: -0.08, vx: 0, vy: -speed * 0.3, r: 0.06 });
      }
      s.nextHaz -= dt;
      if (s.nextHaz <= 0) {
        s.nextHaz = hazardEvery * rand(0.75, 1.25);
        const dir = Math.random() < 0.5 ? -1 : 1;
        const side = dir > 0 ? -0.08 : 1.08;
        if (prog < 0.25) {
          if (Math.random() < 0.6) spawn({ kind: 'bird', x: rand(0.1, 0.9), y: -0.08, vx: dir * rand(0.05, 0.12), vy: 0, r: 0.055 });
          else spawn({ kind: 'plane', x: side, y: rand(0.05, 0.35), vx: dir * rand(0.18, 0.26), vy: 0, r: 0.07 });
        } else if (prog < 0.45) {
          if (Math.random() < 0.6) spawn({ kind: 'balloon', x: rand(0.1, 0.9), y: -0.08, vx: rand(-0.03, 0.03), vy: -0.08, r: 0.06 });
          else spawn({ kind: 'plane', x: side, y: rand(0.05, 0.3), vx: dir * rand(0.22, 0.3), vy: 0, r: 0.065 });
        } else if (prog < 0.65) {
          spawn({ kind: 'meteor', x: dir > 0 ? rand(0, 0.5) : rand(0.5, 1), y: -0.08, vx: dir * rand(0.08, 0.16), vy: 0.25, r: 0.06 });
        } else if (Math.random() < 0.55) {
          spawn({ kind: 'sat', x: rand(0.1, 0.9), y: -0.08, vx: rand(-0.05, 0.05), vy: 0, r: 0.065 });
        } else {
          spawn({ kind: 'junk', x: rand(0.1, 0.9), y: -0.08, vx: rand(-0.08, 0.08), vy: 0.05, r: 0.04 });
        }
      }
      if (prog < 0.4) {
        s.nextCloud -= dt;
        if (s.nextCloud <= 0) { s.nextCloud = rand(0.8, 1.6); spawn({ kind: 'cloud', x: rand(0, 1), y: -0.15, vx: 0, vy: -0.05, r: rand(0.09, 0.14) }); }
      }
      if (prog > 0.84 && !s.iss) { s.iss = true; spawn({ kind: 'iss', x: -0.15, y: 0.18, vx: 0.12, vy: -speed + 0.02, r: 0.1 }); }
    }

    const shipX = s.x * w;
    const shipY = 0.76 * h;
    for (const o of s.objs) {
      o.x += o.vx * dt;
      o.y += (speed + o.vy) * dt;
      if (o.gone || o.kind === 'cloud' || o.kind === 'iss') continue;
      let dx = o.x * w - shipX;
      let dy = o.y * h - shipY;
      // A gentle pull draws nearby stars into the rocket.
      if (o.kind === 'star' && !o.gone && dx * dx + dy * dy < (0.3 * u) ** 2) {
        o.x = approach(o.x, shipX / w, 3.5, dt);
        o.y = approach(o.y, shipY / h, 3.5, dt);
        dx = o.x * w - shipX;
        dy = o.y * h - shipY;
      }
      const reach = (o.r + 0.06) * u;
      if (dx * dx + dy * dy > reach * reach) continue;
      if (o.kind === 'star') {
        o.gone = true; s.got++; sfx.collect(); add(o.x * w, o.y * h, '+1 ⭐');
      } else if (HAZARD[o.kind] && s.inv <= 0) {
        s.hits++; s.inv = 1.3; sfx.bump(); add(shipX, shipY - u * 0.12, 'Bonk!', 'bad');
        o.vx = dx > 0 ? 1.2 : -1.2; o.gone = true;
      }
    }
    s.objs = s.objs.filter((o) => (!o.gone || o.kind !== 'star') && o.y < 1.25 && o.y > -0.4 && o.x > -0.3 && o.x < 1.3);

    if (prog >= 1 && mission.phase === 'play') {
      const ratio = s.made ? s.got / s.made : 1;
      let stars = 3;
      if (s.hits > byTier(tier, 3, 2, 1)) stars--;
      if (s.hits > byTier(tier, 7, 5, 4)) stars--;
      if (ratio < 0.4) stars--;
      mission.win(Math.max(1, stars) as Stars);
    }
  }, mission.running && w > 0);

  const starsOpacity = clamp((p - 0.38) / 0.25, 0, 1);
  const groundY = 0.86 + s.t * speed;
  const shipH = u * 0.24;
  const tilt = ptr.current.seen ? clamp((ptr.current.x / w - s.x) * 40, -14, 14) : 0;
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-earth" progress={p} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<><span><ObjInline e="⭐" /> {s.got}</span><span className="sp-alt"><ObjInline e="⬆️" /> {Math.round(altitudeMiles(p))} mi</span></>}>
      <div className="sp-sky" style={{ backgroundPositionY: `${100 - p * 100}%` }} />
      <div className="sp-fill" style={{ opacity: starsOpacity }}><StarCanvas className="star-canvas" count={130} drift={70} angle={90} /></div>
      {p > 0.6 && (
        <div className="sp-earth-curve" style={{ bottom: `${-130 + (p - 0.6) * 60}%` }}><Planet id="earth" /></div>
      )}
      {groundY < 1.3 && h > 0 && (
        <div className="sp-ground" style={{ top: groundY * h }}>
          <div className="sp-ground-hill" /><div className="sp-pad" /><div className="sp-tower" />
        </div>
      )}
      {s.objs.map((o) => (
        <Sprite key={o.id} x={o.x * w} y={o.y * h} size={o.r * 2 * u} flip={(o.kind === 'bird' || o.kind === 'plane') && o.vx < 0}
          rot={o.kind === 'junk' ? s.t * o.spin * 4 : o.kind === 'meteor' ? (o.vx > 0 ? 0 : 90) : 0}
          className={`k-${o.kind}${o.gone ? ' bonked' : ''}`}>
          {EMOJI[o.kind]}
          {o.kind === 'iss' && <span className="sp-tag">Space Station</span>}
        </Sprite>
      ))}
      {w > 0 && (
        <div className={`sp-ship ${s.inv > 0 ? 'hurt' : ''} ${mission.phase === 'won' ? 'fly-out' : ''}`} style={{
          width: shipH * 0.59, height: shipH,
          transform: `translate(${s.x * w - shipH * 0.295}px, ${0.76 * h - shipH * 0.45}px) rotate(${tilt}deg)`,
        }}>
          <Rocket look={captain.look} flame={1} />
        </div>
      )}
    </GameFrame>
  );
}
