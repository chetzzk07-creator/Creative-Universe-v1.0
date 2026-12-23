import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { destinations, type Destination } from '../data/destinations';
import type { QualitySettings } from '../lib/quality';
import type { Theme } from './UniverseCanvas';
import manifest from '../data/media-manifest.json';
import gsap from 'gsap';
const exhibits = [
  manifest.items.find((m) => m.section === 'photography'),
  manifest.items[0],
  manifest.items.find((m) => m.section === 'motion'),
];
const Universe = lazy(() => import('./UniverseCanvas'));

class SkyBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function Hero({
  theme,
  onToggleTheme,
  entered,
  quality,
  reducedMotion,
  onViewWork,
  onFastPath,
  onEnter,
}: {
  theme: Theme;
  onToggleTheme: () => void;
  entered: boolean;
  quality: QualitySettings;
  reducedMotion: boolean;
  onViewWork: () => void;
  onFastPath: (r: string) => void;
  onEnter: (d: Destination) => void;
}) {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(-1);
  const [visible, setVisible] = useState(true);
  const [gpu, setGpu] = useState(false);
  const flight = useRef({ progress: 0, x: 0, y: 0, entry: entered ? 0 : 1 });
  useEffect(() => {
    const el = root.current!;
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    observer.observe(el);
    if (!reducedMotion && quality.tier !== 'low' && window.WebGL2RenderingContext) setGpu(true);
    return () => observer.disconnect();
  }, [quality.tier, reducedMotion]);
  useEffect(() => {
    if (reducedMotion) return;
    const el = root.current!;
    const ctx = gsap.context(() => {
      if (!entered) gsap.to(flight.current, { entry: 0, duration: 3.55, ease: 'power2.inOut' });
      else flight.current.entry = 0;
      if (entered)
        gsap.fromTo(
          '.arrival',
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, stagger: 0.055, duration: 0.64, ease: 'power3.out' },
        );
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: () => '+=' + el.parentElement!.offsetHeight,
          scrub: true,
        },
      });
      timeline
        .to(flight.current, { progress: 1, duration: 1, ease: 'none' }, 0)
        .to('.sky', { scale: 1.38, xPercent: 6, duration: 1, ease: 'none' }, 0)
        .to('.limb', { scale: 1.4, yPercent: -19, duration: 1, ease: 'none' }, 0)
        .to(
          '.chart,.identity,.mast,.motto',
          { autoAlpha: 0, yPercent: -8, duration: 0.28, ease: 'power1.in' },
          0,
        )
        .to('.flight-canvas', { opacity: 0.18, duration: 0.28 }, 0.17)
        .fromTo(
          '.exhibits img',
          { z: -740, opacity: 0 },
          { opacity: 1, z: 0, stagger: 0.038, duration: 0.32, ease: 'power2.out' },
          0.18,
        )
        .to('.exhibits img', { z: 380, opacity: 0, duration: 0.32, ease: 'power1.in' }, 0.59);
    }, el);
    return () => ctx.revert();
  }, [entered, reducedMotion]);
  return (
    <div className="travel">
      <header
        id="home"
        className="observatory"
        ref={root}
        inert={!entered}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' && !reducedMotion) {
            flight.current.x = e.clientX / window.innerWidth - 0.5;
            flight.current.y = e.clientY / window.innerHeight - 0.5;
          }
        }}
      >
        <div className="sky" style={{ backgroundImage: 'url(/flight/' + theme + '7.webp)' }} />
        <div className="limb" style={{ backgroundImage: 'url(/flight/' + theme + '8.webp)' }} />
        <div className="mast arrival">
          <div>
            CHETZ<small>CREATIVE UNIVERSE</small>
          </div>
          <button onClick={() => onFastPath('journal')}>JOURNAL →</button>
          <button
            className="switcher"
            aria-label="Light universe"
            aria-pressed={theme === 'light'}
            onClick={onToggleTheme}
          >
            LIGHT <i /> DARK
          </button>
        </div>
        <div className="identity">
          <p className="arrival eyebrow">Welcome to</p>
          <h1 className="arrival">
            CHETZ<small>CREATIVE UNIVERSE</small>
          </h1>
          <p className="arrival byline">
            Chetana Kamble <span>·</span> Multidisciplinary creator
          </p>
          <p className="arrival statement">Designing attention, not just graphics.</p>
          <div className="arrival actions">
            <button className="pill-cta" onClick={onViewWork}>
              VIEW WORK <span className="cta-arrow">↓</span>
            </button>
            <button onClick={() => onFastPath('connection-portal')}>CONTACT →</button>
          </div>
        </div>
        <nav className="chart" aria-label="Planetary destinations">
          {destinations.map((d, i) => (
            <button
              key={d.id}
              className="world arrival"
              onClick={() => onEnter(d)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(-1)}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(-1)}
            >
              <span className="anchor" style={{ backgroundImage: 'url(/flight/p' + i + '.webp)' }} />
              <span className="legend">
                <small>{d.index}</small>
                {d.name}
                <em>{d.descriptor}</em>
              </span>
            </button>
          ))}
        </nav>
        {gpu && quality.tier !== 'low' && !reducedMotion && (
          <SkyBoundary>
            <Suspense fallback={null}>
              <Universe
                host={root}
                flight={flight}
                visible={visible}
                active={active}
                quality={quality}
                theme={theme}
              />
            </Suspense>
          </SkyBoundary>
        )}
        <p className="arrival motto">Create. Explore. Experiment. Evolve.</p>
        {!reducedMotion && (
          <div className="exhibits" aria-hidden="true">
            {exhibits.map((item) => (
              <img
                key={item?.id}
                alt=""
                src={item?.thumb ?? item?.poster}
                decoding="async"
                fetchPriority="low"
              />
            ))}
          </div>
        )}
      </header>
    </div>
  );
}
