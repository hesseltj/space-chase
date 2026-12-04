// Game objects are drawn with Microsoft's Fluent 3D emoji artwork (MIT), stored as small images in
// public/img/obj (tools/copy-obj.mjs copies every one the source uses). Same look on every device.
import type { CSSProperties } from 'react';

/** "🛰️" → "1f6f0": code points in hex, without the emoji-style selector. */
export function objKey(emoji: string) {
  return [...emoji].map((c) => c.codePointAt(0)!).filter((c) => c !== 0xfe0f).map((c) => c.toString(16)).join('-');
}
export const objUrl = (emoji: string) => `${import.meta.env.BASE_URL}img/obj/${objKey(emoji)}.webp`;

/** A 3D object picture. Fills its box unless given a size. */
export function Obj({ e, size, className = '', style, label }: { e: string; size?: number | string; className?: string; style?: CSSProperties; label?: string }) {
  return (
    <img src={objUrl(e)} alt={label ?? ''} aria-hidden={label ? undefined : true} draggable={false} decoding="async"
      className={`obj ${className}`} style={size !== undefined ? { width: size, height: size, ...style } : style} />
  );
}

/** An object sized like text, for use inside sentences and buttons. */
export const ObjInline = ({ e, label }: { e: string; label?: string }) => <Obj e={e} className="obj-inline" label={label} />;
