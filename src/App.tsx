import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import Hero from './components/Hero';
const Intro = lazy(() => import('./components/Intro'));
import { useQuality } from './lib/quality';
const Cursor = lazy(() => import('./components/Cursor'));
import ScrollCosmos, { OrbitalProgress } from './components/ScrollCosmos';
import { PlanetBackground, SoundToggle, SpaceTransition } from './components/Ambience';
const DestinationsIndex = lazy(() => import('./components/Sections').then((m) => ({ default: m.DestinationsIndex })));
const Footer = lazy(() => import('./components/Sections').then((m) => ({ default: m.Footer })));
const Interlude = lazy(() => import('./components/Sections').then((m) => ({ default: m.Interlude })));
const JournalPreview = lazy(() => import('./components/Sections').then((m) => ({ default: m.JournalPreview })));
const CreatorPlanet = lazy(() => import('./components/Pages').then((m) => ({ default: m.CreatorPlanet })));
const DesignGalaxy = lazy(() => import('./components/Pages').then((m) => ({ default: m.DesignGalaxy })));
const PhotographyWorld = lazy(() => import('./components/Pages').then((m) => ({ default: m.PhotographyWorld })));
const MotionMoon = lazy(() => import('./components/Pages').then((m) => ({ default: m.MotionMoon })));
const FutureLab = lazy(() => import('./components/Pages').then((m) => ({ default: m.FutureLab })));
const ConnectionPortal = lazy(() => import('./components/Pages').then((m) => ({ default: m.ConnectionPortal })));
const JournalIndex = lazy(() => import('./components/Pages').then((m) => ({ default: m.JournalIndex })));
const JournalArticle = lazy(() => import('./components/Pages').then((m) => ({ default: m.JournalArticle })));
import type { Destination } from './data/destinations';
import type { Theme } from './components/UniverseCanvas';

gsap.registerPlugin(ScrollTrigger);

function initialTheme(): Theme {
  if (typeof document !== 'undefined') {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }
  return 'dark';
}

function routeFromHash(): string {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return hash === 'home' || hash === 'destinations' ? '' : hash;
}

export default function App() {
  const [route, setRoute] = useState<string>(() =>
    typeof window === 'undefined' ? '' : routeFromHash(),
  );
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [entered, setEntered] = useState(false);
  const [selected, setSelected] = useState<Destination | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [reducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const lenisRef = useRef<Lenis | null>(null);
  const quality = useQuality(reducedMotion);

  // Persist theme; the inline script in index.html restores it pre-paint.
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('chetz-theme', theme);
    } catch {
      /* private mode — theme simply won't persist */
    }
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#030409' : '#f6f1e7');
  }, [theme]);

  // Lenis smooth scrolling, synced with GSAP ScrollTrigger.
  useEffect(() => {
    if (reducedMotion) return;
    // Low tier: native touch scroll (no syncTouch fighting the compositor).
    const lenis = new Lenis({ lerp: quality.tier === 'high' ? 0.085 : 0.12, smoothWheel: true, wheelMultiplier: 0.92, syncTouch: quality.tier !== 'low', syncTouchLerp: quality.tier === 'high' ? 0.075 : 0.11, touchMultiplier: 1.15 });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion, quality.tier]);

  // Scroll-triggered editorial reveals below the hero.
  useLayoutEffect(() => {
    if (reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.reveal').forEach((el) => {
        // Cosmic reveal: rise + de-blur + clip sweep, like emerging from nebula.
        gsap.fromTo(
          el,
          { opacity: 0, y: quality.tier === 'high' ? 72 : 36, scale: quality.tier === 'high' ? 0.975 : 1 },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            duration: quality.tier === 'high' ? 1.15 : 0.8,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 90%' },
          },
        );
      });
    });
    return () => ctx.revert();
  }, [reducedMotion, route, quality.tier]);

  const scrollTo = useCallback(
    (target: string) => {
      const el = document.querySelector(target);
      if (!el) return;
      if (lenisRef.current && !reducedMotion) {
        lenisRef.current.scrollTo(el as HTMLElement, { offset: 0, duration: 1.6 });
      } else {
        el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    },
    [reducedMotion],
  );

  const handleSelect = useCallback((d: Destination) => {
    setSelected((prev) => (prev?.id === d.id ? null : d));
  }, []);

  const navigate = useCallback((next: string) => {
    const target = next ? `#/${next}` : '#/';
    const go = () => {
      if (window.location.hash === target) {
        setRoute(next);
        window.scrollTo({ top: 0 });
      } else {
        window.location.hash = target;
      }
      if (!next) setEntered(true);
    };
    // Fade drei Html planet labels out before unmounting the hero —
    // abrupt removal throws removeChild and blanks the app on phones.
    if (next && !route) {
      setEntered(false);
      window.setTimeout(go, 90);
    } else go();
  }, [route]);

  // Per-route document title + move focus to the page heading.
  useEffect(() => {
    const titles: Record<string, string> = {
      '': 'CHETZ CREATIVE UNIVERSE — Designing Attention, Not Just Graphics',
      'creator-planet': 'Creator Planet — CHETZ CREATIVE UNIVERSE',
      'design-galaxy': 'Design Galaxy — CHETZ CREATIVE UNIVERSE',
      'photography-world': 'Photography World — CHETZ CREATIVE UNIVERSE',
      'motion-moon': 'Motion Moon — CHETZ CREATIVE UNIVERSE',
      'future-lab': 'Future Lab — CHETZ CREATIVE UNIVERSE',
      'connection-portal': 'Connection Portal — CHETZ CREATIVE UNIVERSE',
      journal: 'Journal — Thoughts from Space — CHETZ CREATIVE UNIVERSE',
    };
    document.title = route.startsWith('journal/')
      ? 'Journal — CHETZ CREATIVE UNIVERSE'
      : (titles[route] ?? titles['']);
    if (route) {
      const t = window.setTimeout(() => {
        const h1 = document.querySelector<HTMLElement>('.page-title');
        if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
      }, 350);
      return () => window.clearTimeout(t);
    }
  }, [route]);

  useEffect(() => {
    const onHash = () => {
      setRoute(routeFromHash());
      window.scrollTo({ top: 0 });
      if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const handleChooseFromIndex = useCallback(
    (d: Destination) => navigate(d.id),
    [navigate],
  );

  const pageProps = { navigate, theme, onToggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')) };
  const page = (() => {
    switch (route) {
      case 'creator-planet': return <CreatorPlanet {...pageProps} />;
      case 'design-galaxy': return <DesignGalaxy {...pageProps} />;
      case 'photography-world': return <PhotographyWorld {...pageProps} />;
      case 'motion-moon': return <MotionMoon {...pageProps} />;
      case 'future-lab': return <FutureLab {...pageProps} />;
      case 'connection-portal': return <ConnectionPortal {...pageProps} />;
      case 'journal': return <JournalIndex {...pageProps} />;
      default:
        if (route.startsWith('journal/')) {
          return <JournalArticle slug={route.slice('journal/'.length)} {...pageProps} />;
        }
        return null;
    }
  })();

  return (
    <div>
      <Suspense fallback={<div className="intro-root" aria-hidden="true" style={{ background: '#020308' }} />}>
        <Intro theme={theme} reducedMotion={reducedMotion} quality={quality} onDone={() => setEntered(true)} />
      </Suspense>
      <Suspense fallback={null}><Cursor theme={theme} /></Suspense>
      <div className="film-grain" aria-hidden="true" />
      {!page && <ScrollCosmos theme={theme} reducedMotion={reducedMotion} quality={quality} />}
      {page && <PlanetBackground route={route} theme={theme} reducedMotion={reducedMotion} quality={quality} />}
      <OrbitalProgress />
      <SoundToggle route={route} />
      <SpaceTransition route={route} reducedMotion={reducedMotion} quality={quality} />
      {page ? (
        <div className="content-layer page-layer">
          <Suspense fallback={null}>{page}</Suspense>
          <Suspense fallback={null}><Footer compact={route === 'connection-portal'} /></Suspense>
        </div>
      ) : (
        <>
          <Hero
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            entered={entered}
            quality={quality}
            reducedMotion={reducedMotion}
            selected={selected}
            hoveredId={hoveredId}
            onSelect={handleSelect}
            onHover={setHoveredId}
            onBeginJourney={() => scrollTo('#destinations')}
            onViewInIndex={(d) => scrollTo(`#index-${d.id}`)}
            onEnter={(d) => navigate(d.id)}
          />
          <main className="content-layer" style={{ background: 'var(--section-bg)', transition: 'background 0.9s ease' }}>
            <Suspense fallback={null}><Interlude /></Suspense>
            <Suspense fallback={null}><DestinationsIndex selectedId={selected?.id ?? null} onChoose={handleChooseFromIndex} /></Suspense>
            <Suspense fallback={null}><JournalPreview onRead={(slug) => navigate(`journal/${slug}`)} /></Suspense>
          </main>
          <div className="content-layer" style={{ background: 'var(--section-bg)', transition: 'background 0.9s ease' }}>
            <Suspense fallback={null}><Footer /></Suspense>
          </div>
        </>
      )}
    </div>
  );
}
