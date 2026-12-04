// The player's character: a kid astronaut in a bubble helmet. Skin, hair and suit color are chosen
// when the captain is created. Drawn as layered vector shapes with soft shading (no outlines).
import { useId } from 'react';
import type { CaptainLook, HairStyle } from '../save';

export type CaptainMood = 'happy' | 'cheer' | 'worried' | 'wow' | 'sad';
export type CaptainPose = 'stand' | 'wave' | 'cheer';

export const SKIN_TONES = ['#f9d9c4', '#f0c19c', '#dca174', '#bd7f52', '#8f5b3a', '#5f3b26'];
export const HAIR_COLORS = ['#2a1a12', '#5b3521', '#9c5a26', '#e3b45e', '#d9622b', '#8b5cf6', '#2f7cf6'];
export const SUIT_COLORS = ['#ff7a3d', '#3b82f6', '#22c55e', '#ec4899', '#a855f7', '#facc15', '#ef4444'];
export const HAIR_STYLES: HairStyle[] = ['short', 'curly', 'long', 'puffs', 'spiky', 'braids'];

/** Lighten (t > 0) or darken (t < 0) a #rrggbb color. */
export function shade(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => Math.round(t >= 0 ? c + (255 - c) * t : c * (1 + t)));
  return `#${ch.map((c) => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('')}`;
}

function useIds() {
  const base = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (n: string) => `${base}${n}`;
}

/** Hair drawn behind the head (long hair, braids, puffs). */
function HairBack({ style, color }: { style: HairStyle; color: string }) {
  const dark = shade(color, -0.25);
  switch (style) {
    case 'long':
      return <path d="M54 76 C50 40 150 40 146 76 L150 128 C140 138 122 134 118 120 L82 120 C78 134 60 138 50 128 Z" fill={dark} />;
    case 'braids':
      return (
        <g fill={dark}>
          {[0, 1, 2, 3].map((i) => <ellipse key={`l${i}`} cx={58 - i * 1.5} cy={104 + i * 11} rx="9" ry="7" />)}
          {[0, 1, 2, 3].map((i) => <ellipse key={`r${i}`} cx={142 + i * 1.5} cy={104 + i * 11} rx="9" ry="7" />)}
          <circle cx="54" cy="150" r="5" fill="#ff6fa3" /><circle cx="146" cy="150" r="5" fill="#ff6fa3" />
        </g>
      );
    case 'puffs':
      return (
        <g fill={color}>
          <circle cx="58" cy="46" r="19" /><circle cx="142" cy="46" r="19" />
          <circle cx="52" cy="40" r="7" fill={shade(color, 0.18)} opacity="0.6" /><circle cx="136" cy="40" r="7" fill={shade(color, 0.18)} opacity="0.6" />
        </g>
      );
    default:
      return null;
  }
}

/** Hair drawn over the top of the head. */
function HairFront({ style, color }: { style: HairStyle; color: string }) {
  const hi = shade(color, 0.22);
  switch (style) {
    case 'short':
      return (
        <g>
          <path d="M57 82 C52 44 86 32 104 34 C130 36 150 52 143 84 C138 72 128 62 114 60 C104 68 86 66 76 60 C66 64 60 72 57 82 Z" fill={color} />
          <path d="M80 44 C92 38 112 38 122 44" stroke={hi} strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.55" />
        </g>
      );
    case 'curly':
      return (
        <g fill={color}>
          {[[62, 70, 13], [70, 52, 14], [86, 42, 14], [104, 38, 15], [122, 42, 14], [136, 54, 14], [142, 72, 12], [96, 52, 12], [114, 54, 12], [78, 58, 11]]
            .map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />)}
          {[[84, 38], [106, 33], [126, 40]].map(([x, y], i) => <circle key={`h${i}`} cx={x} cy={y} r="4" fill={hi} opacity="0.55" />)}
        </g>
      );
    case 'long':
      return (
        <g>
          <path d="M56 90 C48 44 84 32 102 33 C128 34 154 50 144 92 C140 74 130 62 116 58 C110 66 98 70 88 70 C76 70 64 74 56 90 Z" fill={color} />
          <path d="M84 42 C96 37 112 37 124 43" stroke={hi} strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.55" />
        </g>
      );
    case 'puffs':
      return (
        <g>
          <path d="M58 78 C54 46 84 36 102 36 C124 36 148 48 142 80 C134 66 120 58 102 58 C84 58 66 64 58 78 Z" fill={color} />
          <path d="M70 52 L80 64 M92 46 L96 60 M114 46 L110 60" stroke={shade(color, -0.2)} strokeWidth="2.5" strokeLinecap="round" opacity="0.5" />
        </g>
      );
    case 'spiky':
      return (
        <g>
          <path d="M56 84 L52 56 L66 62 L68 38 L82 52 L92 30 L102 48 L116 28 L120 50 L136 36 L134 60 L150 56 L144 84 C136 70 122 62 102 62 C82 62 64 70 56 84 Z" fill={color} />
          <path d="M92 34 L98 48 M116 32 L118 48" stroke={hi} strokeWidth="3" strokeLinecap="round" opacity="0.6" />
        </g>
      );
    case 'braids':
      return (
        <g>
          <path d="M57 84 C52 46 84 34 102 34 C126 34 150 48 143 84 C138 70 124 60 102 60 L100 40 L98 60 C80 60 64 70 57 84 Z" fill={color} />
          <path d="M80 44 C88 40 94 40 98 42 M106 42 C112 40 120 40 126 44" stroke={hi} strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.55" />
        </g>
      );
  }
}

function Face({ mood, skin }: { mood: CaptainMood; skin: string }) {
  const ink = '#2b1d33';
  const blush = shade(skin, -0.08);
  const eyeRy = mood === 'wow' ? 10 : mood === 'cheer' ? 8 : 9;
  const brows = mood === 'worried' || mood === 'sad'
    ? <g stroke={ink} strokeWidth="3.4" strokeLinecap="round" opacity="0.8"><path d="M74 72 L88 68" /><path d="M126 72 L112 68" /></g>
    : <g stroke={ink} strokeWidth="3.4" strokeLinecap="round" opacity="0.75"><path d="M74 69 Q81 64 89 67" /><path d="M126 69 Q119 64 111 67" /></g>;
  let mouth;
  switch (mood) {
    case 'cheer':
      mouth = (
        <g>
          <path d="M86 104 Q100 124 114 104 Z" fill="#7a1f35" />
          <path d="M91 112 Q100 120 109 112 Q100 116 91 112 Z" fill="#ff8aa1" />
          <path d="M86 104 Q100 106 114 104" stroke="#fff" strokeWidth="2.5" />
        </g>
      );
      break;
    case 'wow':
      mouth = <ellipse cx="100" cy="109" rx="7" ry="9" fill="#7a1f35" />;
      break;
    case 'worried':
      mouth = <path d="M90 110 Q100 104 110 110" stroke={ink} strokeWidth="3.4" fill="none" strokeLinecap="round" />;
      break;
    case 'sad':
      mouth = <path d="M89 112 Q100 103 111 112" stroke={ink} strokeWidth="3.4" fill="none" strokeLinecap="round" />;
      break;
    default:
      mouth = <path d="M87 104 Q100 117 113 104" stroke={ink} strokeWidth="3.6" fill="none" strokeLinecap="round" />;
  }
  return (
    <g>
      {brows}
      <g className="cap-blink">
        {mood === 'cheer' ? (
          <g stroke={ink} strokeWidth="4" fill="none" strokeLinecap="round">
            <path d="M74 88 Q81 79 88 88" /><path d="M112 88 Q119 79 126 88" />
          </g>
        ) : (
          <g>
            <ellipse cx="81" cy="87" rx="7.5" ry={eyeRy} fill={ink} />
            <ellipse cx="119" cy="87" rx="7.5" ry={eyeRy} fill={ink} />
            <circle cx="84" cy="83" r="3" fill="#fff" /><circle cx="122" cy="83" r="3" fill="#fff" />
            <circle cx="79" cy="91" r="1.5" fill="#fff" opacity="0.8" /><circle cx="117" cy="91" r="1.5" fill="#fff" opacity="0.8" />
          </g>
        )}
      </g>
      <ellipse cx="70" cy="101" rx="8" ry="5" fill="#ff7f8e" opacity="0.32" />
      <ellipse cx="130" cy="101" rx="8" ry="5" fill="#ff7f8e" opacity="0.32" />
      <path d="M97 96 Q100 99 103 96" stroke={blush} strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {mouth}
    </g>
  );
}

/** The head with hair and face, centered at (100, 84) in a 200-wide space. */
export function CaptainHead({ look, mood = 'happy' }: { look: CaptainLook; mood?: CaptainMood }) {
  const id = useIds();
  return (
    <g>
      <defs>
        <radialGradient id={id('skin')} cx="42%" cy="38%" r="70%">
          <stop offset="0%" stopColor={shade(look.skin, 0.12)} />
          <stop offset="75%" stopColor={look.skin} />
          <stop offset="100%" stopColor={shade(look.skin, -0.18)} />
        </radialGradient>
      </defs>
      <HairBack style={look.hair} color={look.hairColor} />
      <ellipse cx="56" cy="92" rx="8" ry="10" fill={shade(look.skin, -0.1)} />
      <ellipse cx="144" cy="92" rx="8" ry="10" fill={shade(look.skin, -0.1)} />
      <ellipse cx="100" cy="88" rx="44" ry="42" fill={`url(#${id('skin')})`} />
      <Face mood={mood} skin={look.skin} />
      <HairFront style={look.hair} color={look.hairColor} />
    </g>
  );
}

/** Full captain. `crop` picks the whole body, the head and shoulders, or just the helmet. */
export function CaptainArt({ look, mood = 'happy', pose = 'stand', crop = 'full', className, helmet = true }: {
  look: CaptainLook;
  mood?: CaptainMood;
  pose?: CaptainPose;
  crop?: 'full' | 'bust' | 'head';
  className?: string;
  helmet?: boolean;
}) {
  const id = useIds();
  const suit = look.suit;
  const suitDark = shade(suit, -0.28);
  const view = crop === 'head' ? '28 6 144 144' : crop === 'bust' ? '10 2 180 190' : '0 0 200 262';
  const armL = pose === 'cheer' ? 'M58 168 Q36 148 34 120' : 'M58 168 Q40 186 44 212';
  const armR = pose === 'cheer' || pose === 'wave' ? 'M142 168 Q164 148 166 120' : 'M142 168 Q160 186 156 212';
  const handL = pose === 'cheer' ? [34, 116] : [44, 214];
  const handR = pose === 'cheer' || pose === 'wave' ? [166, 116] : [156, 214];
  return (
    <svg viewBox={view} width="100%" height="100%" className={`cap ${className ?? ''}`} style={{ overflow: 'visible' }} aria-hidden="true">
      <defs>
        <linearGradient id={id('suit')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#c9d3e6" />
          <stop offset="35%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#eef2fa" />
          <stop offset="100%" stopColor="#aab6cf" />
        </linearGradient>
        <linearGradient id={id('acc')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={shade(suit, 0.18)} />
          <stop offset="100%" stopColor={suitDark} />
        </linearGradient>
        <radialGradient id={id('glass')} cx="38%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="55%" stopColor="#bfe7ff" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#5fb2ff" stopOpacity="0.38" />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#9aa8c4" />
        </linearGradient>
        <clipPath id={id('helm')}><circle cx="100" cy="86" r="66" /></clipPath>
      </defs>

      {crop === 'full' && <ellipse cx="100" cy="256" rx="54" ry="6" fill="#000" opacity="0.18" />}
      {/* Backpack */}
      <rect x="52" y="134" width="96" height="74" rx="20" fill={`url(#${id('acc')})`} />
      <rect x="60" y="140" width="80" height="10" rx="5" fill={shade(suit, 0.3)} opacity="0.5" />
      {/* Legs and boots */}
      {crop === 'full' && (
        <g>
          <path d="M72 206 L70 236 Q70 244 80 244 L92 244 L94 206 Z" fill={`url(#${id('suit')})`} />
          <path d="M128 206 L130 236 Q130 244 120 244 L108 244 L106 206 Z" fill={`url(#${id('suit')})`} />
          <path d="M64 236 Q64 252 74 254 L96 254 Q100 254 98 242 L94 234 L68 234 Z" fill={`url(#${id('acc')})`} />
          <path d="M136 236 Q136 252 126 254 L104 254 Q100 254 102 242 L106 234 L132 234 Z" fill={`url(#${id('acc')})`} />
          <path d="M70 240 L94 240 M130 240 L106 240" stroke="#fff" strokeWidth="2" opacity="0.35" />
        </g>
      )}
      {/* Arms */}
      <g strokeLinecap="round" fill="none">
        <path d={armL} stroke="#aab6cf" strokeWidth="25" />
        <path d={armR} stroke="#aab6cf" strokeWidth="25" />
        <path d={armL} stroke="#eef2fa" strokeWidth="19" />
        <path d={armR} stroke="#eef2fa" strokeWidth="19" />
      </g>
      <circle cx={handL[0]} cy={handL[1]} r="13" fill={`url(#${id('acc')})`} />
      <circle cx={handR[0]} cy={handR[1]} r="13" fill={`url(#${id('acc')})`} className={pose === 'wave' ? 'cap-wave' : undefined} />
      {/* Body */}
      <path d="M56 156 Q56 136 80 134 L120 134 Q144 136 144 156 L146 202 Q146 214 132 214 L68 214 Q54 214 54 202 Z" fill={`url(#${id('suit')})`} />
      <path d="M54 192 L146 192 L146 202 Q146 214 132 214 L68 214 Q54 214 54 202 Z" fill={`url(#${id('acc')})`} />
      <rect x="92" y="190" width="16" height="12" rx="3" fill="#ffd34d" />
      {/* Chest panel */}
      <rect x="80" y="150" width="40" height="28" rx="7" fill="#2c3556" />
      <circle cx="90" cy="160" r="4" fill="#3ee08f" className="cap-led" />
      <circle cx="101" cy="160" r="4" fill="#ffd34d" />
      <circle cx="112" cy="160" r="4" fill="#ff5d73" className="cap-led" style={{ animationDelay: '0.6s' }} />
      <rect x="86" y="169" width="28" height="4" rx="2" fill="#5fb2ff" opacity="0.8" />
      {/* Shoulder pads */}
      <ellipse cx="62" cy="150" rx="13" ry="10" fill={`url(#${id('acc')})`} />
      <ellipse cx="138" cy="150" rx="13" ry="10" fill={`url(#${id('acc')})`} />
      {/* Helmet collar */}
      <ellipse cx="100" cy="140" rx="46" ry="12" fill={`url(#${id('rim')})`} />
      <ellipse cx="100" cy="138" rx="40" ry="7" fill="#7f8db0" opacity="0.35" />
      {/* Head inside the helmet */}
      <g clipPath={helmet ? `url(#${id('helm')})` : undefined}>
        {helmet && <circle cx="100" cy="86" r="66" fill="#0b1d3a" opacity="0.28" />}
        <CaptainHead look={look} mood={mood} />
      </g>
      {helmet && (
        <g>
          <circle cx="100" cy="86" r="66" fill={`url(#${id('glass')})`} />
          <circle cx="100" cy="86" r="66" fill="none" stroke="#dff3ff" strokeWidth="3" opacity="0.8" />
          <circle cx="100" cy="86" r="69" fill="none" stroke={`url(#${id('rim')})`} strokeWidth="5" />
          <path d="M56 62 A50 50 0 0 1 104 32" stroke="#fff" strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.7" />
          <path d="M60 80 A46 46 0 0 1 64 66" stroke="#fff" strokeWidth="5" fill="none" strokeLinecap="round" opacity="0.5" />
          <circle cx="146" cy="112" r="5" fill="#fff" opacity="0.4" />
          <rect x="150" y="62" width="10" height="20" rx="4" fill={`url(#${id('acc')})`} />
        </g>
      )}
    </svg>
  );
}

/** Just the face, for a round window (rocket, rover, submarine). Fills a 100×100 box. */
export function CaptainFace({ look, mood = 'happy' }: { look: CaptainLook; mood?: CaptainMood }) {
  return (
    <svg viewBox="44 30 112 112" width="100%" height="100%" aria-hidden="true">
      <rect x="0" y="0" width="200" height="200" fill="#bfe6ff" />
      <CaptainHead look={look} mood={mood} />
    </svg>
  );
}
