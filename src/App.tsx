import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import Hero from './components/Hero';
import Loader from './components/Loader';
import Cursor from './components/Cursor';
import { DestinationsIndex, Footer, Interlude, JournalPreview } from './components/Sections';
import type { Destination } from './data/destinations';
import type { Theme } from './components/UniverseCanvas';

gsap.registerPlugin(ScrollTrigger);

function initialTheme(): Theme {
  if (typeof document !== 'undefined') {
    return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
  }
  return 'dark';
}

export default function App() {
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
    const lenis = new Lenis({ duration: 1.25, smoothWheel: true });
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
        gsap.fromTo(
          el,
          { opacity: 0, y: 44 },
          {
            opacity: 1,
            y: 0,
            duration: 1.1,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 88%' },
          },
        );
      });
    });
    return () => ctx.revert();
  }, [reducedMotion]);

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

  const handleChooseFromIndex = useCallback(
    (d: Destination) => {
      setSelected(d);
      scrollTo('#home');
    },
    [scrollTo],
  );

  return (
    <div>
      <Loader reducedMotion={reducedMotion} onDone={() => setEntered(true)} />
      <Cursor />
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
      />
      <main style={{ background: 'var(--section-bg)', transition: 'background 0.9s ease' }}>
        <Interlude />
        <DestinationsIndex selectedId={selected?.id ?? null} onChoose={handleChooseFromIndex} />
        <JournalPreview />
      </main>
      <div style={{ background: 'var(--section-bg)', transition: 'background 0.9s ease' }}>
        <Footer />
      </div>
    </div>
  );
}
