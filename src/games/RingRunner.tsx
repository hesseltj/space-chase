// Saturn: zoom along the rings (seen in perspective). Switch lanes to grab ice and dodge rocks.
import { Backdrop } from '../ui/Backdrop';
import { Icon } from '../ui/Icon';
import { useCallback, useRef } from 'react';
import { sfx } from '../audio/sfx';
import { Rocket } from '../art/Characters';
import { GameFrame } from '../engine/GameFrame';
import { approach, byTier, clamp, rand, useFacts, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { Sprite } from '../engine/Sprite';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps, Stars } from '../content/types';
import { ObjInline } from '../ui/Obj';

interface Thing { id: number; lane: number; z: number; kind: 'ice' | 'rock'; done?: boolean }
const K = 7;
const PLAYER_Z = 0.06;
/** Perspective scale for depth z (0 = at the ship's tail, 1 = at the horizon). */
export const depthScale = (z: number) => 1 / (1 + K * z);
const BANDS = ['#e9d8a6', '#c9a96e', '#f3e5bf', '#b89660'];

export function RingRunner({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.saturn;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const facts = useFacts(level.facts, [0.05, 0.27, 0.5, 0.7, 0.88]);
  const { pops, add } = usePops();
  const duration = byTier(tier, 40, 44, 48);
  const travel = byTier(tier, 2.7, 2.25, 1.9);
  const every = byTier(tier, 1.0, 0.8, 0.62);
  const S = useRef({ t: 0, lane: 0, lx: 0, things: [] as Thing[], next: 1, id: 0, phase: 0, got: 0, made: 0, hits: 0, inv: 0 });
  const s = S.current;
  const p = clamp(s.t / duration, 0, 1);

  const move = useCallback((d: number) => {
    if (!mission.running) return;
    const next = clamp(s.lane + d, -1, 1);
    if (next !== s.lane) { s.lane = next; sfx.whoosh(); }
  }, [mission.running, s]);
  useKeys((k) => { if (k === 'ArrowLeft') move(-1); if (k === 'ArrowRight') move(1); });
  usePointer(stageRef, (x) => move(x < w / 2 ? -1 : 1));

  useLoop((dt) => {
    s.t += dt;
    const prog = clamp(s.t / duration, 0, 1);
    facts.check(prog);
    const speed = (1 / travel) * (1 + prog * 0.35);
    s.phase = (s.phase + speed * dt * 3) % 1;
    s.lx = approach(s.lx, s.lane, 14, dt);
    s.inv = Math.max(0, s.inv - dt);
    s.next -= dt;
    if (s.next <= 0 && prog < 0.94) {
      s.next = every * rand(0.85, 1.2);
      const lanes = [-1, 0, 1].sort(() => Math.random() - 0.5);
      const rocks = Math.random() < byTier(tier, 0.25, 0.4, 0.55) ? 2 : 1;
      lanes.slice(0, rocks).forEach((lane) => s.things.push({ id: ++s.id, lane, z: 1, kind: 'rock' }));
      if (Math.random() < 0.75) { s.made++; s.things.push({ id: ++s.id, lane: lanes[2], z: 1.08, kind: 'ice' }); }
    }
    for (const t of s.things) {
      const before = t.z;
      t.z -= speed * dt;
      if (t.done || before < PLAYER_Z - 0.01 || t.z > PLAYER_Z + 0.015) continue;
      if (Math.abs(t.lane - s.lx) > 0.45) continue;
      t.done = true;
      const sc = depthScale(PLAYER_Z);
      const x = w / 2 + t.lane * w * 0.3 * sc;
      if (t.kind === 'ice') { s.got++; sfx.collect(); add(x, h * 0.7, '+1 🧊'); }
      else if (s.inv <= 0) { s.hits++; s.inv = 1.2; sfx.bump(); add(x, h * 0.66, 'Bonk!', 'bad'); }
    }
    s.things = s.things.filter((t) => t.z > -0.06 && !(t.done && t.kind === 'ice'));
    if (prog >= 1) {
      const ratio = s.made ? s.got / s.made : 1;
      let stars = 3;
      if (s.hits > byTier(tier, 3, 2, 1)) stars--;
      if (s.hits > byTier(tier, 7, 5, 4)) stars--;
      if (ratio < 0.4) stars--;
      mission.win(Math.max(1, stars) as Stars);
    }
  }, mission.running && w > 0);

  const hy = h * 0.36;
  const yAt = (z: number) => hy + (h * 1.02 - hy) * depthScale(z);
  const xAt = (z: number, lane: number) => w / 2 + lane * w * 0.3 * depthScale(z);
  const u = Math.min(w, h);
  const bands: string[] = [];
  const N = 16;
  for (let k = 0; k < N; k++) {
    const z0 = Math.max(0, ((k + s.phase) / N) * 1.2 - 0.12);
    const z1 = Math.max(0, ((k + 1 + s.phase) / N) * 1.2 - 0.12);
    if (z1 <= 0) continue;
    const pts = [[z0, -1.7], [z0, 1.7], [z1, 1.7], [z1, -1.7]].map(([z, l]) => `${xAt(z, l)},${yAt(z)}`).join(' ');
    bands.push(pts);
  }
  const sorted = [...s.things].sort((a, b) => b.z - a.z);
  const shipH = u * 0.22;
  const shipX = xAt(PLAYER_Z, s.lx);
  const shipY = yAt(PLAYER_Z);
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-saturn" progress={p} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<span><ObjInline e="🧊" /> {s.got}</span>}
      controls={<>
        <button className="sp-ctl" onClick={() => move(-1)} aria-label="Left"><Icon name="left" size={36} /></button>
        <button className="sp-ctl" onClick={() => move(1)} aria-label="Right"><Icon name="right" size={36} /></button>
      </>}>
      <Backdrop bg="space-violet" stars={100} />
      {h > 0 && <div className="sp-saturn-ball" style={{ width: w * 1.1, height: w * 1.1, left: -w * 0.05, top: hy - w * 0.32 }} />}
      {w > 0 && (
        <svg className="sp-fill" width={w} height={h}>
          <polygon points={`${xAt(0, -1.7)},${yAt(-0.02)} ${xAt(1.2, -1.7)},${yAt(1.2)} ${xAt(1.2, 1.7)},${yAt(1.2)} ${xAt(0, 1.7)},${yAt(-0.02)}`} fill="#d9c08a" />
          {bands.map((pts, i) => <polygon key={i} points={pts} fill={BANDS[i % BANDS.length]} opacity="0.9" />)}
          {[-0.5, 0.5].map((l) => <line key={l} x1={xAt(0, l)} y1={yAt(0)} x2={xAt(1.2, l)} y2={yAt(1.2)} stroke="#fff" strokeWidth="2" strokeDasharray="6 10" opacity="0.5" />)}
        </svg>
      )}
      {sorted.map((t) => {
        if (t.z > 1.05 || (t.done && t.kind === 'ice')) return null;
        const sc = depthScale(t.z);
        const size = u * (t.kind === 'rock' ? 0.26 : 0.2) * sc;
        return <Sprite key={t.id} x={xAt(t.z, t.lane)} y={yAt(t.z) - size * 0.4} size={size} className={`k-${t.kind}${t.done ? ' bonked' : ''}`}>{t.kind === 'ice' ? '🧊' : '🪨'}</Sprite>;
      })}
      {w > 0 && (
        <div className={`sp-ship ${s.inv > 0 ? 'hurt' : ''} ${mission.phase === 'won' ? 'fly-out' : ''}`} style={{
          width: shipH * 0.59, height: shipH, transform: `translate(${shipX - shipH * 0.295}px, ${shipY - shipH * 0.95}px) rotate(${(s.lane - s.lx) * -25}deg)`,
        }}>
          <Rocket look={captain.look} flame={1} />
        </div>
      )}
      {mission.phase === 'play' && s.t < 6 && <div className="sp-hint"><ObjInline e="👈" /> Tap a side to switch lanes <ObjInline e="👉" /></div>}
    </GameFrame>
  );
}
