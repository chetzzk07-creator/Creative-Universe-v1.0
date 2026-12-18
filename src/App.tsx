import { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import Hero from './components/Hero';
import Intro from './components/Intro';
import Cursor from './components/Cursor';
import ScrollCosmos, { OrbitalProgress } from './components/ScrollCosmos';
import { PlanetBackground, SoundToggle, SpaceTransition } from './components/Ambience';
import { DestinationsIndex, Footer, Interlude, JournalPreview } from './components/Sections';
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
    const lenis = new Lenis({ lerp: 0.075, smoothWheel: true, wheelMultiplier: 0.92 });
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
  }, [reducedMotion]);

  // Scroll-triggered editorial reveals below the hero.
  useLayoutEffect(() => {
    if (reducedMotion) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('.reveal').forEach((el) => {
        // Cosmic reveal: rise + de-blur + clip sweep, like emerging from nebula.
        gsap.fromTo(
          el,
          { opacity: 0, y: 64, scale: 0.985, filter: 'blur(10px)', clipPath: 'inset(12% 0% 0% 0%)' },
          {
            opacity: 1,
            y: 0,
            scale: 1,
            filter: 'blur(0px)',
            clipPath: 'inset(0% 0% 0% 0%)',
            duration: 1.25,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 90%' },
          },
        );
      });
    });
    return () => ctx.revert();
  }, [reducedMotion, route]);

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
    if (window.location.hash === target) {
      setRoute(next);
      window.scrollTo({ top: 0 });
    } else {
      window.location.hash = target;
    }
  }, []);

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
      <Intro theme={theme} reducedMotion={reducedMotion} onDone={() => setEntered(true)} />
      <Cursor theme={theme} />
      <div className="film-grain" aria-hidden="true" />
      <ScrollCosmos theme={theme} reducedMotion={reducedMotion} />
      <PlanetBackground route={route} theme={theme} reducedMotion={reducedMotion} />
      <OrbitalProgress />
      <SoundToggle route={route} />
      <SpaceTransition route={route} reducedMotion={reducedMotion} />
      {page ? (
        <div className="content-layer page-layer">
          <Suspense fallback={null}>{page}</Suspense>
          <Footer />
        </div>
      ) : (
        <>
          <Hero
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            entered={entered}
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
            <Interlude />
            <DestinationsIndex selectedId={selected?.id ?? null} onChoose={handleChooseFromIndex} />
            <JournalPreview onRead={(slug) => navigate(`journal/${slug}`)} />
          </main>
          <div className="content-layer" style={{ background: 'var(--section-bg)', transition: 'background 0.9s ease' }}>
            <Footer />
          </div>
        </>
      )}
    </div>
  );
}
