import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import Hero from './components/Hero';
import Intro from './components/Intro';
import { useQuality } from './lib/quality';
const Cursor = lazy(() => import('./components/Cursor'));
import ScrollCosmos, { OrbitalProgress } from './components/ScrollCosmos';
import MobileNav from './components/MobileNav';
import { PlanetBackground, SoundToggle, SpaceTransition } from './components/Ambience';
const DestinationsIndex = lazy(() =>
  import('./components/Sections').then((m) => ({ default: m.DestinationsIndex })),
);
const FeaturedWork = lazy(() => import('./components/Sections').then((m) => ({ default: m.FeaturedWork })));
const Footer = lazy(() => import('./components/Sections').then((m) => ({ default: m.Footer })));
const Interlude = lazy(() => import('./components/Sections').then((m) => ({ default: m.Interlude })));
const JournalPreview = lazy(() =>
  import('./components/Sections').then((m) => ({ default: m.JournalPreview })),
);
const CreatorPlanet = lazy(() => import('./components/Pages').then((m) => ({ default: m.CreatorPlanet })));
const DesignGalaxy = lazy(() => import('./components/Pages').then((m) => ({ default: m.DesignGalaxy })));
const PhotographyWorld = lazy(() =>
  import('./components/Pages').then((m) => ({ default: m.PhotographyWorld })),
);
const MotionMoon = lazy(() => import('./components/Pages').then((m) => ({ default: m.MotionMoon })));
const FutureLab = lazy(() => import('./components/Pages').then((m) => ({ default: m.FutureLab })));
const ConnectionPortal = lazy(() =>
  import('./components/Pages').then((m) => ({ default: m.ConnectionPortal })),
);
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

class HeroBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    /* drei Html label unmount glitch must never blank the site */
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const KNOWN_ROUTES = [
  '',
  'creator-planet',
  'design-galaxy',
  'photography-world',
  'motion-moon',
  'future-lab',
  'connection-portal',
  'journal',
];
function routeFromHash(): string {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return hash === 'home' || hash === 'destinations' ? '' : hash;
}

export default function App() {
  const [route, setRoute] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const r = routeFromHash();
    return KNOWN_ROUTES.includes(r) || r.startsWith('journal/') ? r : '';
  });
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [reducedMotion] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [introDone, setIntroDone] = useState(() => {
    if (route || reducedMotion) return true;
    try {
      return localStorage.getItem('chetz-intro-seen') === '1';
    } catch {
      return false;
    }
  });
  const finishIntro = useCallback(() => {
    try {
      localStorage.setItem('chetz-intro-seen', '1');
    } catch {}
    setIntroDone(true);
  }, []);
  useEffect(() => {
    if (route) finishIntro();
  }, [route, finishIntro]);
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
    if (reducedMotion || !introDone || navigator.maxTouchPoints > 0 || matchMedia("(pointer: coarse)").matches) return;
    // Touch devices use native scrolling.
    const lenis = new Lenis({
      lerp: quality.tier === 'high' ? 0.085 : 0.12,
      smoothWheel: true,
      wheelMultiplier: 0.92,
      syncTouch: false,
    });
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
  }, [reducedMotion, quality.tier, introDone]);

  // Scroll-triggered editorial reveals below the hero.
  useLayoutEffect(() => {
    if (reducedMotion || route) return;
    const animations: gsap.core.Tween[] = [];
    const seen = new WeakSet<Element>();
    const scan = () => {
      document.querySelectorAll<HTMLElement>('.reveal').forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        animations.push(
          gsap.fromTo(
            el,
            { opacity: 0, y: 32 },
            {
              opacity: 1,
              y: 0,
              duration: 0.78,
              ease: 'power3.out',
              scrollTrigger: { trigger: el, start: 'top 96%', once: true },
            },
          ),
        );
      });
      ScrollTrigger.refresh();
    };
    const observer = new MutationObserver(scan);
    const main = document.querySelector('main');
    if (main) observer.observe(main, { childList: true, subtree: true });
    scan();
    return () => {
      observer.disconnect();
      animations.forEach((a) => {
        a.scrollTrigger?.kill();
        a.revert();
      });
    };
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

  const navigate = useCallback(
    (next: string) => {
      const target = next ? `#/${next}` : '#/';
      const go = () => {
        if (window.location.hash === target || (!next && !route)) {
          setRoute(next);
          lenisRef.current?.scrollTo(0, { immediate: true });
          window.scrollTo({ top: 0 });
        } else {
          window.location.hash = target;
        }
      };
      if (next && !route) {
        ScrollTrigger.getAll().forEach((t) => t.kill(true));

        window.setTimeout(go, 90);
      } else go();
    },
    [route],
  );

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
        if (h1) {
          h1.tabIndex = -1;
          h1.focus({ preventScroll: true });
        }
      }, 350);
      return () => window.clearTimeout(t);
    }
  }, [route]);

  useEffect(() => {
    const onHash = () => {
      // GSAP pin-spacer reparents the hero; kill triggers (restoring DOM)
      // before React unmounts it, else removeChild blanks the app.
      ScrollTrigger.getAll().forEach((t) => t.kill(true));
      const r = routeFromHash();
      if (!KNOWN_ROUTES.includes(r) && !r.startsWith('journal/')) {
        window.history.replaceState(null, '', '#/');
        setRoute('');
      } else setRoute(r);
      window.scrollTo({ top: 0 });
      if (lenisRef.current) lenisRef.current.scrollTo(0, { immediate: true });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const handleChooseFromIndex = useCallback((d: Destination) => navigate(d.id), [navigate]);

  const pageProps = {
    navigate,
    theme,
    onToggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
  };
  const page = (() => {
    switch (route) {
      case 'creator-planet':
        return <CreatorPlanet {...pageProps} />;
      case 'design-galaxy':
        return <DesignGalaxy {...pageProps} />;
      case 'photography-world':
        return <PhotographyWorld {...pageProps} />;
      case 'motion-moon':
        return <MotionMoon {...pageProps} />;
      case 'future-lab':
        return <FutureLab {...pageProps} />;
      case 'connection-portal':
        return <ConnectionPortal {...pageProps} />;
      case 'journal':
        return <JournalIndex {...pageProps} />;
      default:
        if (route.startsWith('journal/')) {
          return <JournalArticle slug={route.slice('journal/'.length)} {...pageProps} />;
        }
        return null;
    }
  })();

  return (
    <div>
      {!page && !introDone && <Intro theme={theme} onDone={finishIntro} />}
      <Suspense fallback={null}>
        <Cursor theme={theme} />
      </Suspense>
      {!page && <ScrollCosmos theme={theme} reducedMotion={reducedMotion} quality={quality} />}
      {page && (
        <PlanetBackground route={route} theme={theme} reducedMotion={reducedMotion} quality={quality} />
      )}
      <OrbitalProgress />
      {introDone && <SoundToggle route={route} />}
      {(introDone || page) && <MobileNav route={route} navigate={navigate} />}
      <SpaceTransition route={route} reducedMotion={reducedMotion} quality={quality} />
      {page ? (
        <div className="content-layer page-layer">
          <Suspense fallback={null}>{page}</Suspense>
          <Suspense fallback={null}>
            <Footer compact={route === 'connection-portal'} />
          </Suspense>
        </div>
      ) : (
        <>
          <HeroBoundary>
            <Hero
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              entered={introDone}
              quality={quality}
              reducedMotion={reducedMotion}
              onEnter={(d) => navigate(d.id)}
              onFastPath={(r) => navigate(r)}
              onViewWork={() => scrollTo('#featured-work')}
            />
          </HeroBoundary>
          <main
            inert={!introDone}
            className="content-layer"
            style={{ background: 'var(--section-bg)', transition: 'background 0.9s ease' }}
          >
            <Suspense fallback={null}>
              <FeaturedWork onChoose={handleChooseFromIndex} />
            </Suspense>
            <Suspense fallback={null}>
              <Interlude />
            </Suspense>
            <Suspense fallback={null}>
              <DestinationsIndex selectedId={null} onChoose={handleChooseFromIndex} />
            </Suspense>
            <Suspense fallback={null}>
              <JournalPreview onRead={(slug) => navigate(`journal/${slug}`)} />
            </Suspense>
          </main>
          <div
            inert={!introDone}
            className="content-layer"
            style={{ background: 'var(--section-bg)', transition: 'background 0.9s ease' }}
          >
            <Suspense fallback={null}>
              <Footer />
            </Suspense>
          </div>
        </>
      )}
    </div>
  );
}
