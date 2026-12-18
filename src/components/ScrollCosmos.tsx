import { useEffect, useRef } from 'react';
import type { Theme } from './UniverseCanvas';

/**
 * Scroll cosmos: a fixed starfield behind every section that reacts to
 * scroll velocity — stars streak into warp lines when you scroll fast,
 * nebula glows drift at parallax depths, and an orbital progress rail
 * tracks the journey. Canvas, particle-capped, pointer-events none,
 * static final state under prefers-reduced-motion.
 */
interface Star { x: number; y: number; z: number; r: number; hue: number; tw: number }

export default function ScrollCosmos({ theme, reducedMotion }: { theme: Theme; reducedMotion: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 720 ? 1.25 : 1.5);
    let w = window.innerWidth;
    let h = window.innerHeight;
    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const COUNT = w < 720 ? 110 : 240;
    const stars: Star[] = Array.from({ length: COUNT }, () => ({
      x: Math.random(), y: Math.random(),
      z: 0.25 + Math.random() * 0.75,
      r: 0.4 + Math.pow(Math.random(), 2) * 1.5,
      hue: [42, 215, 0, 0][Math.floor(Math.random() * 4)], // mostly neutral starlight
      tw: Math.random() * Math.PI * 2,
    }));
    const nebulae = [
      { x: 0.18, y: 0.25, r: 0.42, hue: 32, depth: 0.12 },
      { x: 0.85, y: 0.55, r: 0.5, hue: 265, depth: 0.07 },
      { x: 0.55, y: 0.9, r: 0.46, hue: 215, depth: 0.16 },
      { x: 0.3, y: 1.35, r: 0.4, hue: 330, depth: 0.1 },
    ];

    let raf = 0;
    let lastScroll = window.scrollY;
    let velocity = 0;
    let idleFrames = 0;
    const draw = (time: number) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      const scroll = window.scrollY;
      const delta = scroll - lastScroll;
      lastScroll = scroll;
      velocity += (delta - velocity) * 0.08;
      if (Math.abs(velocity) < 0.02 && delta === 0) { if (++idleFrames > 2) return; } else idleFrames = 0;
      const warp = reducedMotion ? 0 : Math.min(Math.abs(velocity), 60);
      const dark = themeRef.current === 'dark';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';

      // Nebula glows drifting at parallax depths as you scroll.
      for (const n of nebulae) {
        const ny = ((n.y - (scroll * n.depth) / h) % 1.6 + 1.6) % 1.6 - 0.3;
        const cx = n.x * w;
        const cy = ny * h;
        const rad = n.r * Math.max(w, h) * 0.62;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
        const a = dark ? 0.045 : 0.06;
        g.addColorStop(0, `hsla(${n.hue}, 85%, ${dark ? 58 : 62}%, ${a})`);
        g.addColorStop(0.55, `hsla(${n.hue}, 80%, ${dark ? 45 : 66}%, ${a * 0.4})`);
        g.addColorStop(1, `hsla(${n.hue}, 80%, 50%, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
      }

      // Stars: parallax drift + warp streaks proportional to scroll speed.
      for (const s of stars) {
        const sy = (((s.y - (scroll * s.z * 0.22) / h) % 1) + 1) % 1;
        const x = s.x * w;
        const y = sy * h;
        const twinkle = 0.92; // steady starlight — no twinkle/sparkle
        const alpha = (dark ? 0.7 : 0.35) * s.z * twinkle;
        const light = dark ? 86 : 46;
        if (warp > 2.5) {
          const len = warp * s.z * 1.15;
          const dir = velocity > 0 ? -1 : 1;
          const grad = ctx.createLinearGradient(x, y, x, y + dir * len);
          grad.addColorStop(0, `hsla(${s.hue}, 90%, ${light}%, ${alpha})`);
          grad.addColorStop(1, `hsla(${s.hue}, 90%, ${light}%, 0)`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = Math.max(s.r * 0.85, 0.5);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + dir * len); ctx.stroke();
        } else {
          ctx.fillStyle = `hsla(${s.hue}, 90%, ${light}%, ${alpha})`;
          ctx.beginPath(); ctx.arc(x, y, s.r, 0, Math.PI * 2); ctx.fill();
        }
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [reducedMotion]);

  return <canvas ref={canvasRef} className="scroll-cosmos" aria-hidden="true" />;
}

/** Orbital scroll-progress rail: a glowing planet-dot travelling a thin
 *  orbit line on the right edge, with destination nodes. */
export function OrbitalProgress() {
  const dotRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
      if (dotRef.current) dotRef.current.style.top = `${p * 100}%`;
      if (fillRef.current) fillRef.current.style.height = `${p * 100}%`;
      raf = requestAnimationFrame(update);
    };
    raf = requestAnimationFrame(update);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="orbital-progress" aria-hidden="true">
      <div ref={fillRef} className="orbital-progress-fill" />
      {[0, 0.2, 0.4, 0.6, 0.8, 1].map((p) => (
        <span key={p} className="orbital-node" style={{ top: `${p * 100}%` }} />
      ))}
      <div ref={dotRef} className="orbital-dot" />
    </div>
  );
}
