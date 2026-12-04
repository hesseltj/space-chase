import { useEffect, useState, type ReactNode, type RefObject } from 'react';
import { sfx } from '../audio/sfx';
import { say, stopVoice } from '../audio/voice';
import { Cosmo, Rocket } from '../art/Characters';
import { Planet } from '../art/Planet';
import type { LevelInfo } from '../content/levels';
import { LINES } from '../content/lines';
import type { Captain } from '../save';
import { Confetti } from '../ui/Confetti';
import { emo } from '../ui/Emo';
import { Icon } from '../ui/Icon';
import { StarShape } from '../ui/Stars';
import type { FactBanner, Mission, Pop } from './hooks';

/** The screen around every planet game: HUD, stage, how-to card + countdown, facts, pause and win. */
export function GameFrame({ mission, level, skin, progress, counter, fact, stageRef, children, controls, pops, captain }: {
  mission: Mission;
  level: LevelInfo;
  skin: string;
  progress: number;
  counter?: ReactNode;
  fact?: FactBanner | null;
  stageRef: RefObject<HTMLDivElement | null>;
  children: ReactNode;
  controls?: ReactNode;
  pops?: Pop[];
  captain: Captain;
}) {
  useEffect(() => () => stopVoice(), []);
  const pct = Math.max(0, Math.min(1, progress)) * 100;
  return (
    <div className={`sp-game ${skin}`}>
      <div className="sp-hud">
        <button className="icon-btn" onClick={() => { sfx.tap(); mission.pause(true); }} aria-label="Pause"><Icon name="pause" size={28} /></button>
        <div className="sp-progress" aria-label={`${Math.round(pct)}% of the mission`}>
          <span className="sp-progress-fill" style={{ width: `${pct}%` }} />
          <span className="sp-progress-ship" style={{ left: `${pct}%` }}><Rocket look={captain.look} flame={mission.running ? 0.7 : 0} /></span>
          <span className="sp-progress-goal"><Planet id={level.id} /></span>
        </div>
        <div className="sp-counter">{counter}</div>
      </div>
      <div className={`sp-stage ${mission.running ? 'live' : 'still'}`} ref={stageRef}>
        {children}
        {pops?.map((p) => <span key={p.id} className={`sp-pop ${p.kind}`} style={{ left: p.x, top: p.y }}>{emo(p.text)}</span>)}
        {fact && mission.phase === 'play' && <div key={fact.id} className="sp-fact"><span className="sp-fact-icon"><Icon name="bulb" size={26} /></span>{fact.text}</div>}
        {mission.phase === 'count' && <Countdown level={level} onGo={mission.start} />}
        {mission.phase === 'won' && <WinBanner stars={mission.stars} />}
      </div>
      {controls && <div className="sp-controls">{controls}</div>}
      {mission.paused && (
        <div className="sheet-backdrop">
          <div className="sheet panel sp-pause">
            <div className="sp-pause-cosmo"><Cosmo mood="worried" /></div>
            <h2>Mission paused</h2>
            <button className="btn go" onClick={() => { sfx.tap(); mission.pause(false); }}><Icon name="play" size={26} />Keep flying</button>
            <button className="btn ghost" onClick={() => { sfx.back(); mission.onQuit(); }}><Icon name="map" size={26} />Back to the map</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Countdown({ level, onGo }: { level: LevelInfo; onGo: () => void }) {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const count = () => {
      if (!alive) return;
      [3, 2, 1, 0].forEach((k, i) => timers.push(setTimeout(() => {
        setN(k);
        if (k) sfx.beep(); else { sfx.go(); void say(LINES.go, 'cosmo'); }
      }, i * 750)));
      timers.push(setTimeout(onGo, 3 * 750 + 500));
    };
    // Hear how to play, then 3, 2, 1, GO.
    const t0 = setTimeout(() => void say(level.how).then(() => { if (alive) timers.push(setTimeout(count, 350)); }), 300);
    return () => { alive = false; clearTimeout(t0); timers.forEach(clearTimeout); };
  }, [level, onGo]);
  return (
    <button className="sp-count" onClick={() => { sfx.go(); stopVoice(); onGo(); }} aria-label="Start now">
      <span className="sp-how panel">
        <span className="sp-how-cosmo"><Cosmo /></span>
        <span className="sp-how-text">
          <span className="sp-how-title"><span className="sp-how-icon"><Icon name={level.howIcon} size={30} /></span>{level.game}</span>
          {level.how}
        </span>
      </span>
      {n !== null && <span key={n} className={`sp-count-n ${n === 0 ? 'go' : ''}`}>{n === 0 ? 'GO!' : n}</span>}
      {n === null && <span className="sp-count-skip">Tap to start!</span>}
    </button>
  );
}

function WinBanner({ stars }: { stars: number }) {
  useEffect(() => {
    void say(stars === 3 ? LINES.win3 : stars === 2 ? LINES.win2 : LINES.win1, 'cosmo');
    const t = [0, 1, 2].filter((i) => i < stars).map((i) => setTimeout(() => sfx.star(i), 550 + i * 330));
    return () => t.forEach(clearTimeout);
  }, [stars]);
  return (
    <div className="sp-win">
      <Confetti count={80} />
      <div className="sp-win-card panel">
        <div className="sp-win-cosmo"><Cosmo mood="cheer" /></div>
        <h2>Mission complete!</h2>
        <div className="sp-win-stars">
          {[0, 1, 2].map((i) => <span key={i} className={i < stars ? 'on' : ''} style={{ animationDelay: `${0.5 + i * 0.33}s` }}><StarShape on={i < stars} size="100%" /></span>)}
        </div>
      </div>
    </div>
  );
}
