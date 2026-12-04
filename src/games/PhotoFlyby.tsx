// Pluto: like New Horizons in 2015, fly past and snap photos. Tap SNAP when each thing is in the middle!
import { StarShape } from '../ui/Stars';
import { Backdrop } from '../ui/Backdrop';
import { Icon } from '../ui/Icon';
import { useCallback, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { GAME_LINES, PLUTO_SIGHTS } from '../content/lines';
import { Planet } from '../art/Planet';
import { GameFrame } from '../engine/GameFrame';
import { byTier, starsFor, useKeys, useLoop, useMission, usePointer, usePops, useStageSize } from '../engine/hooks';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps } from '../content/types';
import { ObjInline } from '../ui/Obj';

type Kind = 'heart' | 'charon' | 'mountains' | 'haze' | 'moons' | 'arrokoth';
interface Target { kind: Kind; wx: number; y: number; photo?: number }
const INFO: Record<Kind, { name: string; fact: string }> = PLUTO_SIGHTS;
const ORDER: Kind[] = ['heart', 'charon', 'mountains', 'haze', 'moons', 'arrokoth'];
const Y: Record<Kind, number> = { heart: 0.74, charon: 0.3, mountains: 0.62, haze: 0.42, moons: 0.28, arrokoth: 0.32 };
const GAP = 0.8;

function TargetArt({ kind }: { kind: Kind }): ReactNode {
  switch (kind) {
    case 'heart':
      return <svg viewBox="0 0 100 60" width="100%" height="100%"><path d="M50 58 C14 38 10 10 32 8 C42 7 50 16 50 22 C50 16 58 7 68 8 C90 10 86 38 50 58 Z" fill="#fff6e6" stroke="#e8d3b4" strokeWidth="3" /></svg>;
    case 'charon':
      return <Planet id="charon" />;
    case 'mountains':
      return (
        <svg viewBox="0 0 120 70" width="100%" height="100%">
          <path d="M0 70 L28 14 L46 44 L66 4 L92 46 L104 28 L120 70 Z" fill="#d8e2ef" stroke="#8b9bb4" strokeWidth="3" strokeLinejoin="round" />
          <path d="M22 26 L28 14 L34 26 Z M60 16 L66 4 L72 16 Z" fill="#fff" />
        </svg>
      );
    case 'haze':
      return <svg viewBox="0 0 160 60" width="100%" height="100%"><g fill="none" strokeLinecap="round"><path d="M6 54 Q80 2 154 54" stroke="#7cc7ff" strokeWidth="9" opacity="0.7" /><path d="M20 56 Q80 16 140 56" stroke="#a9dcff" strokeWidth="5" opacity="0.6" /></g></svg>;
    case 'moons':
      return <svg viewBox="0 0 100 60" width="100%" height="100%"><ellipse cx="28" cy="34" rx="18" ry="11" fill="#cfcfcf" stroke="#6b6b6b" strokeWidth="3" transform="rotate(-20 28 34)" /><ellipse cx="74" cy="24" rx="14" ry="9" fill="#e7e7e7" stroke="#6b6b6b" strokeWidth="3" transform="rotate(25 74 24)" /></svg>;
    case 'arrokoth':
      return <svg viewBox="0 0 100 70" width="100%" height="100%"><ellipse cx="34" cy="36" rx="26" ry="22" fill="#c9774e" stroke="#7a3f22" strokeWidth="3" /><ellipse cx="72" cy="38" rx="18" ry="15" fill="#d98a60" stroke="#7a3f22" strokeWidth="3" /></svg>;
  }
}

const SIZE: Record<Kind, [number, number]> = {
  heart: [0.42, 0.25], charon: [0.2, 0.2], mountains: [0.34, 0.2], haze: [0.4, 0.15], moons: [0.18, 0.11], arrokoth: [0.2, 0.14],
};

export function PhotoFlyby({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.pluto;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const { pops, add } = usePops();
  const count = byTier(tier, 4, 5, 6);
  const speed = byTier(tier, 0.12, 0.15, 0.19);
  const frame = byTier(tier, 0.34, 0.28, 0.24);
  const [targets] = useState<Target[]>(() => ORDER.slice(0, count).map((kind, i) => ({ kind, wx: 0.95 + i * GAP, y: Y[kind] })));
  const S = useRef({ off: 0, photos: [] as { kind: Kind; score: number }[], flash: 0, misses: 0, done: false, lastFact: '' });
  const s = S.current;
  const u = Math.min(w, h);

  const snap = useCallback(() => {
    if (!mission.running) return;
    sfx.shutter();
    s.flash = 0.25;
    let best: Target | null = null;
    let bd = Infinity;
    for (const t of targets) {
      if (t.photo) continue;
      const d = Math.abs(t.wx - s.off - 0.5);
      if (d < bd) { bd = d; best = t; }
    }
    if (!best || bd > frame / 2 + 0.03) {
      s.misses++;
      add(w / 2, h * 0.5, 'Wait for it…', 'bad');
      return;
    }
    const q = bd / (frame / 2);
    const score = q < 0.3 ? 3 : q < 0.65 ? 2 : 1;
    best.photo = score;
    s.photos.push({ kind: best.kind, score });
    add(w / 2, h * 0.2, score === 3 ? 'Perfect shot! 📸' : score === 2 ? 'Great shot! 📸' : 'Got it! 📸');
    setTimeout(() => { sfx.collect(); say(INFO[best!.kind].fact); }, 250);
    s.lastFact = INFO[best.kind].fact;
    if (s.photos.length >= targets.length && !s.done) {
      s.done = true;
      const avg = s.photos.reduce((a, p) => a + p.score, 0) / s.photos.length;
      setTimeout(() => mission.win(starsFor(avg, 1.7, 2.5)), 2600);
    }
  }, [mission, targets, frame, add, w, h, s]);

  usePointer(stageRef, snap);
  useKeys((k) => { if (k === ' ' || k === 'Enter') snap(); });

  useLoop((dt) => {
    s.flash = Math.max(0, s.flash - dt);
    if (s.done) return;
    s.off += speed * dt;
    const maxWx = Math.max(...targets.map((t) => t.wx));
    for (const t of targets) {
      if (!t.photo && t.wx - s.off < 0.5 - frame / 2 - 0.12) {
        t.wx = maxWx + GAP;
        add(w * 0.25, h * 0.5, 'Missed it! It will come around again.', 'bad');
        say(GAME_LINES.plutoMiss, 'cosmo');
      }
    }
  }, mission.running && w > 0);

  const inFrame = targets.some((t) => !t.photo && Math.abs(t.wx - s.off - 0.5) < frame / 2);
  const centered = targets.some((t) => !t.photo && Math.abs(t.wx - s.off - 0.5) < frame * 0.15);
  const fw = frame * w;
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-pluto" progress={s.photos.length / targets.length} stageRef={stageRef} pops={pops}
      counter={<span><ObjInline e="📸" /> {s.photos.length}/{targets.length}</span>}
      controls={<button className="sp-ctl snap" onClick={snap} aria-label="Snap a photo"><Icon name="camera" size={34} /> SNAP!</button>}>
      <Backdrop stars={140} />
      <div className="sp-sundot" />
      {h > 0 && <div className="sp-pluto-ground" style={{ backgroundPosition: `${-s.off * w * 1}px 0, ${-s.off * w * 0.6}px 0` }} />}
      {targets.map((t) => {
        const sx = (t.wx - s.off) * w;
        const [tw, th] = SIZE[t.kind];
        if (sx < -tw * w || sx > w * 1.3) return null;
        return (
          <div key={t.kind} className={`sp-target ${t.photo ? 'snapped' : ''}`} style={{ left: sx - (tw * u * 1.4) / 2, top: t.y * h - (th * u * 1.4) / 2, width: tw * u * 1.4, height: th * u * 1.4 }}>
            <TargetArt kind={t.kind} />
            {!t.photo && <span className="sp-target-name">{INFO[t.kind].name}</span>}
          </div>
        );
      })}
      {w > 0 && (
        <div className={`sp-viewfinder ${centered ? 'now' : inFrame ? 'near' : ''}`} style={{ left: w / 2 - fw / 2, width: fw }}>
          <i className="c1" /><i className="c2" /><i className="c3" /><i className="c4" /><span className="sp-cross" />
          {centered && <b>NOW!</b>}
        </div>
      )}
      <div className="sp-album">
        {s.photos.map((p) => (
          <div key={p.kind} className="sp-polaroid"><div className="sp-polaroid-pic"><TargetArt kind={p.kind} /></div><span className="sp-polaroid-stars">{Array.from({ length: p.score }, (_, k) => <StarShape key={k} size={12} />)}</span></div>
        ))}
      </div>
      {s.flash > 0 && <div className="sp-flash" style={{ opacity: s.flash * 4 }} />}
    </GameFrame>
  );
}
