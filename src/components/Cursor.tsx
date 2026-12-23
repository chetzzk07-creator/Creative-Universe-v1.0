import { useEffect, useRef } from 'react';
import type { Theme } from './UniverseCanvas';

/**
 * Reticle cursor — matched to the ysuriadesign.co reference mechanics:
 *  - tiny ~4px solid dot at the pointer
 *  - clean thin 1px ring (~32px), no ticks, no labels, no trail,
 *    a single expanding ring on press
 *  - ring follows with slight smoothing/lag (lerp 0.18)
 *  - ring expands noticeably and centres/snaps on interactive
 *    elements on hover (larger still over the 3D canvas / cards)
 * Native cursor hidden on fine pointers so the reticle IS the cursor
 * (text inputs keep the text cursor). Touch / reduced-motion:
 * native cursor only, no reticle.
 */
type CursorState = 'default' | 'hover' | 'canvas';

export default function Cursor({ theme: _theme }: { theme: Theme }) {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    if (!dot || !ring) return;

    const fine =
      window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(hover: hover)').matches ||
      (!window.matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints === 0);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const active = fine && !reduced;
    if (!active) return;
    document.documentElement.classList.add('has-cosmic-cursor');

    let x = -100,
      y = -100; // pointer
    let rx = -100,
      ry = -100; // ring (lagged)
    let tx = -100,
      ty = -100; // ring target (may snap to element centre)
    let visible = false;
    let state: CursorState = 'default';
    let raf = 0;

    const setState = (next: CursorState) => {
      if (next === state) return;
      state = next;
      ring.dataset.state = next;
    };

    const onMove = (e: MouseEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!raf) raf = requestAnimationFrame(loop);
      if (!visible) {
        visible = true;
        rx = x;
        ry = y;
        dot.style.opacity = '1';
        ring.style.opacity = '1';
      }
      dot.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;

      const target = e.target as HTMLElement | null;
      const interactive = target?.closest<HTMLElement>(
        'a, button, [data-cursor="button"], input, select, textarea, label, .planet-label',
      );
      const canvasLike = target?.closest(
        '[data-cursor="image"], [data-cursor="planet"], .masonry-item, .motion-card, .lab-card, .journal-card, .hero-canvas-wrap, .intro-root',
      );

      if (interactive) {
        setState('hover');
        // Subtle magnetic snap: ring target blends toward the centre
        // of small interactive elements, like the reference reticle.
        const r = interactive.getBoundingClientRect();
        if (r.width <= 280 && r.height <= 96) {
          tx = x + (r.left + r.width / 2 - x) * 0.35;
          ty = y + (r.top + r.height / 2 - y) * 0.35;
        } else {
          tx = x;
          ty = y;
        }
      } else if (canvasLike) {
        setState('canvas');
        tx = x;
        ty = y;
      } else {
        setState('default');
        tx = x;
        ty = y;
      }
    };

    const onDown = () => {
      ring.dataset.down = 'true';
      const ripple = document.createElement('span');
      ripple.className = 'press-wave';
      ripple.style.left = x + 'px';
      ripple.style.top = y + 'px';
      document.body.append(ripple);
      ripple.animate(
        [
          { scale: '0.3', opacity: 0.8 },
          { scale: '2.1', opacity: 0 },
        ],
        { duration: 540, easing: 'ease-out' },
      ).onfinish = () => ripple.remove();
    };
    const onUp = () => {
      ring.dataset.down = 'false';
    };
    const onLeave = () => {
      visible = false;
      dot.style.opacity = '0';
      ring.style.opacity = '0';
    };

    const loop = () => {
      rx += (tx - rx) * 0.18;
      ry += (ty - ry) * 0.18;
      ring.style.transform = `translate(${rx}px, ${ry}px) translate(-50%, -50%)`;
      raf = visible && Math.hypot(tx - rx, ty - ry) > 0.08 ? requestAnimationFrame(loop) : 0;
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('has-cosmic-cursor');
      window.removeEventListener('mousemove', onMove);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <>
      <div ref={dotRef} className="cursor-dot" style={{ opacity: 0 }} aria-hidden="true" />
      <div
        ref={ringRef}
        className="cursor-ring"
        data-state="default"
        data-down="false"
        style={{ opacity: 0 }}
        aria-hidden="true"
      />
    </>
  );
}
