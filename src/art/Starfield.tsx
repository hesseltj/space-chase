/** Three layers of CSS stars that twinkle and can drift for a sense of speed. */
export function Starfield({ drift = 'none', speed = 1, className = '' }: { drift?: 'none' | 'down' | 'left' | 'up'; speed?: number; className?: string }) {
  return (
    <div className={`sp-stars drift-${drift} ${className}`} style={{ ['--spd' as string]: String(1 / Math.max(0.05, speed)) }} aria-hidden="true">
      <i /><i /><i />
    </div>
  );
}
