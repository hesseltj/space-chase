// Planet cards and the space shelf of souvenirs.
import { useState } from 'react';
import { sfx } from '../audio/sfx';
import { say, stopVoice } from '../audio/voice';
import { Planet } from '../art/Planet';
import { LEVELS, type LevelInfo } from '../content/levels';
import { LINES } from '../content/lines';
import { SOUVENIRS } from '../content/souvenirs';
import type { Captain } from '../save';
import { Backdrop } from '../ui/Backdrop';
import { TopBar, useSayOnOpen } from '../ui/common';
import { Icon } from '../ui/Icon';
import { Obj } from '../ui/Obj';
import { StarRow } from '../ui/Stars';
import { PlanetCardView } from './PlanetCard';

export function Collection({ captain, tab: startTab, onBack }: { captain: Captain; tab: 'cards' | 'shelf'; onBack: () => void }) {
  const [tab, setTab] = useState(startTab);
  const [open, setOpen] = useState<LevelInfo | null>(null);
  const got = (l: LevelInfo) => !!captain.stars[l.id];
  const count = LEVELS.filter(got).length;
  useSayOnOpen(count ? LINES.collection : LINES.shelfEmpty);

  function tapCard(l: LevelInfo) {
    if (!got(l)) { sfx.bump(); void say(LINES.cardLocked); return; }
    sfx.card();
    setOpen(l);
    void say([l.name, l.card.wow]);
  }
  function tapSouvenir(l: LevelInfo) {
    const s = SOUVENIRS[l.prize];
    if (!got(l)) { sfx.bump(); void say(LINES.cardLocked); return; }
    sfx.sparkle();
    void say(s.line);
  }

  return (
    <div className="screen scroll collection-screen">
      <Backdrop bg="space-cold" />
      <TopBar title="Collection" onBack={onBack} right={<span className="chip big">{count}/{LEVELS.length}</span>} />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'cards'} className={tab === 'cards' ? 'on' : ''} onClick={() => { sfx.tap(); setTab('cards'); }}><Icon name="cards" size={24} />Planet cards</button>
        <button role="tab" aria-selected={tab === 'shelf'} className={tab === 'shelf' ? 'on' : ''} onClick={() => { sfx.tap(); setTab('shelf'); }}><Icon name="shelf" size={24} />Space shelf</button>
      </div>
      {tab === 'cards' && (
        <div className="card-grid">
          {LEVELS.map((l, i) => (
            <button key={l.id} className={`mini-card ${got(l) ? 'got' : 'locked'}`} style={{ ['--accent' as string]: l.color, animationDelay: `${i * 0.04}s` }} onClick={() => tapCard(l)}>
              <span className="mini-planet">{got(l) ? <Planet id={l.id} /> : <span className="mini-q">?</span>}</span>
              <span className="mini-name">{got(l) ? l.name : `Mission ${l.n}`}</span>
              {got(l) ? <StarRow n={captain.stars[l.id] ?? 0} size={18} /> : <Icon name="lock" size={20} />}
              {captain.quizAce[l.id] && <span className="mini-ace" title="Bonus question right on the first try"><Icon name="bulb" size={16} /></span>}
            </button>
          ))}
        </div>
      )}
      {tab === 'shelf' && (
        <div className="shelf">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="shelf-row">
              {LEVELS.slice(row * 3, row * 3 + 3).map((l) => {
                const s = SOUVENIRS[l.prize];
                return (
                  <button key={l.id} className={`shelf-item ${got(l) ? 'got' : 'locked'}`} onClick={() => tapSouvenir(l)} aria-label={got(l) ? s.name : 'Not found yet'}>
                    <span className="shelf-obj"><Obj e={s.e} /></span>
                    <span className="shelf-name">{got(l) ? s.name : '???'}</span>
                  </button>
                );
              })}
              <span className="shelf-board" />
            </div>
          ))}
        </div>
      )}
      {open && (
        <div className="sheet-backdrop" onClick={() => { stopVoice(); setOpen(null); }}>
          <div className="card-zoom" onClick={(e) => e.stopPropagation()}>
            <PlanetCardView l={open} />
            <button className="icon-btn light card-close" onClick={() => { sfx.back(); stopVoice(); setOpen(null); }} aria-label="Close"><Icon name="close" size={28} /></button>
          </div>
        </div>
      )}
    </div>
  );
}
