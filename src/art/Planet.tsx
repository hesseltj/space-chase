// Planets, moons and the Sun, drawn from pre-rendered sprites (tools/art/planets.py).
// The box is sized like a planet card: the planet's disk fills 84% of it and rings or glow spill outside.
import type { CSSProperties } from 'react';
import type { BodyId } from '../content/types';
import SPRITES from './planet-sprites.json';

const EXT = SPRITES as Record<string, { w: number; h: number }>;
export const planetSrc = (id: BodyId) => `${import.meta.env.BASE_URL}img/planets/${id}.webp`;

export function Planet({ id, size, className, title, spin, style }: {
  id: BodyId;
  size?: number | string;
  className?: string;
  title?: string;
  /** Slowly turns the planet (a gentle sway of light, for heroes). */
  spin?: boolean;
  style?: CSSProperties;
}) {
  const e = EXT[id] ?? { w: 1.16, h: 1.16 };
  const box = size === undefined ? '100%' : typeof size === 'number' ? `${size}px` : size;
  return (
    <span className={`planet ${spin ? 'planet-spin' : ''} ${className ?? ''}`} style={{ width: box, height: box, ...style }}
      role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <img src={planetSrc(id)} alt="" draggable={false} decoding="async"
        style={{ width: `${84 * e.w}%`, height: `${84 * e.h}%` }} />
    </span>
  );
}
