// The title screen: the rocket chases the bubble ship past Earth and Saturn.
import { useEffect } from 'react';
import { useOffline } from '../offline';
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { AlienShip, Rocket } from '../art/Characters';
import { CaptainArt } from '../art/Captain';
import { Planet } from '../art/Planet';
import { LINES } from '../content/lines';
import { DEFAULT_LOOK, totalStars, type Captain } from '../save';
import { Backdrop } from '../ui/Backdrop';
import { IconButton } from '../ui/common';
import { Icon } from '../ui/Icon';
import { StarShape } from '../ui/Stars';

export function Logo({ small }: { small?: boolean }) {
  return (
    <div className={`logo ${small ? 'small' : ''}`} aria-label="Space Chase" role="img">
      <span className="logo-line" aria-hidden="true"><b data-t="SPACE">SPACE</b></span>
      <span className="logo-line two" aria-hidden="true"><b data-t="CHASE">CHASE</b></span>
    </div>
  );
}

export function TitleScreen({ captain, onPlay, onSettings, onSwitch }: { captain: Captain | null; onPlay: () => void; onSettings: () => void; onSwitch: () => void }) {
  useEffect(() => { sfx.whoosh(); }, []);
  return (
    <div className="screen title-screen">
      <Backdrop bg="space-violet" stars={160} />
      <div className="title-planets" aria-hidden="true">
        <span className="t-earth"><Planet id="earth" spin /></span>
        <span className="t-saturn float-slow"><Planet id="saturn" /></span>
        <span className="t-moon float-slow"><Planet id="moon" /></span>
      </div>
      <div className="title-chase" aria-hidden="true">
        <span className="t-alien"><AlienShip /></span>
        <span className="t-rocket"><Rocket look={captain?.look ?? DEFAULT_LOOK} flame={1} /></span>
      </div>
      <div className="title-top">
        <span />
        <IconButton icon="gear" label="Settings" onClick={onSettings} />
      </div>
      <div className="title-center">
        <Logo />
        <p className="title-tag">An adventure across the solar system</p>
        <button className="btn huge go pulse" onClick={() => { sfx.select(); if (captain) void say(LINES.welcome); onPlay(); }}>
          <Icon name="play" size={34} /> Play
        </button>
        {captain && (
          <button className="title-who" onClick={() => { sfx.tap(); onSwitch(); }}>
            <span className="title-who-face"><CaptainArt look={captain.look} crop="head" helmet={false} /></span>
            <span>Captain {captain.name}</span>
            <span className="chip"><StarShape size={22} />{totalStars(captain)}</span>
            <span className="title-who-switch">Switch</span>
          </button>
        )}
      </div>
      <OfflineNote />
    </div>
  );
}

/** While the game is saving itself for offline play, say so; when it's done, say that once. */
function OfflineNote() {
  const o = useOffline();
  if (o.status === 'saving') {
    return (
      <div className="offline-note chip" role="status">
        <Icon name="download" size={20} />Saving for offline play… {o.percent}%
        <span className="offline-bar"><span style={{ width: `${o.percent}%` }} /></span>
      </div>
    );
  }
  if (o.status === 'ready' && o.justFinished) {
    return <div className="offline-note chip done" role="status"><Icon name="check" size={20} />Ready to play without internet!</div>;
  }
  return null;
}
