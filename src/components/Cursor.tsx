import { useEffect, useRef } from 'react';
import type { Theme } from './UniverseCanvas';

/**
 * Cosmic cursor: glowing core + ring, with a real stardust particle system
 * on canvas — particles spawn with velocity, swirl into orbit around the
 * cursor, trail like a comet, and burst into sparkles on click. Fine
 * pointers only, particle-capped, pointer-events none throughout, and
 * fully disabled for touch / prefers-reduced-motion. The native cursor is
 * never hidden, so the experience stays accessible.
 */
interface Particle {
  x: number; y: number; vx: number; vy: number;
  angle: number; radius: number; orbit: number;
  life: number; maxLife: number; size: number; hue: number; burst: boolean;
}

export default function Cursor({ theme }: { theme: Theme }) {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const canvas = canvasRef.current;
    if (!dot || !ring || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    let x = -100, y = -100, rx = -100, ry = -100, px = -100, py = -100;
    let raf = 0;
    let visible = false;
    let interactive = false;
    const particles: Particle[] = [];
    const ripples: { x: number; y: number; life: number }[] = [];
    const MAX = 240;
    const HUES = [38, 265, 215, 330, 48]; // gold, violet, blue, coral, amber

    const spawn = (burst: boolean, speed: number) => {
      if (particles.length >= MAX) particles.splice(0, particles.length - MAX + 1);
      const a = Math.random() * Math.PI * 2;
      particles.push({
        x, y,
        vx: burst ? Math.cos(a) * (0.6 + Math.random() * 2.4) : (Math.random() - 0.5) * 0.5,
        vy: burst ? Math.sin(a) * (0.6 + Math.random() * 2.4) : (Math.random() - 0.5) * 0.5 - 0.15,
        angle: a,
        radius: 4 + Math.random() * (interactive ? 30 : 18),
        orbit: (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.05),
        life: 0,
        maxLife: burst ? 55 + Math.random() * 40 : 70 + Math.random() * 70,
        size: burst ? 1 + Math.random() * 2.2 : 0.8 + Math.random() * 2 + Math.min(speed * 0.03, 1.1),
        hue: HUES[Math.floor(Math.random() * HUES.length)],
        burst,
      });
    };

    const onMove = (e: MouseEvent) => {
      px = x; py = y;
      x = e.clientX; y = e.clientY;
      if (!visible) {
        visible = true; rx = x; ry = y; px = x; py = y;
        dot.style.opacity = '1'; ring.style.opacity = '1';
      }
      const speed = Math.hypot(x - px, y - py);
      const n = Math.min(3 + Math.floor(speed / 5), 9);
      for (let i = 0; i < n; i++) spawn(false, speed);
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      const target = e.target as HTMLElement | null;
      interactive = Boolean(target?.closest('a, button, [data-cursor]'));
      ring.dataset.active = interactive ? 'true' : 'false';
    };
    const onDown = () => { for (let i = 0; i < 26; i++) spawn(true, 0); ripples.push({ x, y, life: 0 }); };

    const loop = () => {
      rx += (x - rx) * 0.16;
      ry += (y - ry) * 0.16;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const dark = themeRef.current === 'dark';
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life++;
        if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
        if (p.burst) {
          p.x += p.vx; p.y += p.vy;
          p.vx *= 0.94; p.vy = p.vy * 0.94 + 0.012;
        } else {
          // Swirl into orbit around the cursor, then drift away as stardust.
          p.angle += p.orbit;
          const tx = rx + Math.cos(p.angle) * p.radius;
          const ty = ry + Math.sin(p.angle) * p.radius * 0.72;
          p.x += (tx - p.x) * 0.045 + p.vx;
          p.y += (ty - p.y) * 0.045 + p.vy;
          p.radius += 0.14;
          p.vy -= 0.004;
        }
        const t = 1 - p.life / p.maxLife;
        const alpha = Math.sin(Math.min(p.life / 14, 1) * Math.PI * 0.5) * t * (dark ? 0.9 : 0.75);
        const r = p.size * (0.6 + t * 0.7);
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4);
        grad.addColorStop(0, `hsla(${p.hue}, 95%, ${dark ? 78 : 52}%, ${alpha})`);
        grad.addColorStop(0.4, `hsla(${p.hue}, 90%, ${dark ? 62 : 46}%, ${alpha * 0.45})`);
        grad.addColorStop(1, `hsla(${p.hue}, 90%, 55%, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 4, 0, Math.PI * 2);
        ctx.fill();
        // Bright core + occasional cross sparkle.
        ctx.fillStyle = `hsla(${p.hue}, 100%, ${dark ? 92 : 60}%, ${alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(r * 0.55, 0.4), 0, Math.PI * 2);
        ctx.fill();
        if (p.size > 1.7 && t > 0.55) {
          const s = r * 5 * t;
          ctx.strokeStyle = `hsla(${p.hue}, 100%, ${dark ? 88 : 55}%, ${alpha * 0.7})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x + s, p.y);
          ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x, p.y + s);
          ctx.stroke();
        }
      }
      // Blueprint click ripple: expanding translucent cosmic ring.
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life++;
        const t = rp.life / 46;
        if (t >= 1) { ripples.splice(i, 1); continue; }
        const r = 12 + t * 74;
        ctx.strokeStyle = `hsla(32, 95%, ${dark ? 78 : 48}%, ${(1 - t) * 0.55})`;
        ctx.lineWidth = 1.6 * (1 - t) + 0.4;
        ctx.beginPath(); ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `hsla(265, 90%, ${dark ? 80 : 52}%, ${(1 - t) * 0.32})`;
        ctx.beginPath(); ctx.arc(rp.x, rp.y, r * 0.72, 0, Math.PI * 2); ctx.stroke();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="cursor-canvas" aria-hidden="true" />
      <div ref={dotRef} className="cursor-dot" style={{ opacity: 0 }} aria-hidden="true" />
      <div ref={ringRef} className="cursor-ring" style={{ opacity: 0 }} aria-hidden="true" />
    </>
  );
}
