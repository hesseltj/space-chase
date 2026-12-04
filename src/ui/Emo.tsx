// Turns emoji inside a piece of text into the 3D object pictures, so every device shows the same art.
import { Fragment, type ReactNode } from 'react';
import { Obj, ObjInline } from './Obj';

const RE = /(\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}️?)*)/u;
const ONE = /^\p{Extended_Pictographic}(?:️|‍\p{Extended_Pictographic}️?)*$/u;

export const isEmoji = (s: string) => ONE.test(s.trim());

export function emo(text: string): ReactNode {
  const parts = text.split(RE);
  if (parts.length === 1) return text;
  return parts.map((p, i) => (i % 2 ? <ObjInline key={i} e={p} /> : p ? <Fragment key={i}>{p}</Fragment> : null));
}

/** Whole-box object for a lone emoji, inline objects for text with emoji, anything else unchanged. */
export function emoChild(c: ReactNode): ReactNode {
  if (typeof c !== 'string') return c;
  return isEmoji(c) ? <Obj e={c.trim()} /> : emo(c);
}
