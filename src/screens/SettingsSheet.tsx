// Sound volumes, motion and switching captains.
import { sfx } from '../audio/sfx';
import { say } from '../audio/voice';
import { LINES } from '../content/lines';
import { useOffline } from '../offline';
import { setSettings, useSave, type Settings } from '../save';
import { Icon, type IconName } from '../ui/Icon';

export function SettingsSheet({ onClose, onSwitch }: { onClose: () => void; onSwitch: () => void }) {
  const s = useSave((d) => d.settings);
  const offline = useOffline();
  const slider = (key: 'music' | 'sfx' | 'voice', label: string, icon: IconName) => (
    <label className="setting">
      <span className="setting-label"><Icon name={icon} size={24} />{label}</span>
      <input type="range" min={0} max={1} step={0.05} value={s[key]} style={{ ['--v' as string]: `${s[key] * 100}%` }}
        onChange={(e) => setSettings({ [key]: Number(e.target.value) } as Partial<Settings>)}
        onPointerUp={() => { if (key === 'sfx') sfx.collect(); if (key === 'voice') void say(LINES.settings); }} />
    </label>
  );
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet panel settings" onClick={(e) => e.stopPropagation()}>
        <button className="icon-btn sheet-close" onClick={() => { sfx.back(); onClose(); }} aria-label="Close"><Icon name="close" size={26} /></button>
        <h2>Settings</h2>
        {slider('music', 'Music', 'music')}
        {slider('sfx', 'Sounds', 'sound')}
        {slider('voice', 'Voices', 'user')}
        <div className="setting">
          <span className="setting-label"><Icon name="sparkle" size={24} />Motion</span>
          <div className="seg">
            {(['auto', 'less', 'full'] as const).map((m) => (
              <button key={m} className={s.motion === m ? 'on' : ''} onClick={() => { sfx.tap(); setSettings({ motion: m }); }}>
                {m === 'auto' ? 'Auto' : m === 'less' ? 'Calm' : 'Full'}
              </button>
            ))}
          </div>
        </div>
        {offline.status !== 'unavailable' && (
          <div className="setting">
            <span className="setting-label"><Icon name={offline.status === 'ready' ? 'check' : 'download'} size={24} />Offline play</span>
            <span className={`offline-status ${offline.status}`}>
              {offline.status === 'ready' ? 'Saved on this device. Plays without internet.' : `Saving the game… ${offline.percent}%. Keep the internet on until it's done.`}
            </span>
          </div>
        )}
        <button className="btn blue" onClick={() => { sfx.tap(); onSwitch(); }}><Icon name="user" size={26} />Switch captain</button>
        <p className="credits">Voices: Kokoro · 3D art: Microsoft Fluent Emoji · Made with love for young explorers</p>
      </div>
    </div>
  );
}
