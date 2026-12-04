// The Space Chase cast and vehicles, drawn as layered vector art with soft gradients and glows:
// the rocket (with the captain in the window), Cosmo the robot, the Bloops (friendly water aliens
// from Europa), their bubble ship, the singing shell, the rover, the submarine and diamonds.
import { useId, type CSSProperties, type ReactNode } from 'react';
import type { CaptainLook } from '../save';
import { CaptainHead, shade } from './Captain';

export function useSvgId() {
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (n: string) => `${base}${n}`;
}

/** The captain's head clipped into a round window centered at (cx, cy). */
export function Porthole({ look, cx, cy, r, mood }: { look?: CaptainLook; cx: number; cy: number; r: number; mood?: 'happy' | 'cheer' | 'wow' | 'worried' }) {
  const id = useSvgId();
  const s = r / 46;
  return (
    <g>
      <defs>
        <clipPath id={id('c')}><circle cx={cx} cy={cy} r={r} /></clipPath>
        <radialGradient id={id('g')} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#d9f2ff" />
          <stop offset="100%" stopColor="#5aa9e6" />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="50%" stopColor="#b8c3d9" />
          <stop offset="100%" stopColor="#6b7894" />
        </linearGradient>
      </defs>
      <circle cx={cx} cy={cy} r={r * 1.22} fill={`url(#${id('rim')})`} />
      <circle cx={cx} cy={cy} r={r * 1.06} fill="#3a4766" />
      <circle cx={cx} cy={cy} r={r} fill={`url(#${id('g')})`} />
      {look && (
        <g clipPath={`url(#${id('c')})`}>
          <g transform={`translate(${cx - 100 * s} ${cy - 90 * s}) scale(${s})`}><CaptainHead look={look} mood={mood} /></g>
        </g>
      )}
      <path d={`M${cx - r * 0.62} ${cy - r * 0.35} A${r * 0.75} ${r * 0.75} 0 0 1 ${cx - r * 0.05} ${cy - r * 0.74}`} stroke="#fff" strokeWidth={r * 0.16} fill="none" strokeLinecap="round" opacity="0.75" />
    </g>
  );
}

/** Rocket exhaust: glow, flame and a white-hot core. Origin at the nozzle (x, y), pointing down. */
export function Flame({ x, y, w, len, className = 'fx-flame' }: { x: number; y: number; w: number; len: number; className?: string }) {
  const id = useSvgId();
  return (
    <g className={className} style={{ transformOrigin: `${x}px ${y}px` }}>
      <defs>
        <radialGradient id={id('glow')} cx="50%" cy="30%" r="60%">
          <stop offset="0%" stopColor="#ffd36b" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#ff6a1f" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('f')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff6c9" />
          <stop offset="35%" stopColor="#ffb52e" />
          <stop offset="100%" stopColor="#ff4d1f" stopOpacity="0" />
        </linearGradient>
      </defs>
      <ellipse cx={x} cy={y + len * 0.42} rx={w * 1.25} ry={len * 0.62} fill={`url(#${id('glow')})`} />
      <path d={`M${x - w / 2} ${y} Q${x - w * 0.35} ${y + len * 0.55} ${x} ${y + len} Q${x + w * 0.35} ${y + len * 0.55} ${x + w / 2} ${y} Z`} fill={`url(#${id('f')})`} />
      <path d={`M${x - w * 0.22} ${y} Q${x - w * 0.12} ${y + len * 0.3} ${x} ${y + len * 0.48} Q${x + w * 0.12} ${y + len * 0.3} ${x + w * 0.22} ${y} Z`} fill="#ffffff" opacity="0.9" />
    </g>
  );
}

/** The captain's rocket, nose up. `flame` 0–1 sets the exhaust. */
export function Rocket({ look, flame = 0, className, mood }: { look?: CaptainLook; flame?: number; className?: string; mood?: 'happy' | 'cheer' | 'wow' | 'worried' }) {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 100 170" width="100%" height="100%" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={id('body')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="45%" stopColor="#eef2f9" />
          <stop offset="80%" stopColor="#c3ccdd" />
          <stop offset="100%" stopColor="#8f9bb5" />
        </linearGradient>
        <linearGradient id={id('red')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ff7a7f" />
          <stop offset="55%" stopColor="#f0384a" />
          <stop offset="100%" stopColor="#a3162f" />
        </linearGradient>
        <linearGradient id={id('fin')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff6170" />
          <stop offset="100%" stopColor="#b51d36" />
        </linearGradient>
        <linearGradient id={id('noz')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#8892a8" />
          <stop offset="50%" stopColor="#4b5570" />
          <stop offset="100%" stopColor="#2a3147" />
        </linearGradient>
        <linearGradient id={id('band')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7fb6ff" />
          <stop offset="60%" stopColor="#3a7bf0" />
          <stop offset="100%" stopColor="#2152b3" />
        </linearGradient>
      </defs>
      {flame > 0 && <Flame x={50} y={128} w={20 + flame * 6} len={34 + flame * 50} />}
      <path d="M30 80 C18 92 8 108 7 132 L30 118 Z" fill={`url(#${id('fin')})`} />
      <path d="M70 80 C82 92 92 108 93 132 L70 118 Z" fill={`url(#${id('fin')})`} />
      <path d="M7 132 L30 118 L30 112 Z" fill="#7c1023" opacity="0.5" />
      <path d="M38 114 L62 114 L66 130 L34 130 Z" fill={`url(#${id('noz')})`} />
      <rect x="33" y="127" width="34" height="4" rx="2" fill="#2a3147" />
      <path d="M50 3 C74 22 80 62 75 116 L25 116 C20 62 26 22 50 3 Z" fill={`url(#${id('body')})`} />
      <path d="M50 3 C62 13 68 25 71 38 L29 38 C32 25 38 13 50 3 Z" fill={`url(#${id('red')})`} />
      <path d="M44 10 C40 16 36 24 34 34" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.55" fill="none" />
      <path d="M29 38 L71 38" stroke="#8f9bb5" strokeWidth="1.5" opacity="0.6" />
      <path d="M26 96 L74 96 L74.6 106 L25.4 106 Z" fill={`url(#${id('band')})`} />
      {[32, 41, 50, 59, 68].map((x) => <circle key={x} cx={x} cy={101} r="1.2" fill="#dbe8ff" opacity="0.8" />)}
      <path d="M30 46 C29 60 29 80 30 92" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity="0.65" fill="none" />
      <path d="M46 104 L54 104 L55 133 Q50 137 45 133 Z" fill={`url(#${id('fin')})`} />
      <Porthole look={look} cx={50} cy={66} r={14.5} mood={mood} />
    </svg>
  );
}

export type CosmoMood = 'happy' | 'worried' | 'sad' | 'cheer';

/** Cosmo, the little hovering robot copilot. */
export function Cosmo({ mood = 'happy', className }: { mood?: CosmoMood; className?: string }) {
  const id = useSvgId();
  const eye = '#6ff7ff';
  const eyes = mood === 'sad' ? (
    <g stroke={eye} strokeWidth="3.6" fill="none" strokeLinecap="round">
      <path d="M31 44 Q38 50 45 44" /><path d="M55 44 Q62 50 69 44" />
    </g>
  ) : mood === 'cheer' ? (
    <g stroke={eye} strokeWidth="4.2" fill="none" strokeLinecap="round">
      <path d="M31 46 Q38 37 45 46" /><path d="M55 46 Q62 37 69 46" />
    </g>
  ) : (
    <g>
      <rect x={mood === 'worried' ? 33 : 32} y={mood === 'worried' ? 37 : 35} width={mood === 'worried' ? 10 : 12} height={mood === 'worried' ? 13 : 16} rx="5" fill={eye} />
      <rect x={mood === 'worried' ? 57 : 56} y={mood === 'worried' ? 37 : 35} width={mood === 'worried' ? 10 : 12} height={mood === 'worried' ? 13 : 16} rx="5" fill={eye} />
      <circle cx="41" cy="39" r="2.2" fill="#fff" /><circle cx="65" cy="39" r="2.2" fill="#fff" />
      {mood === 'worried' && <g stroke={eye} strokeWidth="2.6" strokeLinecap="round"><path d="M30 30 L42 33" /><path d="M70 30 L58 33" /></g>}
    </g>
  );
  const mouth = mood === 'cheer' ? <path d="M40 54 Q50 64 60 54 Z" fill={eye} />
    : mood === 'sad' || mood === 'worried' ? <path d="M42 59 Q50 54 58 59" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" />
      : <path d="M41 55 Q50 62 59 55" stroke={eye} strokeWidth="3" fill="none" strokeLinecap="round" />;
  const armUp = mood === 'cheer';
  return (
    <svg viewBox="0 0 100 130" width="100%" height="100%" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={id('shell')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#e3e9f4" />
          <stop offset="100%" stopColor="#a5b1c9" />
        </linearGradient>
        <linearGradient id={id('blue')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#6aa8ff" />
          <stop offset="100%" stopColor="#2449b8" />
        </linearGradient>
        <radialGradient id={id('screen')} cx="40%" cy="30%" r="80%">
          <stop offset="0%" stopColor="#24385e" />
          <stop offset="100%" stopColor="#0b1328" />
        </radialGradient>
        <radialGradient id={id('jet')} cx="50%" cy="20%" r="70%">
          <stop offset="0%" stopColor="#bff9ff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#3cc9ff" stopOpacity="0" />
        </radialGradient>
        <filter id={id('glow')} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" /></filter>
      </defs>
      <ellipse cx="50" cy="124" rx="14" ry="12" fill={`url(#${id('jet')})`} className="fx-hover" />
      <path d="M50 18 L50 7" stroke="#8a97b3" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="6" r="7" fill="#ff5d73" opacity="0.5" filter={`url(#${id('glow')})`} className="fx-blink" />
      <circle cx="50" cy="6" r="4.6" fill="#ff7a8b" className="fx-blink" />
      <circle cx="48.5" cy="4.5" r="1.5" fill="#fff" />
      <rect x="5" y="32" width="13" height="24" rx="6" fill={`url(#${id('blue')})`} />
      <rect x="82" y="32" width="13" height="24" rx="6" fill={`url(#${id('blue')})`} />
      <rect x="13" y="15" width="74" height="60" rx="24" fill={`url(#${id('shell')})`} />
      <path d="M22 26 Q30 18 46 18" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.9" />
      <rect x="21" y="25" width="58" height="41" rx="15" fill={`url(#${id('screen')})`} />
      <g filter={`url(#${id('glow')})`} opacity="0.75">{eyes}{mouth}</g>
      <g className="fx-blink-eyes">{eyes}</g>
      {mouth}
      <path d="M27 31 Q34 27 44 27" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" fill="none" opacity="0.25" />
      <rect x="43" y="73" width="14" height="6" rx="2" fill="#7f8aa6" />
      <g strokeLinecap="round" fill="none">
        <path d={armUp ? 'M28 88 Q14 78 12 62' : 'M28 90 Q14 94 13 104'} stroke="#8592ad" strokeWidth="8" />
        <path d={armUp ? 'M72 88 Q86 78 88 62' : 'M72 90 Q86 94 87 104'} stroke="#8592ad" strokeWidth="8" />
        <path d={armUp ? 'M28 88 Q14 78 12 62' : 'M28 90 Q14 94 13 104'} stroke="#e8edf6" strokeWidth="4.5" />
        <path d={armUp ? 'M72 88 Q86 78 88 62' : 'M72 90 Q86 94 87 104'} stroke="#e8edf6" strokeWidth="4.5" />
      </g>
      <circle cx={armUp ? 12 : 13} cy={armUp ? 60 : 106} r="6" fill={`url(#${id('blue')})`} />
      <circle cx={armUp ? 88 : 87} cy={armUp ? 60 : 106} r="6" fill={`url(#${id('blue')})`} />
      <rect x="26" y="78" width="48" height="36" rx="15" fill={`url(#${id('blue')})`} />
      <path d="M32 84 Q40 80 52 80" stroke="#bcd6ff" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.7" />
      <circle cx="50" cy="96" r="8" fill="#16234a" />
      <circle cx="50" cy="96" r="5.5" fill="#ffd34d" className="fx-pulse" />
      <ellipse cx="50" cy="116" rx="15" ry="5" fill="#7f8aa6" />
      <ellipse cx="50" cy="115" rx="10" ry="2.5" fill="#bff9ff" opacity="0.8" />
    </svg>
  );
}

export type BloopKind = 'zib' | 'pip' | 'purple' | 'gold';
const BLOOP_COLORS: Record<BloopKind, [string, string, string]> = {
  zib: ['#7ff5e3', '#22c3b0', '#0b7f7a'],
  pip: ['#ffd0ea', '#ff8cc6', '#c94a8f'],
  purple: ['#dccbff', '#a787ff', '#6544c9'],
  gold: ['#fff0a8', '#ffcf3f', '#c98a0c'],
};

/** A Bloop: a friendly, glowing jelly alien from Europa's ocean. */
export function Bloop({ kind = 'zib', cheer, className }: { kind?: BloopKind; cheer?: boolean; className?: string }) {
  const id = useSvgId();
  const [light, body, dark] = BLOOP_COLORS[kind];
  return (
    <svg viewBox="0 0 100 108" width="100%" height="100%" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <radialGradient id={id('b')} cx="45%" cy="30%" r="75%">
          <stop offset="0%" stopColor={light} />
          <stop offset="60%" stopColor={body} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
        <radialGradient id={id('aura')} cx="50%" cy="55%" r="50%">
          <stop offset="40%" stopColor={body} stopOpacity="0.45" />
          <stop offset="100%" stopColor={body} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('bulb')} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fffbe0" />
          <stop offset="60%" stopColor="#ffe066" />
          <stop offset="100%" stopColor="#ffb703" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="50" cy="58" rx="56" ry="50" fill={`url(#${id('aura')})`} className="fx-pulse-soft" />
      <path d="M50 18 Q52 6 64 4" stroke={dark} strokeWidth="3" fill="none" strokeLinecap="round" />
      <circle cx="65" cy="4" r="9" fill={`url(#${id('bulb')})`} className="fx-pulse" />
      <path d="M13 54 Q-4 40 2 70 Q8 63 15 63 Z" fill={dark} opacity="0.85" />
      <path d="M87 54 Q104 40 98 70 Q92 63 85 63 Z" fill={dark} opacity="0.85" />
      <g fill={body} className="fx-wiggle">
        <path d="M28 88 Q26 104 34 100 Q36 94 38 90 Z" />
        <path d="M44 92 Q44 108 52 104 Q52 96 54 92 Z" />
        <path d="M62 90 Q66 104 72 98 Q70 92 70 88 Z" />
      </g>
      <path d="M50 16 C80 16 92 40 90 62 C88 86 72 96 50 96 C28 96 12 86 10 62 C8 40 20 16 50 16 Z" fill={`url(#${id('b')})`} />
      <path d="M26 34 Q36 22 52 22" stroke="#fff" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.55" />
      <g fill={light} opacity="0.7">
        <circle cx="22" cy="70" r="3" /><circle cx="80" cy="72" r="2.5" /><circle cx="74" cy="84" r="2" /><circle cx="30" cy="84" r="2" />
      </g>
      <ellipse cx="36" cy="50" rx="11" ry="12" fill="#ffffff" />
      <ellipse cx="64" cy="50" rx="11" ry="12" fill="#ffffff" />
      <g className="fx-blink-eyes">
        <ellipse cx="38" cy="52" rx="6.5" ry="7.5" fill="#1b1e3d" />
        <ellipse cx="66" cy="52" rx="6.5" ry="7.5" fill="#1b1e3d" />
        <circle cx="40.5" cy="48.5" r="2.6" fill="#fff" /><circle cx="68.5" cy="48.5" r="2.6" fill="#fff" />
      </g>
      <ellipse cx="22" cy="64" rx="6" ry="3.5" fill="#ff7fa8" opacity="0.5" />
      <ellipse cx="78" cy="64" rx="6" ry="3.5" fill="#ff7fa8" opacity="0.5" />
      {cheer
        ? <path d="M40 66 Q50 82 60 66 Z" fill="#6b1d3e" />
        : <path d="M42 68 Q50 75 58 68" stroke="#1b1e3d" strokeWidth="3" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

/** The Bloops' bubble ship: a saucer with a dome full of water (a clue!). */
export function AlienShip({ className }: { className?: string }) {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 160 124" width="100%" height="100%" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={id('water')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b9fbff" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#1aa0e6" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id={id('hull')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d9ccff" />
          <stop offset="45%" stopColor="#9b7bff" />
          <stop offset="100%" stopColor="#4b2fa8" />
        </linearGradient>
        <linearGradient id={id('top')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#efe8ff" />
          <stop offset="100%" stopColor="#b9a4ff" />
        </linearGradient>
        <radialGradient id={id('beam')} cx="50%" cy="0%" r="100%">
          <stop offset="0%" stopColor="#a5f3ff" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#a5f3ff" stopOpacity="0" />
        </radialGradient>
        <clipPath id={id('d')}><path d="M34 76 A46 52 0 0 1 126 76 Z" /></clipPath>
      </defs>
      <ellipse cx="80" cy="104" rx="40" ry="18" fill={`url(#${id('beam')})`} className="fx-pulse-soft" />
      <path d="M18 80 L-2 64 L2 94 Z" fill="#7a5cf0" />
      <path d="M142 80 L162 64 L158 94 Z" fill="#7a5cf0" />
      <path d="M34 76 A46 52 0 0 1 126 76 Z" fill={`url(#${id('water')})`} />
      <g clipPath={`url(#${id('d')})`}>
        <g transform="translate(58 32) scale(0.44)"><Bloop kind="zib" /></g>
        <g className="fx-bubbles" fill="#fff" opacity="0.8"><circle cx="48" cy="66" r="3" /><circle cx="110" cy="60" r="4" /><circle cx="102" cy="42" r="2.5" /><circle cx="56" cy="46" r="2" /></g>
        <rect x="30" y="40" width="100" height="6" fill="#ffffff" opacity="0.18" />
      </g>
      <path d="M48 44 Q58 31 74 29" stroke="#fff" strokeWidth="4.5" fill="none" strokeLinecap="round" opacity="0.85" />
      <ellipse cx="80" cy="84" rx="72" ry="20" fill={`url(#${id('hull')})`} />
      <ellipse cx="80" cy="78" rx="62" ry="10" fill={`url(#${id('top')})`} />
      <path d="M24 80 Q80 92 136 80" stroke="#ffffff" strokeWidth="1.5" opacity="0.4" fill="none" />
      <g className="fx-lights">
        {['#ffe14d', '#3ef0a5', '#ff7ab8', '#4cc9ff', '#ffe14d'].map((c, i) => (
          <g key={i} style={{ animationDelay: `${i * 0.15}s` }}>
            <circle cx={36 + i * 22} cy={91} r="7" fill={c} opacity="0.35" />
            <circle cx={36 + i * 22} cy={91} r="4.2" fill={c} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** A music note shape (no font needed). */
export function Note({ x, y, s = 1, fill, double, style }: { x: number; y: number; s?: number; fill: string; double?: boolean; style?: CSSProperties }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill} style={style}>
      <ellipse cx="0" cy="14" rx="5.5" ry="4.2" transform="rotate(-20 0 14)" />
      <rect x="4" y="-4" width="2.2" height="18" />
      {double ? <><ellipse cx="14" cy="11" rx="5.5" ry="4.2" transform="rotate(-20 14 11)" /><rect x="18" y="-7" width="2.2" height="18" /><path d="M4 -4 L20 -7 L20 -2 L4 1 Z" /></>
        : <path d="M6 -4 Q14 0 12 8 Q12 2 6 1 Z" />}
    </g>
  );
}

/** Pip's singing seashell. */
export function Shell({ singing, className }: { singing?: boolean; className?: string }) {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={id('s')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff0f8" />
          <stop offset="45%" stopColor="#ffb6dc" />
          <stop offset="100%" stopColor="#a66bff" />
        </linearGradient>
        <radialGradient id={id('g')}><stop offset="30%" stopColor="#ffc8ea" stopOpacity="0.85" /><stop offset="100%" stopColor="#ffc8ea" stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="52" cy="52" r="54" fill={`url(#${id('g')})`} className="fx-pulse-soft" />
      <path d="M18 72 C10 42 38 14 66 20 C88 25 94 50 82 66 C72 80 44 88 18 72 Z" fill={`url(#${id('s')})`} />
      <path d="M66 28 C82 34 82 56 66 60 C55 63 49 53 56 47 C60 43 67 46 64 52" stroke="#8a3fd1" strokeWidth="2.6" fill="none" strokeLinecap="round" opacity="0.7" />
      <g stroke="#ffffff" strokeWidth="2.4" opacity="0.55" strokeLinecap="round">
        <path d="M28 72 L48 52" /><path d="M40 78 L54 58" /><path d="M22 60 L44 46" /><path d="M30 44 L50 40" />
      </g>
      <path d="M18 72 Q30 90 54 84 Q40 82 18 72 Z" fill="#ffe3f2" />
      <path d="M30 30 Q40 22 52 22" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.8" />
      {singing && (
        <g className="fx-notes">
          <Note x={82} y={6} fill="#b47bff" />
          <Note x={6} y={12} s={0.85} fill="#ff7ab8" double style={{ animationDelay: '0.5s' }} />
          <Note x={90} y={40} s={0.7} fill="#4cc9ff" style={{ animationDelay: '1s' }} />
        </g>
      )}
    </svg>
  );
}

/** Top-down rover, pointing up, with the captain in the cab. */
export function RoverTop({ look, className }: { look?: CaptainLook; className?: string }) {
  const id = useSvgId();
  const suit = look?.suit ?? '#ff7a3d';
  return (
    <svg viewBox="0 0 100 120" width="100%" height="100%" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={id('body')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#dfe5f0" />
          <stop offset="100%" stopColor="#9aa6bf" />
        </linearGradient>
        <linearGradient id={id('solar')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4f8dff" />
          <stop offset="100%" stopColor="#13307a" />
        </linearGradient>
      </defs>
      <ellipse cx="52" cy="66" rx="50" ry="56" fill="#000" opacity="0.18" />
      {[16, 52, 88].map((y) => (
        <g key={y}>
          {[2, 82].map((x) => (
            <g key={x}>
              <rect x={x} y={y - 3} width="16" height="25" rx="5" fill="#2b3347" />
              {[0, 1, 2, 3, 4].map((k) => <rect key={k} x={x + 1.5} y={y - 1 + k * 4.8} width="13" height="2" rx="1" fill="#59637d" />)}
            </g>
          ))}
        </g>
      ))}
      <rect x="15" y="12" width="70" height="98" rx="16" fill={`url(#${id('body')})`} />
      <rect x="15" y="12" width="70" height="8" rx="4" fill={suit} />
      <rect x="23" y="50" width="54" height="52" rx="6" fill={`url(#${id('solar')})`} />
      <g stroke="#8fb6ff" strokeWidth="1.2" opacity="0.6"><path d="M41 50 V102" /><path d="M59 50 V102" /><path d="M23 67 H77" /><path d="M23 84 H77" /></g>
      <path d="M26 54 L44 54 L30 98 L26 98 Z" fill="#fff" opacity="0.12" />
      <Porthole look={look} cx={50} cy={31} r={12} />
      <path d="M78 22 L88 10" stroke="#6b7894" strokeWidth="2.5" />
      <circle cx="89" cy="9" r="5" fill="#ffd34d" className="fx-blink" />
    </svg>
  );
}

/** A little yellow submarine facing right, with a headlight. */
export function Sub({ look, className, light = true }: { look?: CaptainLook; className?: string; light?: boolean }) {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 150 100" width="100%" height="100%" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={id('hull')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff1a6" />
          <stop offset="45%" stopColor="#ffd23f" />
          <stop offset="100%" stopColor="#d68f00" />
        </linearGradient>
        <linearGradient id={id('beam')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fffbd6" stopOpacity="0.7" />
          <stop offset="100%" stopColor="#fffbd6" stopOpacity="0" />
        </linearGradient>
      </defs>
      {light && <path d="M132 52 L300 14 L300 92 Z" fill={`url(#${id('beam')})`} className="fx-pulse-soft" />}
      <g className="fx-prop" style={{ transformOrigin: '12px 54px' }}>
        <ellipse cx="12" cy="41" rx="6" ry="13" fill="#9aa6bf" /><ellipse cx="12" cy="67" rx="6" ry="13" fill="#6b7894" />
      </g>
      <rect x="12" y="51" width="14" height="6" rx="3" fill="#6b7894" />
      <path d="M32 34 L18 18 L38 26 Z" fill="#f59e0b" />
      <path d="M32 74 L18 90 L38 82 Z" fill="#d97706" />
      <rect x="62" y="12" width="32" height="22" rx="9" fill={`url(#${id('hull')})`} />
      <path d="M80 12 L80 1 L92 1" stroke="#9aa6bf" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="76" cy="56" rx="57" ry="31" fill={`url(#${id('hull')})`} />
      <path d="M34 42 Q60 30 104 34" stroke="#fffbe0" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.8" />
      {[42, 58].map((x) => <circle key={x} cx={x} cy={60} r="5.5" fill="#7cc6ff" stroke="#b87a00" strokeWidth="2.5" />)}
      <Porthole look={look} cx={104} cy={55} r={15} />
      <circle cx="132" cy="52" r="5" fill="#fffbe0" />
      <circle cx="132" cy="52" r="9" fill="#fffbe0" opacity="0.35" />
    </svg>
  );
}

/** A sparkly faceted gem. */
export function Diamond({ className, color = '#8ef3ff' }: { className?: string; color?: string }) {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 60 60" width="100%" height="100%" className={className} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <radialGradient id={id('g')}><stop offset="0%" stopColor={color} stopOpacity="0.55" /><stop offset="100%" stopColor={color} stopOpacity="0" /></radialGradient>
      </defs>
      <circle cx="30" cy="30" r="30" fill={`url(#${id('g')})`} />
      <path d="M12 22 L22 8 L38 8 L48 22 L30 54 Z" fill={color} />
      <path d="M12 22 L22 8 L26 22 Z" fill="#ffffff" opacity="0.75" />
      <path d="M26 22 L22 8 L38 8 L34 22 Z" fill="#ffffff" opacity="0.45" />
      <path d="M34 22 L38 8 L48 22 Z" fill={shade(color, -0.15)} />
      <path d="M12 22 L26 22 L30 54 Z" fill={shade(color, 0.25)} />
      <path d="M26 22 L34 22 L30 54 Z" fill={shade(color, 0.05)} />
      <path d="M34 22 L48 22 L30 54 Z" fill={shade(color, -0.3)} />
      <path d="M44 1 L46 7 L52 9 L46 11 L44 17 L42 11 L36 9 L42 7 Z" fill="#fff" className="fx-twinkle" />
    </svg>
  );
}

/** A lumpy space rock with soft shading. */
export function Rock({ className, tint = '#8a7d6e', seed = 0 }: { className?: string; tint?: string; seed?: number }) {
  const id = useSvgId();
  const shapes = [
    'M18 22 L50 6 L82 16 L96 48 L80 82 L40 88 L8 64 Z',
    'M12 30 L36 8 L74 10 L94 38 L88 74 L54 92 L16 78 Z',
    'M20 16 L62 8 L92 30 L90 70 L60 90 L22 84 L6 46 Z',
  ];
  return (
    <svg viewBox="0 0 100 96" width="100%" height="100%" className={className} aria-hidden="true">
      <defs>
        <radialGradient id={id('r')} cx="35%" cy="30%" r="80%">
          <stop offset="0%" stopColor={shade(tint, 0.35)} />
          <stop offset="60%" stopColor={tint} />
          <stop offset="100%" stopColor={shade(tint, -0.45)} />
        </radialGradient>
      </defs>
      <path d={shapes[seed % shapes.length]} fill={`url(#${id('r')})`} strokeLinejoin="round" stroke={shade(tint, -0.5)} strokeOpacity="0.35" strokeWidth="2" />
      <g fill={shade(tint, -0.3)} opacity="0.7">
        <ellipse cx="40" cy="38" rx="9" ry="7" /><ellipse cx="66" cy="60" rx="7" ry="5.5" /><ellipse cx="32" cy="66" rx="5" ry="4" />
      </g>
      <g stroke={shade(tint, 0.45)} strokeWidth="2" fill="none" opacity="0.6">
        <path d="M33 33 A9 7 0 0 1 48 34" />
        <path d="M60 56 A7 5.5 0 0 1 72 57" />
      </g>
    </svg>
  );
}

/** Wraps any art with a soft glow behind it. */
export function Glow({ color, children }: { color: string; children: ReactNode }) {
  return <span className="glow-wrap" style={{ ['--glow' as string]: color }}>{children}</span>;
}
