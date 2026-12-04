import type { Captain } from '../save';
import type { LevelId } from './ids';

export type { LevelId };
export type BodyId = LevelId | 'moon' | 'charon';
/** Difficulty: 0 = ages 4–5, 1 = ages 6–7, 2 = ages 8 and up. */
export type Tier = 0 | 1 | 2;
export type Stars = 1 | 2 | 3;

export interface LevelGameProps {
  captain: Captain;
  tier: Tier;
  /** Called after the win celebration. */
  onWin: (stars: Stars) => void;
  onQuit: () => void;
}
