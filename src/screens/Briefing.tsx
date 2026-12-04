// Mission briefing: the planet up close, a few facts read aloud, how to play, then launch.
import { useEffect, useState } from 'react';
import { sfx } from '../audio/sfx';
import { say, stopVoice } from '../audio/voice';
import { Cosmo } from '../art/Characters';
import { Planet } from '../art/Planet';
import type { LevelId } from '../content/ids';
import { LEVEL_BY_ID } from '../content/levels';
import type { Captain } from '../save';
import { Backdrop } from '../ui/Backdrop';
import { SayButton, TopBar } from '../ui/common';
import { Icon } from '../ui/Icon';
import { StarRow } from '../ui/Stars';

export function Briefing({ id, captain, onStart, onBack, onStory }: { id: LevelId; captain: Captain; onStart: () => void; onBack: () => void; onStory: () => void }) {
  const level = LEVEL_BY_ID[id];
  const best = captain.stars[id] ?? 0;
  const [n, setN] = useState(0);

  // Read the facts one at a time; each appears as it's said.
  useEffect(() => {
    let alive = true;
    (async () => {
      await new Promise((r) => setTimeout(r, 500));
      if (!alive) return;
      await say(level.name);
      for (let k = 0; k < level.brief.length && alive; k++) {
        setN(k + 1);
        sfx.pop();
        const ok = await say(level.brief[k]);
        if (!ok) { if (alive) setN(level.brief.length); return; }
      }
    })();
    return () => { alive = false; stopVoice(); };
  }, [level]);

  return (
    <div className="screen brief-screen" style={{ ['--accent' as string]: level.color }}>
      <Backdrop bg="space-deep" />
      <TopBar onBack={onBack} title={<><span className="brief-n">Mission {level.n}</span></>}
        right={<SayButton lines={level.brief} />} />
      <div className="brief-body">
        <div className="brief-hero">
          <span className="brief-halo" />
          <Planet id={id} spin className="brief-planet" title={level.name} />
        </div>
        <div className="brief-panel panel">
          <h2 className="brief-name">{level.name}</h2>
          <div className="brief-game"><Icon name="rocket" size={22} />{level.game}{best > 0 && <StarRow n={best} size={24} />}</div>
          <ul className="brief-facts">
            {level.brief.map((f, k) => (
              <li key={k} className={k < n ? 'on' : ''} onClick={() => { sfx.tap(); setN(Math.max(n, k + 1)); void say(f); }}>
                <span className="brief-bullet"><Icon name="sparkle" size={20} /></span>{f}
              </li>
            ))}
          </ul>
          <div className="brief-actions">
            <button className="btn small ghost" onClick={() => { sfx.tap(); onStory(); }}><Icon name="book" size={22} />Story</button>
            <button className={`btn huge go ${n >= level.brief.length ? 'pulse' : ''}`} onClick={() => { sfx.go(); stopVoice(); onStart(); }}>
              <Icon name="rocket" size={32} />Start mission
            </button>
          </div>
        </div>
      </div>
      <div className="brief-cosmo bob" aria-hidden="true"><Cosmo /></div>
    </div>
  );
}
