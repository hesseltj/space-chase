// Mission ids, in story order.
export const LEVEL_IDS = [
  'earth', 'sun', 'mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', 'pluto', 'europa',
] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

export const isLevelId = (s: string): s is LevelId => (LEVEL_IDS as readonly string[]).includes(s);
