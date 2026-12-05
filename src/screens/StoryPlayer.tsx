// Plays one story chapter like a little cartoon: painted scenes, animated characters, a voiced dialog box
// whose words appear in time with the recording. Moves on by itself; a tap skips ahead.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { fillName, lineDuration, say, stopVoice } from '../audio/voice';
import { CaptainArt } from '../art/Captain';
import { AlienShip, Bloop, Cosmo, Diamond, Rock, Rocket, Shell, type BloopKind } from '../art/Characters';
import { Planet } from '../art/Planet';
import { SPEAKER_NAME, type Actor, type Beat, type Chapter, type SceneId, type StorySfx } from '../content/story';
import type { Captain } from '../save';
import { Backdrop, type BgId } from '../ui/Backdrop';
import { Confetti } from '../ui/Confetti';
import { IconButton } from '../ui/common';
import { Icon } from '../ui/Icon';
import { motionReduced } from '../ui/motion';
import { useStageSize } from '../engine/hooks';
import { SolarMap } from './SolarMap';

const SFX: Record<StorySfx, () => void> = {
  whoosh: sfx.whoosh, pop: sfx.pop, shell: sfx.shell, alarm: sfx.alarm, boost: sfx.boost, ping: () => sfx.ping(0.6),
  bloop: sfx.bloop, sparkle: sfx.sparkle, cheer: sfx.cheer, bump: sfx.bump,
};
const SCENE_BG: Record<SceneId, BgId> = {
  base: 'base-dusk', space: 'space-deep', sun: 'space-warm', clouds: 'venus-clouds', mars: 'space-warm', asteroids: 'space-violet',
  ice: 'space-cold', wind: 'neptune-deep', pluto: 'pluto-land', europa: 'space-cold', city: 'ocean', map: 'space-deep',
};
const SCENE_STARS: Partial<Record<SceneId, number>> = { base: 40, clouds: 0, city: 0, wind: 30, mars: 60, map: 160 };

export function StoryPlayer({ chapter, number, captain, onDone }: { chapter: Chapter; number: number; captain: Captain; onDone: () => void }) {
  const [i, setI] = useState(-1);
  const [shown, setShown] = useState(0);
  const [spoken, setSpoken] = useState(false);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const beat = i >= 0 ? chapter.beats[i] : null;
  const text = beat ? fillName(beat.text, captain.name) : '';
  const done = useRef(false);
  const last = i === chapter.beats.length - 1;
  // The map fits between the top bar and the dialog box.
  const topBar = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ top: 64, bottom: 180 });
  useLayoutEffect(() => {
    const t = topBar.current;
    const d = dialog.current;
    const parent = d?.offsetParent as HTMLElement | null;
    if (!t || !d || !parent) return;
    const top = t.offsetTop + t.offsetHeight + 8;
    const bottom = parent.clientHeight - d.offsetTop + 10;
    setRoom((r) => (r.top === top && r.bottom === bottom ? r : { top, bottom }));
  }, [i, w, h]);

  // Title card, then the first beat.
  useEffect(() => {
    if (i !== -1) return;
    sfx.open();
    void say(chapter.title);
    const t = setTimeout(() => setI(0), 2600);
    return () => clearTimeout(t);
  }, [i, chapter.title]);

  // Each beat: sound effect, voice, and words appearing as they're said.
  useEffect(() => {
    if (!beat) return;
    if (beat.sfx) SFX[beat.sfx]();
    setSpoken(false);
    let alive = true;
    void say(beat.text, beat.who).then((ok) => { if (alive && ok) setSpoken(true); });
    if (motionReduced()) { setShown(text.length); return () => { alive = false; }; }
    setShown(0);
    const secs = lineDuration(beat.text, beat.who) ?? text.length / 15;
    const started = performance.now();
    const t = setInterval(() => {
      const f = Math.min(1, (performance.now() - started) / 1000 / Math.max(0.6, secs * 0.92));
      // Never take back words a tap already revealed.
      setShown((cur) => Math.max(cur, Math.ceil(f * text.length)));
      if (f >= 1) clearInterval(t);
    }, 33);
    return () => { alive = false; clearInterval(t); };
  }, [beat, text]);

  // Once a line has been said, wait a moment and go on.
  useEffect(() => {
    if (!spoken) return;
    const t = setTimeout(() => next(true), last ? 2600 : 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spoken]);

  useEffect(() => () => stopVoice(), []);

  function finish() {
    if (done.current) return;
    done.current = true;
    stopVoice();
    onDone();
  }
  function next(auto = false) {
    if (i === -1) { setI(0); return; }
    if (!auto && shown < text.length) { setShown(text.length); return; }
    if (!auto) sfx.page();
    if (last) finish();
    else setI(i + 1);
  }

  const u = Math.min(w, h);
  const scene: SceneId = beat?.scene ?? chapter.beats[0].scene;
  const titleLabel = number === 0 ? 'The Story Begins' : number >= 11 ? 'The Last Chapter' : `Chapter ${number}`;
  return (
    <div className="screen story-screen" onClick={() => next()}>
      <div className="story-stage" ref={stageRef}>
        <div className={`story-world ${beat?.fx === 'shake' ? 'fx-shake' : ''}`} key={beat?.fx === 'shake' ? `shake${i}` : 'world'}>
          <Scene id={scene} />
          {beat && u > 0 && beat.actors.map((a, k) => <ActorView key={`${i}-${k}-${a.kind}`} actor={a} u={u} captain={captain} beat={beat} />)}
          {beat?.route && <SolarMap key={i} from={beat.route[0]} to={beat.route[1]} look={captain.look} top={room.top} bottom={room.bottom} />}
        </div>
        {beat?.fx && beat.fx !== 'shake' && <FxLayer key={`fx${i}`} fx={beat.fx} />}
        {i === -1 && (
          <div className="title-card">
            <span className="title-card-n">{titleLabel}</span>
            <h1>{chapter.title}</h1>
            <span className="title-card-line" />
          </div>
        )}
      </div>
      {beat && (
        <div className={`dialog panel who-${beat.who}`} key={i} ref={dialog}>
          <div className="dialog-face"><Face who={beat.who} mood={beat.mood} captain={captain} /></div>
          <div className="dialog-body">
            <span className="dialog-name">{beat.who === 'captain' ? `Captain ${captain.name}` : SPEAKER_NAME[beat.who]}</span>
            <p>
              {text.slice(0, shown)}
              <span className="dialog-ghost">{text.slice(shown)}</span>
            </p>
          </div>
          <span className={`dialog-next ${shown >= text.length ? 'on' : ''}`}><Icon name={last ? 'check' : 'next'} size={30} /></span>
        </div>
      )}
      <div className="story-top" ref={topBar} onClick={(e) => e.stopPropagation()}>
        <span className="story-dots">{chapter.beats.map((_, k) => <i key={k} className={k < i ? 'on' : k === i ? 'now' : ''} />)}</span>
        {beat && <IconButton icon="replay" label="Say it again" onClick={() => void say(beat.text, beat.who)} />}
        <button className="btn small ghost" onClick={() => { sfx.tap(); finish(); }}>Skip<Icon name="skip" size={20} /></button>
      </div>
    </div>
  );
}

function Face({ who, mood, captain }: { who: Beat['who']; mood?: Beat['mood']; captain: Captain }): ReactNode {
  switch (who) {
    case 'captain': return <CaptainArt look={captain.look} crop="head" helmet={false} mood={mood === 'cheer' ? 'cheer' : mood === 'worried' ? 'worried' : mood === 'sad' ? 'sad' : 'happy'} />;
    case 'cosmo': return <Cosmo mood={mood ?? 'happy'} />;
    case 'zib': return <Bloop kind="zib" cheer={mood === 'cheer'} />;
    case 'pip': return <Bloop kind="pip" cheer={mood === 'cheer'} />;
    case 'bloops': return <Bloop kind="purple" cheer />;
    default: return <span className="face-book"><Icon name="book" size={44} /></span>;
  }
}

function ActorView({ actor: a, u, captain, beat }: { actor: Actor; u: number; captain: Captain; beat: Beat }) {
  const size = (a.size / 100) * u;
  const wpx = a.kind === 'ship' ? size * 0.59 : a.kind === 'alien' ? size * 1.5 : a.kind === 'bloops' ? size * 1.2 : a.kind === 'captain' ? size * 0.76 : size;
  const hpx = a.kind === 'alien' ? size : a.kind === 'bloops' ? size * 0.45 : size;
  const speaking = beat.who === a.kind;
  const mood = speaking ? beat.mood : undefined;
  let art: ReactNode;
  switch (a.kind) {
    case 'ship': {
      const flame = beat.scene === 'base' && a.anim !== 'launch' ? 0 : a.anim === 'launch' || a.anim === 'zoom' || a.anim === 'shake' ? 1 : 0.55;
      art = <Rocket look={captain.look} flame={flame} mood={beat.mood === 'worried' ? 'worried' : beat.mood === 'cheer' ? 'cheer' : 'happy'} />;
      break;
    }
    case 'alien': art = <AlienShip />; break;
    case 'cosmo': art = <Cosmo mood={mood ?? (beat.mood === 'worried' || beat.mood === 'sad' ? beat.mood : 'happy')} />; break;
    case 'captain': {
      const m = mood ?? (beat.mood === 'worried' || beat.mood === 'sad' ? beat.mood : undefined);
      art = <CaptainArt look={captain.look} pose={a.anim === 'dance' || mood === 'cheer' ? 'cheer' : speaking ? 'wave' : 'stand'}
        mood={m === 'cheer' || a.anim === 'dance' ? 'cheer' : m === 'worried' ? 'worried' : m === 'sad' ? 'sad' : 'happy'} helmet={beat.scene !== 'base'} />;
      break;
    }
    case 'zib': art = <Bloop kind="zib" cheer={mood === 'cheer'} />; break;
    case 'pip': art = <Bloop kind="pip" cheer={mood === 'cheer' || a.anim === 'dance'} />; break;
    case 'bloops': art = <BloopCrowd dancing={a.anim === 'dance'} />; break;
    case 'shell': art = <Shell singing={a.anim === 'glow'} />; break;
    case 'planet': art = <Planet id={a.body ?? 'earth'} spin />; break;
    case 'rock': art = <Rock />; break;
    case 'diamonds': art = <div className="diamond-pile">{['#a5f3fc', '#c4b5fd', '#fbcfe8', '#bbf7d0', '#fde68a'].map((c, k) => <span key={c} style={{ animationDelay: `${k * 0.25}s` }}><Diamond color={c} /></span>)}</div>; break;
    case 'sunDot': art = <span className="sundot" />; break;
  }
  return (
    <div className={`actor kind-${a.kind} ${speaking ? 'speaking' : ''}`} style={{ left: `${a.x}%`, top: `${a.y}%`, width: wpx, height: hpx, zIndex: a.kind === 'planet' ? 0 : 2 }}>
      <div className={`actor-in a-${a.anim ?? 'none'}`} style={{ animationDelay: a.delay ? `${a.delay}s` : undefined }}>
        <div className="actor-art" style={{ transform: `${a.rot ? `rotate(${a.rot}deg)` : ''}${a.flip ? ' scaleX(-1)' : ''}` || undefined }}>{art}</div>
      </div>
      {a.kind !== 'planet' && a.kind !== 'alien' && <span className="actor-shadow" />}
    </div>
  );
}

function BloopCrowd({ dancing }: { dancing: boolean }) {
  const crowd: { kind: BloopKind; x: number; s: number; d: number }[] = [
    { kind: 'purple', x: 0, s: 0.8, d: 0 }, { kind: 'gold', x: 18, s: 0.95, d: 0.2 }, { kind: 'zib', x: 38, s: 1, d: 0.1 },
    { kind: 'pip', x: 58, s: 0.7, d: 0.3 }, { kind: 'purple', x: 72, s: 0.9, d: 0.15 }, { kind: 'gold', x: 86, s: 0.75, d: 0.35 },
  ];
  return (
    <div className="crowd">
      {crowd.map((c, k) => (
        <span key={k} className={dancing ? 'a-dance' : 'a-bob'} style={{ left: `${c.x}%`, width: `${18 * c.s}%`, height: `${100 * c.s}%`, animationDelay: `${c.d}s` }}>
          <Bloop kind={c.kind} cheer={dancing} />
        </span>
      ))}
    </div>
  );
}

function FxLayer({ fx }: { fx: Exclude<Beat['fx'], undefined> }) {
  if (fx === 'confetti') return <Confetti count={90} />;
  if (fx === 'sparkle') {
    return (
      <div className="fx-sparkles">
        {Array.from({ length: 16 }, (_, k) => (
          <svg key={k} viewBox="0 0 24 24" style={{ left: `${(k * 37) % 100}%`, top: `${(k * 53) % 90}%`, animationDelay: `${(k % 8) * 0.16}s` }}>
            <path d="M12 1l2.6 8.4L23 12l-8.4 2.6L12 23l-2.6-8.4L1 12l8.4-2.6Z" fill="#fff6c4" />
          </svg>
        ))}
      </div>
    );
  }
  return <div className={`fx-${fx}`} />;
}

/** Painted backgrounds for each place in the story, with a few living details. */
export function Scene({ id }: { id: SceneId }) {
  return (
    <div className={`scene scene-${id}`} key={id}>
      <Backdrop bg={SCENE_BG[id]} stars={SCENE_STARS[id] ?? 130} drift={id === 'space' ? 14 : 0} />
      {id === 'base' && (
        <>
          <span className="base-cloud c1" /><span className="base-cloud c2" />
          <span className="base-pad" />
          <span className="base-tower"><i /><i /><i /></span>
          <span className="base-sign"><Icon name="rocket" size={20} />Space Base</span>
        </>
      )}
      {id === 'sun' && <span className="scene-sun"><Planet id="sun" /></span>}
      {id === 'clouds' && <><span className="cloud-band b1" /><span className="cloud-band b2" /><span className="cloud-band b3" /></>}
      {id === 'mars' && <><span className="mars-sky" /><span className="mars-hills" /><span className="mars-ground" /><span className="mars-moon"><Planet id="moon" /></span></>}
      {id === 'asteroids' && (
        <div className="scene-rocks">
          {[[8, 20, 7], [24, 70, 10], [44, 14, 5], [62, 80, 8], [80, 30, 11], [92, 64, 6]].map(([x, y, s], k) => (
            <span key={k} style={{ left: `${x}%`, top: `${y}%`, width: `${s}vmin`, height: `${s}vmin`, animationDelay: `${k * 0.7}s` }}><Rock seed={k} /></span>
          ))}
        </div>
      )}
      {id === 'ice' && <><span className="ice-sky-planet"><Planet id="uranus" /></span><span className="ice-ground" /></>}
      {id === 'wind' && <div className="scene-wind">{Array.from({ length: 10 }, (_, k) => <i key={k} style={{ top: `${8 + k * 9}%`, animationDelay: `${(k * 0.37) % 1.6}s` }} />)}</div>}
      {id === 'pluto' && <span className="pluto-charon"><Planet id="charon" /></span>}
      {id === 'europa' && <><span className="europa-jupiter"><Planet id="jupiter" /></span><span className="europa-ground" /></>}
      {id === 'city' && (
        <div className="city">
          <span className="city-rays" />
          {Array.from({ length: 14 }, (_, k) => <i key={k} className="city-bubble" style={{ left: `${(k * 29) % 100}%`, animationDelay: `${(k * 0.6) % 5}s` }} />)}
          <div className="city-skyline">
            {[[4, 34, 12], [16, 52, 10], [28, 40, 14], [44, 62, 12], [58, 46, 16], [74, 56, 10], [86, 38, 13]].map(([x, hgt, wd], k) => (
              <span key={k} className="city-tower" style={{ left: `${x}%`, height: `${hgt}%`, width: `${wd}%`, animationDelay: `${k * 0.4}s` }}><b /><b /><b /></span>
            ))}
          </div>
          <span className="city-floor" />
          {[[6, 0.9], [92, 1.1], [36, 0.7]].map(([x, s], k) => <span key={k} className="kelp" style={{ left: `${x}%`, transform: `scale(${s})`, animationDelay: `${k * 0.8}s` }} />)}
        </div>
      )}
    </div>
  );
}
