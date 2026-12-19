import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
import { destinations, type Destination } from '../data/destinations';
import chetzTitle from '../assets/chetz-title-dark';
import type { Theme } from './UniverseCanvas';
import type { QualitySettings } from '../lib/quality';
import { unlockAmbience } from './Ambience';

const UniverseCanvas = lazy(() => import('./UniverseCanvas'));

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl')),
    );
  } catch {
    return false;
  }
}

/** Static cosmic composition if WebGL is unavailable — the page never breaks. */
function FallbackUniverse({ theme = 'dark', onSelect }: { theme?: Theme; onSelect?: (d: Destination) => void }) {
  const planets = [
    { left: '62%', top: '12%', size: 74, bg: 'radial-gradient(circle at 32% 30%, #e8c491, #a06a34 42%, #1a0f08 78%)' },
    { left: '66%', top: '27%', size: 54, bg: 'radial-gradient(circle at 32% 30%, #c4a8ff, #6d3bd1 45%, #0d0620 80%)' },
    { left: '69%', top: '41%', size: 72, bg: 'radial-gradient(circle at 32% 30%, #d7e6f0, #5d7d94 45%, #0a1018 80%)' },
    { left: '67%', top: '56%', size: 60, bg: 'radial-gradient(circle at 32% 30%, #ffb08a, #b04a26 45%, #1c0805 80%)' },
    { left: '61%', top: '70%', size: 48, bg: 'radial-gradient(circle at 32% 30%, #9fe8c3, #1f7a55 45%, #04140f 80%)' },
    { left: '34%', top: '72%', size: 150, bg: 'radial-gradient(circle at 32% 28%, #e5bd85, #8a5a28 45%, #140a05 80%)' },
    { left: '76%', top: '74%', size: 560, bg: 'radial-gradient(circle at 30% 24%, #c9d8e4, #4a5f74 38%, #060a14 72%)' },
  ];
  return (
    <div aria-hidden={onSelect ? undefined : true} className={`absolute inset-0 overflow-hidden fallback-universe${theme === 'light' ? ' is-light' : ''}`}>
      <div aria-hidden="true" className="fallback-stars" />
      <div aria-hidden="true" className="fallback-nebula" />
      <div aria-hidden="true" className="fallback-galaxy" />
      {planets.map((p, i) => (
        <div
          key={i}
          className="fallback-planet"
          style={{ left: p.left, top: p.top, width: p.size, height: p.size, background: p.bg }}
        />
      ))}
      {onSelect && destinations.map((d, i) => (
        <button
          key={d.id}
          type="button"
          className="fallback-planet-btn"
          style={{ left: planets[i].left, top: planets[i].top, width: Math.max(planets[i].size, 48), height: Math.max(planets[i].size, 48) }}
          aria-label={`${d.index} ${d.name} — ${d.descriptor}`}
          onClick={() => onSelect(d)}
        >
          <span className="pl-index">{d.index}</span>
          <span className="pl-name">{d.name}</span>
        </button>
      ))}
    </div>
  );
}

interface HeroProps {
  theme: Theme;
  onToggleTheme: () => void;
  entered: boolean;
  quality: QualitySettings;
  reducedMotion: boolean;
  selected: Destination | null;
  hoveredId: string | null;
  onSelect: (d: Destination) => void;
  onHover: (id: string | null) => void;
  onBeginJourney: () => void;
  onViewInIndex: (d: Destination) => void;
  onEnter: (d: Destination) => void;
  onFastPath: (route: string) => void;
}

export default function Hero({
  theme,
  onToggleTheme,
  entered,
  quality,
  reducedMotion,
  selected,
  hoveredId,
  onSelect,
  onHover,
  onBeginJourney,
  onViewInIndex,
  onEnter,
  onFastPath,
}: HeroProps) {
  const rootRef = useRef<HTMLElement>(null);
  const ctaRef = useRef<HTMLButtonElement>(null);
  const hasWebGL = useMemo(webglAvailable, []);
  const [heroVisible, setHeroVisible] = useState(true);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setHeroVisible(e.isIntersecting), { rootMargin: '12% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Cinematic hero entrance: eyebrow, letter-by-letter title, then the rest.
  useEffect(() => {
    if (!entered || !rootRef.current) return;
    const ctx = gsap.context(() => {
      if (reducedMotion) {
        gsap.set('.hero-anim', { opacity: 1, y: 0 });
        return;
      }
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo(
        '.hero-eyebrow',
        { opacity: 0, y: 18, letterSpacing: '0.7em' },
        { opacity: 1, y: 0, letterSpacing: '0.42em', duration: 1.1 },
      )
        .fromTo(
          '.hero-title-wrap',
          { opacity: 0, y: 46, scale: 1.06, filter: quality.tier === 'high' ? 'blur(26px)' : 'blur(0px)' },
          { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 1.6, ease: 'power3.out' },
          '-=0.65',
        )
        .fromTo('.hero-sub', { opacity: 1 }, { opacity: 1, duration: 0.01 }, '-=0.8')
        .fromTo(
          '.hero-letter',
          { opacity: 0, y: 22, filter: quality.tier === 'high' ? 'blur(8px)' : 'blur(0px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.85, stagger: 0.04, ease: 'power3.out' },
          '<',
        )
        .fromTo(
          '.hero-desc',
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.9 },
          '-=0.7',
        )
        .fromTo(
          '.hero-cta-wrap',
          { opacity: 0, y: 16 },
          { opacity: 1, y: 0, duration: 0.85 },
          '-=0.6',
        )
        .fromTo(
          '.hero-chrome',
          { opacity: 0, y: -12 },
          { opacity: 1, y: 0, duration: 0.9, stagger: 0.12 },
          '-=0.9',
        )
        .fromTo(
          '.hero-foot',
          { opacity: 0 },
          { opacity: 1, duration: 1 },
          '-=0.5',
        );
    }, rootRef);
    return () => ctx.revert();
  }, [entered, reducedMotion, quality.tier]);

  // Scroll journey: camera pushes into the universe as you leave the hero —
  // canvas scales/drifts, text column recedes with blur (decorative layers
  // only, per UI/UX guidance; controls stay put while hero is in view).
  useEffect(() => {
    if (!entered || reducedMotion || !rootRef.current) return;
    const ctx = gsap.context(() => {
      // Scroll = film: hero pins while the camera dollies INTO the
      // universe (transform/opacity only — GPU-cheap), then releases
      // into the chapters. Works wheel + touch via Lenis syncTouch.
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: rootRef.current, start: 'top top',
          end: () => '+=' + Math.round(window.innerHeight * quality.pinLength),
          scrub: 0.55, pin: true, anticipatePin: 1, invalidateOnRefresh: true,
        },
      });
      tl.to('.hero-canvas-wrap', { scale: 1.32, yPercent: 4 }, 0)
        .to('.hero-text-col', { yPercent: -22, opacity: 0, scale: 0.96 }, 0)
        .to('.hero-foot, .hero-index', { opacity: 0 }, 0)
        .to('.hero-canvas-wrap', { scale: 1.55, opacity: 0.25 }, 0.72);
    }, rootRef);
    return () => ctx.revert();
  }, [entered, reducedMotion, quality.pinLength]);

  // Magnetic CTA.
  const onCtaMove = (e: React.MouseEvent) => {
    const el = ctaRef.current;
    if (!el || reducedMotion) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    gsap.to(el, { x: dx * 0.28, y: dy * 0.38, duration: 0.45, ease: 'power3.out' });
  };
  const onCtaLeave = () => {
    if (ctaRef.current) {
      gsap.to(ctaRef.current, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)' });
    }
  };

  return (
    <header ref={rootRef} className="relative h-[100dvh] min-h-[620px] overflow-hidden" id="home">
      <div className="hero-canvas-wrap">
        {hasWebGL && quality.tier !== 'low' ? (
          <Suspense fallback={<FallbackUniverse theme={theme} />}>
            <UniverseCanvas
              theme={theme}
              selectedId={selected?.id ?? null}
              hoveredId={hoveredId}
              labelsVisible={entered}
              paused={!entered || !heroVisible}
              reducedMotion={reducedMotion}
              quality={quality}
              onSelect={onSelect}
              onHover={onHover}
            />
          </Suspense>
        ) : (
          <FallbackUniverse theme={theme} onSelect={onSelect} />
        )}
      </div>

      {/* Edge vignette for cinematic depth */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(120% 90% at 50% 42%, transparent 55%, rgba(0,0,0,0.55) 100%)'
              : 'radial-gradient(120% 90% at 50% 42%, transparent 60%, rgba(120,90,40,0.16) 100%)',
          transition: 'background 0.9s ease',
        }}
      />


      {/* Planet labels as DOM overlay (drei Html unmount crashed route changes) */}
      {entered && hasWebGL && quality.tier !== 'low' && (
        <div className="planet-labels" aria-hidden={false}>
          {destinations.map((d, i) => {
            const pos = [[67.5,15.5],[71.5,29],[74,44.4],[71.5,60],[60.5,76],[55.5,90]][i];
            return (
              <button key={d.id} type="button" className="planet-label planet-label-dom"
                data-selected={selected?.id === d.id} data-cursor="planet"
                aria-label={`${d.index} ${d.name} — ${d.descriptor}`} aria-pressed={selected?.id === d.id}
                style={{ left: `${pos[0]}%`, top: `${pos[1]}%`, '--pl-glow': d.glow, opacity: 1, transitionDelay: `${0.15 + i * 0.12}s` } as React.CSSProperties}
                onClick={() => onSelect(d)} onMouseEnter={() => onHover(d.id)} onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(d.id)} onBlur={() => onHover(null)}>
                <span className="pl-index">{d.index}</span>
                <span className="pl-name">{d.name}</span>
                <span className="pl-desc">{d.descriptor}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Top chrome: wordmark + theme switch, as on the board */}
      <div className="absolute inset-x-0 top-0 z-20 flex items-start justify-between px-[5%] pt-6 sm:pt-8">
        <a
          href="#home"
          className="hero-anim hero-chrome opacity-0"
          aria-label="CHETZ Creative Universe — home"
          data-cursor="button"
          onClick={(e) => e.preventDefault()}
        >
          <span className="font-display block text-[0.95rem] font-light tracking-[0.38em]">CHETZ</span>
          <span className="mt-0.5 block text-[0.48rem] tracking-[0.52em] text-[var(--ink-faint)]">
            CREATIVE UNIVERSE
          </span>
        </a>
        <button
          type="button"
          className="theme-switch hero-anim hero-chrome opacity-0"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} universe`}
          aria-pressed={theme === 'light'}
          data-cursor="button"
        >
          <span className="ts-light">LIGHT</span>
          <span className="ts-track" aria-hidden="true">
            <span className="ts-thumb" />
          </span>
          <span className="ts-dark">DARK</span>
        </button>
      </div>


      {/* Left dot rail, as on the reference board */}
      <div aria-hidden="true" className="hero-anim hero-foot absolute left-[3.2%] top-[19%] z-10 hidden flex-col items-center gap-[2.55rem] opacity-0 md:flex">
        <span className="dot-rail-active" />
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="dot-rail" />
        ))}
        <span className="dot-rail-line" />
        <span className="dot-rail" />
        <span className="dot-rail-ring" />
      </div>

      {/* Left text column — the board's hierarchy and scale contrast */}
      <div className="hero-text-col absolute left-[7%] top-[11%] z-10 sm:left-[7.5%] sm:top-[31%]">
        <p className="eyebrow hero-anim hero-eyebrow opacity-0">Welcome to</p>
        <h1 className="sr-only">CHETZ</h1>
        <div className="hero-anim hero-title-wrap opacity-0">
          <div
            aria-hidden="true"
            className="hero-title-img"
            style={{
              WebkitMaskImage: `url(${chetzTitle})`,
              maskImage: `url(${chetzTitle})`,
            }}
          />
        </div>
        <p
          className="font-display hero-anim hero-sub mt-5 font-light uppercase opacity-0"
          style={{ fontSize: 'clamp(0.95rem, 2.1vw, 1.55rem)', letterSpacing: '0.44em' }}
          aria-label="Creative Universe"
        >
          {'CREATIVE UNIVERSE'.split('').map((ch, i) => (
            <span key={i} className="hero-letter" aria-hidden="true" style={{ display: 'inline-block' }}>
              {ch === ' ' ? '\u00A0' : ch}
            </span>
          ))}
        </p>
        <div
          className="hero-desc-wrap"
          style={{
            opacity: selected ? 0 : 1,
            transform: selected ? 'translateY(10px)' : 'translateY(0)',
            visibility: selected ? 'hidden' : 'visible',
            pointerEvents: selected ? 'none' : 'auto',
          }}
          aria-hidden={selected ? true : undefined}
        >
        <p className="hero-anim hero-desc hero-role mt-7 opacity-0">
          Multidisciplinary Creator — Design × AI × Photography × Motion
        </p>
        <p className="hero-anim hero-desc hero-services mt-2 opacity-0">
          Graphic design · Branding · Social media · Reels
        </p>
        <div className="hero-anim hero-cta-wrap mt-10 opacity-0">
          <button
            ref={ctaRef}
            type="button"
            className="pill-cta"
            onClick={() => { unlockAmbience(''); onBeginJourney(); }}
            onMouseMove={onCtaMove}
            onMouseLeave={onCtaLeave}
            data-cursor="button"
          >
            BEGIN JOURNEY
            <span className="cta-arrow" aria-hidden="true">→</span>
          </button>
          <nav className="fast-path" aria-label="Quick paths for recruiters and clients">
            <button type="button" className="fast-path-link" onClick={() => { unlockAmbience('design-galaxy'); onFastPath('design-galaxy'); }} data-cursor="button">
              VIEW WORK <span aria-hidden="true">↓</span>
            </button>
            <span className="fast-path-sep" aria-hidden="true">/</span>
            <button type="button" className="fast-path-link" onClick={() => { unlockAmbience('connection-portal'); onFastPath('connection-portal'); }} data-cursor="button">
              HIRE / CONTACT
            </button>
          </nav>
        </div>
        </div>
      </div>

      {/* Selected destination info line */}
      <div
        aria-live="polite"
        className="selected-panel"
        style={{
          opacity: selected ? 1 : 0,
          transform: selected ? 'translateY(0)' : 'translateY(14px)',
          pointerEvents: selected ? 'auto' : 'none',
        }}
      >
        {selected && (
          <>
            <button
              type="button"
              className="selected-close"
              onClick={() => onSelect(selected)}
              aria-label={`Close ${selected.name} selection`}
              data-cursor="button"
            >
              ×
            </button>
            <p className="eyebrow" style={{ color: selected.glow }}>
              {selected.index} — Destination selected
            </p>
            <p className="font-display mt-2 text-xl font-light tracking-[0.22em]">{selected.name}</p>
            <p className="mt-1 text-sm font-light text-[var(--ink-soft)]">{selected.descriptor}</p>
            <div className="mt-4 flex flex-wrap items-center gap-5">
              <button
                type="button"
                className="pill-cta"
                onClick={() => onEnter(selected)}
                data-cursor="button"
              >
                ENTER {selected.name} <span className="cta-arrow" aria-hidden="true">→</span>
              </button>
              <button
                type="button"
                className="text-[0.62rem] tracking-[0.32em] text-[var(--ink-soft)] underline-offset-4 transition-colors hover:text-[var(--ink)] hover:underline"
                onClick={() => onViewInIndex(selected)}
                data-cursor="button"
              >
                VIEW IN INDEX ↓
              </button>
            </div>
          </>
        )}
      </div>

      {/* Right-side destination index (HUD) */}
      <nav aria-label="Planetary destinations" className="hero-anim hero-chrome hero-index opacity-0">
        {destinations.map((d) => (
          <button
            key={d.id}
            type="button"
            className="hero-index-item"
            data-active={selected?.id === d.id || hoveredId === d.id ? 'true' : 'false'}
            style={{ '--hi-glow': d.glow } as React.CSSProperties}
            onClick={() => onSelect(d)}
            onMouseEnter={() => onHover(d.id)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(d.id)}
            onBlur={() => onHover(null)}
            aria-label={`${d.index} ${d.name} — ${d.descriptor}`}
            aria-pressed={selected?.id === d.id}
            data-cursor="button"
          >
            <span className="hi-name">{d.name}</span>
            <span className="hi-line" aria-hidden="true" />
            <span>{d.index}</span>
          </button>
        ))}
      </nav>

      {/* Scroll hint */}
      <div className="hero-anim hero-foot absolute bottom-7 left-[6%] z-10 hidden items-center gap-4 opacity-0 sm:flex" style={selected ? { visibility: 'hidden' } : undefined}>
        <span className="scroll-hint-line" aria-hidden="true" />
        <span className="text-[0.56rem] tracking-[0.44em] text-[var(--ink-faint)] uppercase">
          Scroll to explore
        </span>
      </div>

      <p className="hero-anim hero-foot absolute right-[5%] bottom-7 z-10 hidden text-right text-[0.56rem] leading-[1.9] tracking-[0.4em] text-[var(--ink-faint)] uppercase opacity-0 md:block">
        Create. Explore.
        <br />
        Connect. Evolve.
      </p>
    </header>
  );
}
