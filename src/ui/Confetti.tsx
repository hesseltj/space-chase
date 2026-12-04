// Celebration burst drawn on a canvas: stars, ribbons and sparkles that fall with a little flutter.
import { useEffect, useRef } from 'react';
import { motionReduced } from './motion';

const COLORS = ['#ffd23f', '#ff7a3d', '#ff5d8f', '#7c5cff', '#3ee0ff', '#3ddc84', '#ffffff'];

interface Bit { x: number; y: number; vx: number; vy: number; r: number; spin: number; a: number; kind: 0 | 1 | 2; c: string; life: number }

function starPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
}

export function Confetti({ count = 90, origin = 'top' }: { count?: number; origin?: 'top' | 'center' }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || motionReduced()) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth;
    const H = cv.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.scale(dpr, dpr);
    const bits: Bit[] = Array.from({ length: count }, (_, i) => {
      const burst = origin === 'center';
      const ang = Math.random() * Math.PI * 2;
      const sp = 260 + Math.random() * 420;
      return {
        x: burst ? W / 2 : Math.random() * W,
        y: burst ? H * 0.42 : -20 - Math.random() * H * 0.5,
        vx: burst ? Math.cos(ang) * sp : (Math.random() - 0.5) * 60,
        vy: burst ? Math.sin(ang) * sp - 200 : 60 + Math.random() * 120,
        r: 5 + Math.random() * 7,
        spin: (Math.random() - 0.5) * 8,
        a: Math.random() * 6,
        kind: (i % 3) as 0 | 1 | 2,
        c: COLORS[i % COLORS.length],
        life: 0,
      };
    });
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, W, H);
      let alive = 0;
      for (const b of bits) {
        b.life += dt;
        b.vy += 420 * dt;
        b.vx *= 1 - 1.6 * dt;
        b.vy *= 1 - 1.2 * dt;
        b.x += (b.vx + Math.sin(b.life * 4 + b.a) * 30) * dt;
        b.y += b.vy * dt;
        b.a += b.spin * dt;
        if (b.y > H + 30) continue;
        alive++;
        const fade = Math.min(1, Math.max(0, 4.2 - b.life));
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(b.x, b.y);
        ctx.rotate(b.a);
        ctx.fillStyle = b.c;
        if (b.kind === 0) { starPath(ctx, b.r); ctx.fill(); }
        else if (b.kind === 1) { ctx.scale(1, Math.cos(b.life * 9 + b.a)); ctx.fillRect(-b.r, -b.r * 0.35, b.r * 2, b.r * 0.7); }
        else { ctx.beginPath(); ctx.arc(0, 0, b.r * 0.45, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
      }
      if (alive) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [count, origin]);
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
