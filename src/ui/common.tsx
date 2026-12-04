// Small pieces shared by the screens.
import { useEffect, useState, type ReactNode } from 'react';
import { sfx } from '../audio/sfx';
import { onTalking, say, type LineSpec, type Who } from '../audio/voice';
import { Icon, type IconName } from './Icon';

/** Says lines when the screen opens (after a short pause so the screen can settle). */
export function useSayOnOpen(lines: LineSpec | LineSpec[] | null, who: Who = 'narrator', delay = 350) {
  const key = JSON.stringify(lines);
  useEffect(() => {
    if (!lines) return;
    const t = setTimeout(() => void say(lines, who), delay);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, who, delay]);
}

/** True while any line is being spoken. */
export function useTalking() {
  const [on, setOn] = useState(false);
  useEffect(() => onTalking(setOn), []);
  return on;
}

/** A round "say it again" button. */
export function SayButton({ lines, who = 'narrator', light }: { lines: LineSpec | LineSpec[]; who?: Who; light?: boolean }) {
  const talking = useTalking();
  return (
    <button className={`icon-btn ${light ? 'light' : ''} ${talking ? 'talking' : ''}`} aria-label="Say it again"
      onClick={(e) => { e.stopPropagation(); sfx.tap(); void say(lines, who); }}>
      <Icon name="sound" size={28} />
    </button>
  );
}

export function IconButton({ icon, label, onClick, light, className = '' }: { icon: IconName; label: string; onClick: () => void; light?: boolean; className?: string }) {
  return (
    <button className={`icon-btn ${light ? 'light' : ''} ${className}`} aria-label={label} onClick={(e) => { e.stopPropagation(); sfx.tap(); onClick(); }}>
      <Icon name={icon} size={28} />
    </button>
  );
}

export function TopBar({ title, onBack, backIcon = 'back', right }: { title?: ReactNode; onBack?: () => void; backIcon?: IconName; right?: ReactNode }) {
  return (
    <div className="topbar">
      {onBack ? <IconButton icon={backIcon} label="Back" onClick={() => { sfx.back(); onBack(); }} /> : <span className="spacer" />}
      <h1>{title}</h1>
      {right ?? <span className="spacer" />}
    </div>
  );
}
