// Glossy reward stars.
import { useId } from 'react';

export function StarShape({ on = true, size = 40, className, style }: { on?: boolean; size?: number | string; className?: string; style?: React.CSSProperties }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} className={`star-shape ${on ? 'on' : 'off'} ${className ?? ''}`} style={style} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={on ? '#fff3a6' : '#5b6492'} />
          <stop offset="55%" stopColor={on ? '#ffc928' : '#3b4270'} />
          <stop offset="100%" stopColor={on ? '#f08a00' : '#2a2f55'} />
        </linearGradient>
      </defs>
      <path d="M24 3.5l6.2 12.6 13.9 2-10 9.8 2.4 13.8L24 35.2l-12.5 6.5 2.4-13.8-10-9.8 13.9-2L24 3.5Z"
        fill={`url(#${id}g)`} stroke={on ? '#fff7cf' : '#6b74a6'} strokeWidth="1.6" strokeLinejoin="round" />
      {on && <path d="M17 17.5 23.5 7l2.8 6.2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity="0.8" />}
    </svg>
  );
}

export function StarRow({ n, of = 3, size = 28, className }: { n: number; of?: number; size?: number; className?: string }) {
  return (
    <span className={`star-row ${className ?? ''}`} aria-label={`${n} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => <StarShape key={i} on={i < n} size={size} />)}
    </span>
  );
}
