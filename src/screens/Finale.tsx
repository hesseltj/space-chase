// The end of the adventure: a celebration in the Bloops' city, with every world visited.
import { useEffect } from 'react';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { CaptainArt } from '../art/Captain';
import { Bloop, Cosmo } from '../art/Characters';
import { Planet } from '../art/Planet';
import { LEVEL_IDS } from '../content/ids';
import { LINES } from '../content/lines';
import { totalStars, type Captain } from '../save';
import { Backdrop } from '../ui/Backdrop';
import { Confetti } from '../ui/Confetti';
import { Icon } from '../ui/Icon';
import { StarShape } from '../ui/Stars';
import { Logo } from './TitleScreen';

export function Finale({ captain, onMap, onReplay }: { captain: Captain; onMap: () => void; onReplay: () => void }) {
  useEffect(() => {
    sfx.cheer();
    const t = setTimeout(() => void say(LINES.finale), 900);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="screen finale-screen">
      <Backdrop bg="ocean" stars={0} />
      <Confetti count={120} />
      <div className="finale-ring" aria-hidden="true">
        {LEVEL_IDS.map((id, i) => (
          <span key={id} style={{ ['--a' as string]: `${(i / LEVEL_IDS.length) * 360}deg`, animationDelay: `${i * 0.08}s` }}><Planet id={id} /></span>
        ))}
      </div>
      <div className="finale-center">
        <Logo small />
        <h1 className="finale-end">The End</h1>
        <div className="finale-crew">
          <span className="f-bloop a-dance"><Bloop kind="zib" cheer /></span>
          <span className="f-cap a-dance"><CaptainArt look={captain.look} pose="cheer" mood="cheer" helmet={false} /></span>
          <span className="f-cosmo a-dance"><Cosmo mood="cheer" /></span>
          <span className="f-pip a-dance"><Bloop kind="pip" cheer /></span>
        </div>
        <p className="finale-text">Captain {captain.name}, true space explorer!</p>
        <span className="chip big"><StarShape size={30} />{totalStars(captain)} stars</span>
        <div className="finale-actions">
          <button className="btn ghost small" onClick={() => { sfx.tap(); onReplay(); }}><Icon name="film" size={22} />Watch again</button>
          <button className="btn go pulse" onClick={() => { sfx.select(); onMap(); }}><Icon name="map" size={26} />Back to the map</button>
        </div>
      </div>
    </div>
  );
}
