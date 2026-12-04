// Full-screen painted background (tools/art/backgrounds.py) with a layer of softly twinkling stars on top.
import { useEffect, useRef } from 'react';
import { motionReduced } from './motion';

export type BgId =
  | 'space-deep' | 'space-warm' | 'space-cold' | 'space-violet' | 'base-dusk' | 'sky-tall' | 'mars-ground' | 'mercury-ground'
  | 'venus-ground' | 'venus-clouds' | 'jupiter-bands' | 'saturn-rings' | 'uranus-ice' | 'neptune-deep' | 'pluto-land' | 'europa-ice' | 'ocean';
export const bgUrl = (id: BgId) => `${import.meta.env.BASE_URL}img/bg/${id}.webp`;

interface Star { x: number; y: number; r: number; tw: number; ph: number; c: string; z: number }

/** Twinkling stars on a canvas. `drift` moves them for a sense of speed (px per second at the nearest layer). */
export function StarCanvas({ count = 140, drift = 0, angle = 180, className }: { count?: number; drift?: number; angle?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const driftRef = useRef(drift);
  driftRef.current = drift;
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!g) return;
    const still = motionReduced();
    let w = 0, h = 0, dpr = 1;
    let stars: Star[] = [];
    const colors = ['#ffffff', '#ffffff', '#dbe7ff', '#fff3d6', '#cfe9ff'];
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const n = Math.round(count * Math.min(2, (w * h) / (900 * 700)));
      stars = Array.from({ length: Math.max(20, n) }, () => {
        const z = Math.random();
        return { x: Math.random() * w, y: Math.random() * h, r: 0.5 + z * z * 1.7, tw: 0.6 + Math.random() * 2.2, ph: Math.random() * 6.3, c: colors[(Math.random() * colors.length) | 0], z };
      });
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);
    let raf = 0, last = performance.now();
    const rad = (angle * Math.PI) / 180;
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);
      const d = driftRef.current;
      for (const s of stars) {
        if (d) {
          const sp = d * (0.25 + s.z * 0.75) * dt;
          s.x += Math.cos(rad) * sp; s.y += Math.sin(rad) * sp;
          if (s.x < -4) s.x += w + 8; else if (s.x > w + 4) s.x -= w + 8;
          if (s.y < -4) s.y += h + 8; else if (s.y > h + 4) s.y -= h + 8;
        }
        const a = still ? 0.8 : 0.55 + 0.45 * Math.sin(t * s.tw + s.ph);
        g.globalAlpha = a * (0.5 + s.z * 0.5);
        g.fillStyle = s.c;
        if (d > 120 && s.z > 0.5) {
          // Fast flight: stars stretch into streaks.
          const len = Math.min(40, d * 0.05 * s.z);
          g.strokeStyle = s.c; g.lineWidth = s.r; g.lineCap = 'round';
          g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - Math.cos(rad) * len, s.y - Math.sin(rad) * len); g.stroke();
        } else {
          g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.283); g.fill();
          if (s.r > 1.6) {
            g.globalAlpha *= 0.35;
            g.fillRect(s.x - s.r * 3, s.y - 0.4, s.r * 6, 0.8);
            g.fillRect(s.x - 0.4, s.y - s.r * 3, 0.8, s.r * 6);
          }
        }
      }
      g.globalAlpha = 1;
      if (!still) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [count, angle]);
  return <canvas ref={ref} className={className} aria-hidden="true" />;
}

export function Backdrop({ bg, stars = 120, drift = 0, angle, still }: { bg?: BgId; stars?: number; drift?: number; angle?: number; still?: boolean }) {
  return (
    <div className="backdrop" aria-hidden="true">
      {bg && <img src={bgUrl(bg)} alt="" className={still ? 'still' : undefined} />}
      {stars > 0 && <StarCanvas count={stars} drift={drift} angle={angle} />}
    </div>
  );
}
