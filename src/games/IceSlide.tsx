// Uranus (on its icy moon Miranda): sliding-ice puzzles. Each solved puzzle rolls the board sideways,
// just like Uranus rolls around the Sun on its side.
import { Obj } from '../ui/Obj';
import { Backdrop } from '../ui/Backdrop';
import { Icon } from '../ui/Icon';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { GAME_LINES } from '../content/lines';
import { defaultRng } from '../core/random';
import { CaptainArt } from '../art/Captain';
import { Planet } from '../art/Planet';
import { GameFrame } from '../engine/GameFrame';
import { byTier, starsFor, useFacts, useKeys, useMission, usePops, useStageSize } from '../engine/hooks';
import { LEVEL_BY_ID } from '../content/levels';
import type { LevelGameProps } from '../content/types';
import { DIRS, generatePuzzle, slide, solve, type Dir, type Puzzle } from './iceSlide';
import { ObjInline } from '../ui/Obj';


export function IceSlide({ captain, tier, onWin, onQuit }: LevelGameProps) {
  const level = LEVEL_BY_ID.uranus;
  const mission = useMission(onWin, onQuit);
  const [stageRef, { w, h }] = useStageSize<HTMLDivElement>();
  const facts = useFacts(level.facts);
  const { pops, add } = usePops();
  const total = 3;
  const n = byTier(tier, 5, 6, 7);
  const [range] = useState(() => byTier<[number, number]>(tier, [2, 3], [3, 5], [4, 7]));
  const [puzzles] = useState<Puzzle[]>(() => Array.from({ length: total }, (_, i) => generatePuzzle(n, range[0] + (i > 1 ? 1 : 0), range[1], defaultRng)));
  const [index, setIndex] = useState(0);
  const [pos, setPos] = useState(puzzles[0].start);
  const [moving, setMoving] = useState(0);
  const [moves, setMoves] = useState(0);
  const [hint, setHint] = useState<Dir | null>(null);
  const [rolling, setRolling] = useState(false);
  const [bump, setBump] = useState<Dir | null>(null);
  const busy = useRef(false);
  const totalBest = useRef(puzzles.reduce((a, p) => a + p.best, 0));
  const puzzle = puzzles[index];

  const { showIndex } = facts;
  useEffect(() => { if (mission.phase === 'play') showIndex(0); }, [mission.phase, showIndex]);

  function go(dir: Dir) {
    if (!mission.running || busy.current || rolling) return;
    const r = slide(puzzle, pos, dir);
    setHint(null);
    if (r.steps === 0) { sfx.boop(); setBump(dir); setTimeout(() => setBump(null), 300); return; }
    busy.current = true;
    sfx.whoosh();
    setMoves((m) => m + 1);
    setMoving(r.steps);
    setPos(r.end);
    const ms = 90 * r.steps + 80;
    setTimeout(() => {
      setMoving(0);
      busy.current = false;
      if (!r.exited) { sfx.tap(); return; }
      sfx.collect();
      add(w / 2, h * 0.3, index + 1 < total ? `Portal ${index + 1} of ${total}! <ObjInline e="✨" />` : 'All done! ✨');
      if (index + 1 >= total) {
        const extra = moves + 1 - totalBest.current;
        mission.win(starsFor(-extra, -byTier(tier, 10, 8, 6), -byTier(tier, 4, 3, 2)));
        return;
      }
      facts.showIndex(index + 1);
      busy.current = true;
      setRolling(true);
      setTimeout(() => {
        setIndex((i) => i + 1);
        setPos(puzzles[index + 1].start);
        setRolling(false);
        busy.current = false;
      }, 900);
    }, ms);
  }

  useKeys((k) => {
    const map: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
    if (map[k]) go(map[k]);
  });

  // Swipe on the board.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const onDown = (e: ReactPointerEvent) => { swipe.current = { x: e.clientX, y: e.clientY }; };
  const onUp = (e: ReactPointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  };

  function showHint() {
    sfx.tap();
    const path = solve(puzzle, pos);
    if (!path) { say(GAME_LINES.iceStuck, 'cosmo'); return; }
    setHint(path[0]);
    say(GAME_LINES.iceTry[path[0]], 'cosmo');
  }
  function reset() {
    if (busy.current) return;
    sfx.tap();
    setPos(puzzle.start);
    setHint(null);
  }

  const board = Math.max(120, Math.min(w - 16, h - 16));
  const cell = board / puzzle.n;
  const px = pos % puzzle.n;
  const py = Math.floor(pos / puzzle.n);
  return (
    <GameFrame mission={mission} level={level} captain={captain} skin="sp-skin-uranus" progress={(index + (mission.phase === 'won' ? 1 : 0)) / total} stageRef={stageRef} fact={facts.fact} pops={pops}
      counter={<><span><ObjInline e="🌀" /> {index + 1}/{total}</span><span><ObjInline e="👣" /> {moves}</span></>}
      controls={<>
        <button className="sp-ctl small" onClick={reset} aria-label="Start this puzzle again"><Icon name="replay" size={30} /></button>
        {(['left', 'up', 'down', 'right'] as Dir[]).map((d) => (
          <button key={d} className={`sp-ctl ${hint === d ? 'glow' : ''}`} onClick={() => go(d)} aria-label={`Slide ${d}`}><Icon name={d} size={34} /></button>
        ))}
        <button className="sp-ctl small" onClick={showHint} aria-label="Hint"><Icon name="bulb" size={30} /></button>
      </>}>
      <Backdrop bg="space-cold" stars={110} />
      <div className="sp-uranus-sky"><Planet id="uranus" /></div>
      {w > 0 && (
        <div className={`sp-ice-board ${rolling ? 'rolling' : ''}`} style={{ width: board, height: board, ['--cell' as string]: `${cell}px` }}
          onPointerDown={onDown} onPointerUp={onUp}>
          {puzzle.rocks.map((rock, i) => (
            <div key={`${index}-${i}`} className={`sp-ice-cell ${rock ? 'rock' : ''}`} style={{ left: (i % puzzle.n) * cell, top: Math.floor(i / puzzle.n) * cell, width: cell, height: cell }}>
              {i === puzzle.exit && <span className="sp-portal" />}
              {rock && <span className="sp-boulder"><Obj e="🪨" /></span>}
            </div>
          ))}
          {hint && <span className="sp-ice-hint" style={{ left: (px + DIRS[hint][0] * 0.8) * cell, top: (py + DIRS[hint][1] * 0.8) * cell, width: cell, height: cell, fontSize: cell * 0.6 }}><Icon name={hint} size={cell * 0.6} /></span>}
          <div className={`sp-ice-player ${moving ? 'sliding' : ''} ${bump ? `bump-${bump}` : ''}`}
            style={{ left: px * cell, top: py * cell, width: cell, height: cell, transitionDuration: `${moving * 90}ms` }}>
            <span style={{ width: cell * 0.7, height: cell * 0.7, display: 'block' }}><CaptainArt look={captain.look} crop="head" /></span>
          </div>
        </div>
      )}
      {mission.phase === 'play' && moves === 0 && index === 0 && <div className="sp-hint"><ObjInline e="👆" /> Swipe or tap an arrow. Slide to the glowing portal!</div>}
    </GameFrame>
  );
}
