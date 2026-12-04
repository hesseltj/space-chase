// The journey map: eleven worlds along a glowing trail, in story order. Scrolls sideways.
import { useEffect, useRef } from 'react';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { CaptainArt } from '../art/Captain';
import { Rocket } from '../art/Characters';
import { Planet } from '../art/Planet';
import { LEVEL_IDS, type LevelId } from '../content/ids';
import { LEVEL_BY_ID } from '../content/levels';
import { LINES } from '../content/lines';
import { missionsDone, totalStars, type Captain } from '../save';
import { Backdrop } from '../ui/Backdrop';
import { IconButton, useSayOnOpen } from '../ui/common';
import { Icon } from '../ui/Icon';
import { StarRow, StarShape } from '../ui/Stars';

/** Planet size on the map, in px (roughly by real size). */
const SIZE: Record<LevelId, number> = {
  earth: 118, sun: 176, mercury: 76, venus: 108, mars: 92, jupiter: 172, saturn: 150, uranus: 120, neptune: 120, pluto: 68, europa: 88,
};
const GAP = 210;
const Y = [58, 40, 62, 42, 60, 40, 60, 42, 62, 44, 56];

export const isUnlocked = (c: Captain, id: LevelId) => {
  const i = LEVEL_IDS.indexOf(id);
  return i === 0 || !!c.stars[LEVEL_IDS[i - 1]];
};

export function MissionMap({ captain, onPick, onCollection, onSettings, onCaptains, onEnding }: {
  captain: Captain; onPick: (id: LevelId) => void; onCollection: () => void; onSettings: () => void; onCaptains: () => void; onEnding: () => void;
}) {
  const done = missionsDone(captain);
  const allDone = done === LEVEL_IDS.length;
  const nextId = LEVEL_IDS.find((id) => !captain.stars[id]) ?? null;
  const scroller = useRef<HTMLDivElement>(null);
  useSayOnOpen(done === 0 ? LINES.mapFirst : allDone ? LINES.mapAllDone : null);

  // Start with the next mission in view.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const i = nextId ? LEVEL_IDS.indexOf(nextId) : LEVEL_IDS.length - 1;
    el.scrollLeft = Math.max(0, 120 + i * GAP - el.clientWidth / 2);
  }, [nextId]);

  const width = 240 + (LEVEL_IDS.length - 1) * GAP + 240;
  const pts = LEVEL_IDS.map((_, i) => [120 + i * GAP, Y[i]] as const);
  const trail = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ');
  const reached = nextId ? LEVEL_IDS.indexOf(nextId) : LEVEL_IDS.length - 1;

  function tap(id: LevelId) {
    const level = LEVEL_BY_ID[id];
    if (!isUnlocked(captain, id)) {
      sfx.bump();
      void say(id === 'europa' ? LINES.mapMystery : LINES.mapLocked);
      return;
    }
    sfx.select();
    void say(level.name);
    onPick(id);
  }

  return (
    <div className="screen map-screen">
      <Backdrop bg="space-deep" stars={150} />
      <div className="map-top">
        <button className="captain-chip" onClick={() => { sfx.tap(); onCaptains(); }} aria-label="Switch captain">
          <span className="captain-chip-face"><CaptainArt look={captain.look} crop="head" helmet={false} /></span>
          <span className="captain-chip-name">{captain.name}</span>
        </button>
        <span className="chip big"><StarShape size={28} />{totalStars(captain)}<span className="muted">/33</span></span>
        <span className="grow" />
        <button className="btn small violet" onClick={() => { sfx.open(); onCollection(); }}><Icon name="cards" size={24} />Collection</button>
        <IconButton icon="gear" label="Settings" onClick={onSettings} />
      </div>
      <div className="map-scroll" ref={scroller}>
        <div className="map-track" style={{ width }}>
          <svg className="map-trail" viewBox={`0 0 ${width} 100`} preserveAspectRatio="none" aria-hidden="true">
            <path d={trail} className="trail-all" vectorEffect="non-scaling-stroke" />
            <path d={pts.slice(0, reached + 1).map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join(' ')} className="trail-done" vectorEffect="non-scaling-stroke" />
          </svg>
          {LEVEL_IDS.map((id, i) => {
            const level = LEVEL_BY_ID[id];
            const open = isUnlocked(captain, id);
            const stars = captain.stars[id] ?? 0;
            const mystery = id === 'europa' && !open;
            const size = SIZE[id];
            return (
              <button key={id} className={`map-node ${open ? 'open' : 'locked'} ${id === nextId ? 'next' : ''}`}
                style={{ left: pts[i][0], top: `${pts[i][1]}%`, ['--s' as string]: `${size}px`, animationDelay: `${i * 0.05}s` }}
                onClick={() => tap(id)} aria-label={mystery ? 'Mystery planet' : `${level.name}${open ? '' : ', locked'}`}>
                {id === nextId && <span className="map-here"><Rocket look={captain.look} flame={0.6} /></span>}
                <span className="map-planet">
                  {mystery ? <span className="map-mystery">?</span> : <Planet id={id} spin={id === nextId} />}
                  {!open && !mystery && <span className="map-lock"><Icon name="lock" size={26} /></span>}
                </span>
                <span className="map-label"><b>{i + 1}</b>{mystery ? '???' : level.name}</span>
                {open && <StarRow n={stars} size={22} className="map-stars" />}
              </button>
            );
          })}
        </div>
      </div>
      {allDone && (
        <div className="map-bottom">
          <button className="btn violet pulse" onClick={() => { sfx.select(); onEnding(); }}><Icon name="film" size={26} />Watch the ending</button>
        </div>
      )}
    </div>
  );
}
