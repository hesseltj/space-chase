// Whether to tone down movement: the player's setting, or the device's "reduce motion" when set to auto.
import { getSave } from '../save';

export function motionReduced() {
  const m = getSave().settings.motion;
  if (m === 'less') return true;
  if (m === 'full') return false;
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** Puts a class on <html> so CSS can calm animations down. */
export function applyMotionClass() {
  document.documentElement.classList.toggle('reduce-motion', motionReduced());
}
