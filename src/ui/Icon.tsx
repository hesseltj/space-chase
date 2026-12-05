// The game's icon set: rounded line icons on a 24×24 grid (no emoji, so they look the same everywhere).
import type { CSSProperties } from 'react';

const P: Record<string, string> = {
  home: 'M3.5 11 12 4l8.5 7 M6 9.5V20h4.5v-5.5h3V20H18V9.5',
  pause: 'M8.5 5.5v13 M15.5 5.5v13',
  play: 'M8 5.2v13.6a.6.6 0 0 0 .9.5l10.6-6.8a.6.6 0 0 0 0-1L8.9 4.7a.6.6 0 0 0-.9.5Z',
  map: 'M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z M9 4v14 M15 6v14',
  cards: 'M7.5 3.5h9a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z M12 8.5l1.2 2.4 2.6.4-1.9 1.8.5 2.6L12 14.5l-2.4 1.2.5-2.6-1.9-1.8 2.6-.4Z',
  sound: 'M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z M15.5 9a4 4 0 0 1 0 6 M18 6.5a7.5 7.5 0 0 1 0 11',
  mute: 'M4 9.5v5h3.5L12 19V5L7.5 9.5H4Z M16 9.5l5 5 M21 9.5l-5 5',
  music: 'M9 18V6l10-2v12 M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z M19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z M19.4 13.5a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1v.3a2 2 0 0 1-4 0v-.1a1.6 1.6 0 0 0-2.8-1.1l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H3.2a2 2 0 0 1 0-4h.1a1.6 1.6 0 0 0 1.1-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V3.2a2 2 0 0 1 4 0v.1a1.6 1.6 0 0 0 2.8 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7h.3a2 2 0 0 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12 M18 6 6 18',
  check: 'M4.5 12.5l5 5 10-11',
  download: 'M12 3.5v11.5 M7 10.5l5 5 5-5 M4.5 20h15',
  lock: 'M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5Z M8 10.5V8a4 4 0 0 1 8 0v2.5 M12 14.5v2',
  replay: 'M4 12a8 8 0 1 0 2.4-5.7L4 8.5 M4 4v4.5h4.5',
  skip: 'M5 5.5v13l8.5-6.5L5 5.5Z M18.5 5.5v13',
  book: 'M4 5.5a2 2 0 0 1 2-2h5v16H6a2 2 0 0 0-2 2v-16Z M20 5.5a2 2 0 0 0-2-2h-5v16h5a2 2 0 0 1 2 2v-16Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 11v5.5 M12 7.5v.5',
  plus: 'M12 5v14 M5 12h14',
  trash: 'M4.5 7h15 M9.5 7V4.5h5V7 M6.5 7l1 13h9l1-13 M10 11v5.5 M14 11v5.5',
  edit: 'M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z M14 7.5l3 3',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0V4Z M8 6H4.5v1.5A3.5 3.5 0 0 0 8 11 M16 6h3.5v1.5A3.5 3.5 0 0 1 16 11 M12 13v4 M8.5 20.5h7 M9.5 17h5v3.5h-5Z',
  camera: 'M4 8.5a2 2 0 0 1 2-2h2l1.5-2.5h5L16 6.5h2a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8.5Z M12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  tap: 'M9.5 11V5.5a1.5 1.5 0 0 1 3 0V11 M12.5 10.5a1.5 1.5 0 0 1 3 0v1 M15.5 11a1.5 1.5 0 0 1 3 0v3.5a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.2-3l-2-3.6a1.5 1.5 0 0 1 2.5-1.6L9.5 14.5 M6 3.5l1 1.5 M3.5 6.5l1.7.6 M15 3.5l-1 1.5',
  hold: 'M9.5 12V5.5a1.5 1.5 0 0 1 3 0V12 M12.5 11a1.5 1.5 0 0 1 3 0v1.5 M15.5 12a1.5 1.5 0 0 1 3 0v3a6 6 0 0 1-6 6h-1a6 6 0 0 1-5.2-3l-2-3.6a1.5 1.5 0 0 1 2.5-1.6L9.5 15',
  drag: 'M12 3v18 M3 12h18 M12 3 9.5 5.5 M12 3l2.5 2.5 M12 21l-2.5-2.5 M12 21l2.5-2.5 M3 12l2.5-2.5 M3 12l2.5 2.5 M21 12l-2.5-2.5 M21 12l-2.5 2.5',
  updown: 'M12 3v18 M12 3 8.5 6.5 M12 3l3.5 3.5 M12 21l-3.5-3.5 M12 21l3.5-3.5',
  leftright: 'M3 12h18 M3 12l3.5-3.5 M3 12l3.5 3.5 M21 12l-3.5-3.5 M21 12l-3.5 3.5',
  up: 'M12 19V5 M5.5 11.5 12 5l6.5 6.5',
  down: 'M12 5v14 M5.5 12.5 12 19l6.5-6.5',
  left: 'M19 12H5 M11.5 5.5 5 12l6.5 6.5',
  right: 'M5 12h14 M12.5 5.5 19 12l-6.5 6.5',
  radar: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z M12 12l6-6',
  bulb: 'M9 17.5h6 M9.5 20.5h5 M12 3.5a6 6 0 0 0-3.5 10.9c.6.4 1 1.2 1 2V17.5h5v-1.1c0-.8.4-1.6 1-2A6 6 0 0 0 12 3.5Z',
  rocket: 'M12 3c3 2.2 4.5 5.7 4.5 9.5v3.5h-9v-3.5C7.5 8.7 9 5.2 12 3Z M7.5 13 5 16.5v2.5l2.5-1 M16.5 13l2.5 3.5v2.5l-2.5-1 M10.5 16h3l-.5 4h-2Z M12 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z',
  heart: 'M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10C19.5 15.6 12 20 12 20Z',
  shelf: 'M3.5 20.5h17 M3.5 13.5h17 M5 13.5V9h4v4.5 M10.5 13.5v-6h3v6 M15.5 13.5v-3h3.5v3 M6 20.5v-3.5h4v3.5 M14 20.5V16h4v4.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z M4.5 20.5a7.5 7.5 0 0 1 15 0',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z M18.5 15.5l.8 2 2 .7-2 .8-.8 2-.7-2-2-.8 2-.7.7-2Z',
  question: 'M9 9a3 3 0 1 1 4.2 2.7c-.7.3-1.2 1-1.2 1.8v.5 M12 17.5v.5',
  snow: 'M12 3v18 M4.2 7.5l15.6 9 M4.2 16.5l15.6-9 M9.5 4.5 12 7l2.5-2.5 M9.5 19.5 12 17l2.5 2.5',
  flag: 'M5.5 21V4 M5.5 4.5h11l-2 4 2 4h-11',
  film: 'M4 5.5h16v13H4Z M8 5.5v13 M16 5.5v13 M4 9.5h4 M4 14.5h4 M16 9.5h4 M16 14.5h4',
};

export type IconName = keyof typeof P;
export const ICON_NAMES = Object.keys(P) as IconName[];

const FILLED = new Set(['play', 'star', 'heart']);

export function Icon({ name, size = 24, className, style, filled, label }: {
  name: IconName;
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  filled?: boolean;
  label?: string;
}) {
  const fill = filled ?? FILLED.has(name);
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={`icon ${className ?? ''}`} style={style}
      fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={fill ? 1.2 : 2.2} strokeLinecap="round" strokeLinejoin="round"
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={P[name]} />
    </svg>
  );
}
