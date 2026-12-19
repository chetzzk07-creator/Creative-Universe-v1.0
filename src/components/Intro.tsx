import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import chetzTitle from '../assets/chetz-title-dark';
import type { Theme } from './UniverseCanvas';
import type { QualitySettings } from '../lib/quality';
import type { IntroParams } from './IntroScene';
import { unlockAmbience } from './Ambience';

const IntroScene = lazy(() => import('./IntroScene'));
type Params = IntroParams;

/**
 * Cinematic intro gate (lightweight — Three.js scene lazy-loads only
 * when playing on medium/high; low tier uses the CSS fallback).
 * Counter → entry gate → bloom → homepage. SKIP always visible.
 */
type Phase = 'loading' | 'gate' | 'playing';

function Letters({ text, className }: { text: string; className: string }) {
  return (
    <span className={className} aria-label={text}>
      {text.split('').map((ch, i) => (
        <span key={i} className="intro-letter" aria-hidden="true">{ch === ' ' ? ' ' : ch}</span>
      ))}
    </span>
  );
}

export default function Intro({
  theme, reducedMotion, quality, onDone, onFastPath,
}: {
  theme: Theme; reducedMotion: boolean; quality: QualitySettings; onDone: () => void; onFastPath?: (route: string) => void;
}) {
  const [gone, setGone] = useState(false);
  const [phase, setPhase] = useState<Phase>('loading');
  const [count, setCount] = useState(0);
  const [webgl] = useState(() => {
    try {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
    } catch { return false; }
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const gateBtnRef = useRef<HTMLButtonElement>(null);
  const params = useRef<Params>({ glow: 0, light: 0, stars: 0, nebula: 0, planet: 0, camZ: 13.5, camX: 0, flare: 0 });
  const finished = useRef(false);
  const enteredRef = useRef(false);
  const mobile = typeof window !== 'undefined' && window.innerWidth < 768;
  const seenRef = useRef(false);
  const forceRef = useRef<string | null>(null);
  if (typeof window !== 'undefined' && forceRef.current === null && !seenRef.current) {
    try { seenRef.current = localStorage.getItem('chetz-intro-seen') === '1'; } catch { seenRef.current = false; }
    forceRef.current = new URLSearchParams(window.location.search).get('intro') ?? '';
  }
  const returning = seenRef.current && forceRef.current !== 'full';

  const finish = (fast = false) => {
    if (finished.current) return;
    finished.current = true;
    try { localStorage.setItem('chetz-intro-seen', '1'); } catch { /* private mode */ }
    onDone();
    const root = rootRef.current;
    if (root) {
      gsap.to(root, {
        opacity: 0, scale: fast ? 1 : 1.05, filter: 'blur(6px)',
        duration: fast ? 0.35 : 0.9, ease: 'power2.inOut',
        onComplete: () => setGone(true),
      });
    } else setGone(true);
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  // Bloom into the universe: storyboard stages, ~7.6s full / ~2.5s returning.
  const enter = () => {
    // Synchronous in the BEGIN JOURNEY gesture: iOS audio unlock.
    unlockAmbience('');
    if (enteredRef.current || finished.current) return;
    enteredRef.current = true;
    setPhase('playing');
    const scale = returning ? 0.33 : 1;
    const p = params.current;
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    tl.timeScale(1 / scale);
    // Void: whisper glow in near-absolute darkness
    tl.to(p, { glow: 1, duration: 0.8 }, 0)
      // First Light: long diagonal starburst ignites, slow dolly
      .to(p, { light: 1, flare: 1, camZ: 11.6, duration: 1.25, ease: 'power3.out' }, 0.7)
      // Universe Awakens: stars + filamentary diagonal nebula, flare settles
      .to(p, { stars: 1, nebula: 1, light: 0.34, flare: 0.12, camZ: 10.6, camX: -0.3, duration: 1.7 }, 1.9)
      // Ringed Planet: whole planet tracks in right-centre, wide flat rings
      .to(p, { planet: 1, flare: 0, camX: 0.2, duration: 1.9, ease: 'power3.out' }, 3.4);
    if (brandRef.current) {
      // Title Reveal: centred, per-letter blur stagger, long hold
      tl.fromTo(brandRef.current,
        { opacity: 1 },
        { opacity: 1, duration: 0.01 }, 4.9)
        .fromTo('.intro-title-img',
          { opacity: 0, y: 30, scale: 1.05, filter: 'blur(22px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.5, ease: 'power3.out' }, 4.9)
        .fromTo('.intro-brand-sub .intro-letter',
          { opacity: 0, y: 16, filter: 'blur(8px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.8, stagger: 0.045, ease: 'power3.out' }, 5.45)
        .fromTo('.intro-brand-philosophy .intro-letter',
          { opacity: 0, y: 10, filter: 'blur(6px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.7, stagger: 0.028, ease: 'power3.out' }, 6.05);
    }
    // Arrival into homepage after the title hold
    tl.call(() => finishRef.current(false), [], 7.65);
  };
  const enterRef = useRef(enter);
  enterRef.current = enter;

  // Loading counter 0→100 tied to real readiness (document + fonts),
  // paced fast; then the entry gate (returning visitors skip the gate).
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    if (reducedMotion || forceRef.current === 'skip') {
      const t = window.setTimeout(() => finishRef.current(true), 200);
      return () => { window.clearTimeout(t); document.body.style.overflow = ''; };
    }
    let raf = 0;
    let ready = document.readyState === 'complete' ? 0.75 : 0.25;
    const onLoad = () => { ready = Math.max(ready, 0.8); };
    window.addEventListener('load', onLoad);
    document.fonts?.ready.then(() => { ready = Math.max(ready, 0.9); }).catch(() => undefined);
    const start = performance.now();
    const minMs = returning ? 400 : quality.tier === 'high' ? 1500 : quality.tier === 'medium' ? 650 : 400;
    const tick = (now: number) => {
      const elapsed = now - start;
      const paced = Math.min(elapsed / minMs, 1);
      const target = quality.tier === 'high' ? Math.min(paced, ready + paced * 0.25) : paced;
      const value = Math.min(100, Math.floor(target * 100));
      setCount((c) => Math.max(c, value));
      if (value >= 100 || elapsed > 4200) {
        setCount(100);
        window.setTimeout(() => {
          if (returning) enterRef.current();
          else setPhase('gate');
        }, 260);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const hard = window.setTimeout(() => finishRef.current(true), 30000);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hard);
      window.removeEventListener('load', onLoad);
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase === 'gate') gateBtnRef.current?.focus({ preventScroll: true });
  }, [phase]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishRef.current(true);
      if (e.key === 'Enter' && phase === 'gate') enterRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase]);

  useEffect(() => { if (gone) document.body.style.overflow = ''; }, [gone]);

  if (gone) return null;
  const light = theme === 'light';
  return (
    <div
      ref={rootRef}
      className="intro-root"
      role="dialog"
      aria-label="CHETZ Creative Universe intro"
      style={{
        background: light
          ? 'radial-gradient(120% 90% at 50% 40%, #fdf8ee 0%, #f6ecdd 55%, #efe0d2 100%)'
          : 'radial-gradient(120% 90% at 50% 42%, #05070f 0%, #020308 55%, #010208 100%)',
      }}
    >
      {webgl && !reducedMotion && quality.tier !== 'low' && phase !== 'loading' ? (
        <Suspense fallback={<div aria-hidden="true" className="intro-fallback" />}>
          <IntroScene theme={theme} params={params} mobile={mobile} quality={quality} />
        </Suspense>
      ) : (
        <div aria-hidden="true" className="intro-fallback" />
      )}

      {/* HUD micro-labels */}
      <p className="intro-hud intro-hud-tl" aria-hidden="true">CHETZ — CREATIVE UNIVERSE</p>
      <p className="intro-hud intro-hud-tr" aria-hidden="true">
        {phase === 'loading' ? 'LOADING THE UNIVERSE' : phase === 'gate' ? 'THE UNIVERSE IS READY' : 'CREATE. EXPLORE. CONNECT. EVOLVE.'}
      </p>
      <p className="intro-hud intro-hud-bl" aria-hidden="true">DESIGNING ATTENTION, NOT JUST GRAPHICS</p>

      {/* Loading counter */}
      {phase === 'loading' && (
        <div className="intro-counter" aria-live="polite" aria-label={`Loading ${count} percent`}>
          <span className="intro-counter-num">{count}</span>
          <span className="intro-counter-bar" aria-hidden="true">
            <span style={{ transform: `scaleX(${count / 100})` }} />
          </span>
        </div>
      )}

      {/* Entry gate */}
      {phase === 'gate' && (
        <div className="intro-gate">
          <p className="intro-gate-micro">CHETZ CREATIVE UNIVERSE</p>
          <div
            aria-hidden="true"
            className="hero-title-img intro-gate-title"
            style={{ WebkitMaskImage: `url(${chetzTitle})`, maskImage: `url(${chetzTitle})` }}
          />
          <p className="intro-gate-philosophy">CREATE. EXPLORE. CONNECT. EVOLVE.</p>
          <button
            ref={gateBtnRef}
            type="button"
            className="pill-cta intro-gate-btn"
            onClick={enter}
            data-cursor="button"
          >
            BEGIN JOURNEY
            <span className="cta-arrow" aria-hidden="true">→</span>
          </button>
          <p className="intro-gate-role">Multidisciplinary Creator — Design × AI × Photography × Motion</p>
          {onFastPath && (
            <nav className="fast-path intro-fast-path" aria-label="Quick paths for recruiters and clients">
              <button type="button" className="fast-path-link" onClick={() => { unlockAmbience('design-galaxy'); onFastPath('design-galaxy'); }} data-cursor="button">
                VIEW WORK <span aria-hidden="true">↓</span>
              </button>
              <span className="fast-path-sep" aria-hidden="true">/</span>
              <button type="button" className="fast-path-link" onClick={() => { unlockAmbience('connection-portal'); onFastPath('connection-portal'); }} data-cursor="button">
                HIRE / CONTACT
              </button>
            </nav>
          )}
        </div>
      )}

      {/* Title reveal — centred per storyboard */}
      <div ref={brandRef} className="intro-brand" style={{ opacity: phase === 'playing' ? undefined : 0 }} aria-hidden={phase !== 'playing'}>
        <div
          aria-hidden="true"
          className="hero-title-img intro-title-img"
          style={{ WebkitMaskImage: `url(${chetzTitle})`, maskImage: `url(${chetzTitle})`, opacity: 0 }}
        />
        <p className="intro-brand-sub"><Letters text="CREATIVE UNIVERSE" className="intro-letters" /></p>
        <p className="intro-brand-philosophy"><Letters text="CREATE. EXPLORE. CONNECT. EVOLVE." className="intro-letters" /></p>
      </div>

      <button type="button" className="intro-skip" onClick={() => finish(true)} data-cursor="button" aria-label="Skip intro">
        SKIP INTRO&nbsp;&nbsp;→
      </button>
    </div>
  );
}
