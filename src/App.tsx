// Space Chase: who's playing → story chapter → mission briefing → planet game → mission report → next chapter.
import { useEffect, useState, type ComponentType } from 'react';
import { setVolumes, unlockAudio } from './audio/engine';
import { preloadMusic, setMusic, type TrackId } from './audio/music';
import { setVoiceContext, stopVoice } from './audio/voice';
import { LEVEL_IDS, isLevelId, type LevelId } from './content/ids';
import { CHAPTERS } from './content/story';
import type { LevelGameProps, Stars } from './content/types';
import { BlastOff } from './games/BlastOff';
import { CloudRadar } from './games/CloudRadar';
import { DeepDive } from './games/DeepDive';
import { DiamondRain } from './games/DiamondRain';
import { IceSlide } from './games/IceSlide';
import { PhotoFlyby } from './games/PhotoFlyby';
import { RingRunner } from './games/RingRunner';
import { RoverHunt } from './games/RoverHunt';
import { SolarEscape } from './games/SolarEscape';
import { StormCrossing } from './games/StormCrossing';
import { TwilightDrive } from './games/TwilightDrive';
import { currentCaptain, recordMission, useSave, type MissionResult } from './save';
import { Briefing } from './screens/Briefing';
import { CaptainCreator } from './screens/CaptainCreator';
import { CaptainSelect } from './screens/CaptainSelect';
import { Collection } from './screens/Collection';
import { Finale } from './screens/Finale';
import { MissionMap } from './screens/MissionMap';
import { MissionReport } from './screens/MissionReport';
import { SettingsSheet } from './screens/SettingsSheet';
import { StoryPlayer } from './screens/StoryPlayer';
import { TitleScreen } from './screens/TitleScreen';
import { applyMotionClass } from './ui/motion';

const GAMES: Record<LevelId, ComponentType<LevelGameProps>> = {
  earth: BlastOff, sun: SolarEscape, mercury: TwilightDrive, venus: CloudRadar, mars: RoverHunt, jupiter: StormCrossing,
  saturn: RingRunner, uranus: IceSlide, neptune: DiamondRain, pluto: PhotoFlyby, europa: DeepDive,
};
const ENDING = CHAPTERS.length - 1;

/** The music for each story chapter (chapter i plays before mission i). */
const CHAPTER_MUSIC: TrackId[] = [
  'story_adventure', 'story_tension', 'story_adventure', 'story_mystery', 'story_adventure', 'story_wonder',
  'story_mystery', 'story_wonder', 'story_tension', 'story_mystery', 'story_mystery', 'story_wonder',
];
const GAME_MUSIC: Record<LevelId, TrackId> = {
  earth: 'game_action', sun: 'game_action', mercury: 'game_explore', venus: 'game_explore', mars: 'game_explore',
  jupiter: 'game_action', saturn: 'game_action', uranus: 'game_explore', neptune: 'game_action', pluto: 'game_explore', europa: 'game_ocean',
};

export type View =
  | { v: 'title' }
  | { v: 'captains' }
  | { v: 'create'; editId?: string }
  | { v: 'map' }
  | { v: 'story'; chapter: number; then: View }
  | { v: 'brief'; id: LevelId }
  | { v: 'play'; id: LevelId; key: number }
  | { v: 'report'; result: MissionResult }
  | { v: 'collection'; tab?: 'cards' | 'shelf' }
  | { v: 'finale' };

function musicFor(view: View): TrackId | null {
  switch (view.v) {
    case 'title': case 'captains': case 'create': return 'title';
    case 'map': case 'brief': case 'collection': return 'map';
    case 'story': return CHAPTER_MUSIC[view.chapter] ?? 'story_adventure';
    case 'play': return GAME_MUSIC[view.id];
    case 'report': return 'map';
    case 'finale': return 'finale';
  }
}

const levelIndex = (id: LevelId) => LEVEL_IDS.indexOf(id);

/** Dev only: ?v=mars plays a mission, ?v=story-3 a chapter, ?v=brief-mars, ?v=report-mars-3, map, collection, finale, create. */
function devView(): View | null {
  if (!import.meta.env.DEV) return null;
  const p = new URLSearchParams(window.location.search).get('v');
  if (!p) return null;
  if (isLevelId(p)) return { v: 'play', id: p, key: 1 };
  if (p.startsWith('story-')) return { v: 'story', chapter: Number(p.slice(6)) || 0, then: { v: 'map' } };
  if (p.startsWith('brief-') && isLevelId(p.slice(6))) return { v: 'brief', id: p.slice(6) as LevelId };
  if (p.startsWith('report-')) {
    const [, id, s] = p.split('-');
    if (isLevelId(id)) return { v: 'report', result: { level: id, stars: (Number(s) || 3) as Stars, bestBefore: 0, firstClear: true, newBest: false } };
  }
  if (p === 'collection' || p === 'shelf') return { v: 'collection', tab: p === 'shelf' ? 'shelf' : 'cards' };
  if (p === 'map' || p === 'finale' || p === 'captains' || p === 'title') return { v: p };
  if (p === 'create') return { v: 'create' };
  return null;
}

export function App() {
  const captain = useSave((d) => currentCaptain(d));
  const settings = useSave((d) => d.settings);
  const [view, setView] = useState<View>(() => devView() ?? { v: 'title' });
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sound settings and the captain's name/voice for narration.
  useEffect(() => { setVolumes(settings); applyMotionClass(); }, [settings]);
  useEffect(() => { setVoiceContext(captain?.name ?? 'Captain', captain?.voice ?? 'a'); }, [captain?.name, captain?.voice]);

  // Browsers only allow sound after the first tap.
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    return () => { window.removeEventListener('pointerdown', unlock, true); window.removeEventListener('keydown', unlock, true); };
  }, []);

  useEffect(() => {
    setMusic(musicFor(view));
    if (view.v === 'brief') preloadMusic(GAME_MUSIC[view.id]);
  }, [view]);

  // Leaving a screen stops whoever was talking.
  useEffect(() => () => stopVoice(), [view.v]);

  // Screens past "who's playing" need a captain.
  const needsCaptain = !['title', 'captains', 'create'].includes(view.v);
  useEffect(() => {
    if (needsCaptain && !captain) setView({ v: 'captains' });
  }, [needsCaptain, captain]);

  // Dev only: press W during a mission to win it with 3 stars.
  const playing = view.v === 'play' ? view.id : null;
  useEffect(() => {
    if (!import.meta.env.DEV || !playing) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'w') won(playing, 3); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const go = (v: View) => { setView(v); window.scrollTo(0, 0); };
  const openSettings = () => setSettingsOpen(true);

  function won(id: LevelId, s: Stars) {
    if (!captain) return;
    go({ v: 'report', result: recordMission(captain.id, id, s) });
  }

  function pick(id: LevelId) {
    // The very first time, the prologue plays before the Earth briefing.
    if (id === 'earth' && !captain?.stars.earth) go({ v: 'story', chapter: 0, then: { v: 'brief', id } });
    else go({ v: 'brief', id });
  }

  /** After a mission's report: the first time, the next chapter and briefing (or the ending). */
  function afterReport(r: MissionResult) {
    const i = levelIndex(r.level);
    const nextId = LEVEL_IDS[i + 1];
    go({ v: 'story', chapter: i + 1, then: nextId ? { v: 'brief', id: nextId } : { v: 'finale' } });
  }

  let screen: React.ReactNode = null;
  switch (view.v) {
    case 'title':
      screen = <TitleScreen onPlay={() => go(captain ? { v: 'map' } : { v: 'captains' })} onSettings={openSettings} captain={captain} onSwitch={() => go({ v: 'captains' })} />;
      break;
    case 'captains':
      screen = <CaptainSelect onPick={() => go({ v: 'map' })} onNew={() => go({ v: 'create' })} onEdit={(id) => go({ v: 'create', editId: id })} onBack={() => go({ v: 'title' })} />;
      break;
    case 'create':
      screen = <CaptainCreator editId={view.editId} onDone={(isNew) => go(isNew ? { v: 'story', chapter: 0, then: { v: 'brief', id: 'earth' } } : { v: 'captains' })}
        onBack={() => go({ v: 'captains' })} />;
      break;
  }
  if (captain) {
    switch (view.v) {
      case 'map':
        screen = <MissionMap captain={captain} onPick={pick} onCollection={() => go({ v: 'collection' })} onSettings={openSettings}
          onCaptains={() => go({ v: 'captains' })} onEnding={() => go({ v: 'story', chapter: ENDING, then: { v: 'finale' } })} />;
        break;
      case 'story':
        screen = <StoryPlayer key={view.chapter} chapter={CHAPTERS[view.chapter]} number={view.chapter} captain={captain} onDone={() => go(view.then)} />;
        break;
      case 'brief':
        screen = <Briefing key={view.id} id={view.id} captain={captain} onStart={() => go({ v: 'play', id: view.id, key: Date.now() })} onBack={() => go({ v: 'map' })}
          onStory={() => go({ v: 'story', chapter: levelIndex(view.id), then: { v: 'brief', id: view.id } })} />;
        break;
      case 'play': {
        const Game = GAMES[view.id];
        const id = view.id;
        screen = <Game key={view.key} captain={captain} tier={captain.tier} onWin={(s) => won(id, s)} onQuit={() => go({ v: 'map' })} />;
        break;
      }
      case 'report':
        screen = <MissionReport captain={captain} result={view.result} onNext={() => afterReport(view.result)}
          onAgain={() => go({ v: 'play', id: view.result.level, key: Date.now() })} onMap={() => go({ v: 'map' })} />;
        break;
      case 'collection':
        screen = <Collection captain={captain} tab={view.tab ?? 'cards'} onBack={() => go({ v: 'map' })} />;
        break;
      case 'finale':
        screen = <Finale captain={captain} onMap={() => go({ v: 'map' })} onReplay={() => go({ v: 'story', chapter: ENDING, then: { v: 'finale' } })} />;
        break;
    }
  }
  return (
    <>
      {screen ?? <div className="loading"><div className="ring" /></div>}
      {settingsOpen && <SettingsSheet onClose={() => setSettingsOpen(false)} onSwitch={() => { setSettingsOpen(false); go({ v: 'captains' }); }} />}
    </>
  );
}
