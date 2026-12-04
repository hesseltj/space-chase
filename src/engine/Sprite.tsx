import { Children, type CSSProperties, type ReactNode } from 'react';
import { emoChild } from '../ui/Emo';

/** An absolutely positioned game object, centered on (x, y) in stage pixels. */
export function Sprite({ x, y, size, h, rot = 0, flip, className = '', style, children }: {
  x: number; y: number; size: number; h?: number; rot?: number; flip?: boolean; className?: string; style?: CSSProperties; children?: ReactNode;
}) {
  const height = h ?? size;
  return (
    <div className={`sp-sprite ${className}`} style={{
      width: size, height, fontSize: Math.min(size, height) * 0.86,
      transform: `translate(${x - size / 2}px, ${y - height / 2}px) rotate(${rot}deg)${flip ? ' scaleX(-1)' : ''}`,
      ...style,
    }}>{Children.map(children, emoChild)}</div>
  );
}

/** Mix two #rrggbb colors. */
export function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * Math.max(0, Math.min(1, t)))).join(',')})`;
}

/** Color along a list of [position, color] stops. */
export function ramp(stops: [number, string][], p: number) {
  for (let i = 1; i < stops.length; i++) {
    if (p <= stops[i][0]) {
      const [p0, c0] = stops[i - 1];
      const [p1, c1] = stops[i];
      return mix(c0, c1, (p - p0) / (p1 - p0));
    }
  }
  return mix(stops[stops.length - 1][1], stops[stops.length - 1][1], 0);
}
