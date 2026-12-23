import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { destinations, links } from '../data/destinations';
import { journalEntries, type JournalEntry } from '../data/journal';
import manifest from '../data/media-manifest.json';
import JournalCover from './JournalCover';

export interface MediaItem {
  id: string;
  section: 'design' | 'photography' | 'motion';
  title: string;
  category?: string;
  story?: string;
  driveFileId?: string;
  width?: number;
  height?: number;
  thumb?: string;
  large?: string;
  poster?: string;
  video?: string;
  durationSec?: number;
}

const items = (manifest as { items: MediaItem[] }).items;
const bySection = (s: MediaItem['section']) => items.filter((i) => i.section === s);

const vistas: Record<string, number> = {
  'creator-planet': 5,
  'design-galaxy': 4,
  'photography-world': 9,
  'motion-moon': 2,
  'future-lab': 1,
  'connection-portal': 1,
  journal: 7,
};

export type Navigate = (route: string) => void;
export interface PageProps {
  navigate: Navigate;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

function PageShell({
  id,
  eyebrow,
  title,
  descriptor,
  navigate,
  theme,
  onToggleTheme,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  descriptor: string;
  navigate: Navigate;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  children: React.ReactNode;
}) {
  const dest = destinations.find((d) => d.id === id);
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!rootRef.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.page-anim',
        { opacity: 0, y: 36 },
        { opacity: 1, y: 0, duration: 1, stagger: 0.12, ease: 'power3.out' },
      );
      gsap.fromTo(
        '.vista',
        { scale: 0.82, opacity: 0 },
        { scale: 1, opacity: 1, duration: 1.6, ease: 'power3.out' },
      );
    }, rootRef);
    return () => ctx.revert();
  }, [id]);
  useEffect(() => {
    const el = rootRef.current!;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.to('.vista', {
        yPercent: 12,
        ease: 'none',
        scrollTrigger: { trigger: '.page-hero', start: 'top top', end: 'bottom top', scrub: true },
      });
      const cards = el.querySelectorAll('.masonry-item,.motion-card,.journal-card,.lab-card,.page-section');
      cards.forEach((card) =>
        gsap.fromTo(
          card,
          { opacity: 0, y: 26, rotateX: 5, transformPerspective: 900 },
          {
            opacity: 1,
            y: 0,
            rotateX: 0,
            duration: 0.65,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: { trigger: card, start: 'top 99%', once: true },
          },
        ),
      );
    }, el);
    return () => ctx.revert();
  }, [id, title]);

  return (
    <div ref={rootRef} className={`page-shell${id === 'design-galaxy' ? ' is-work-first' : ''}`}>
      <nav className="page-nav" aria-label="Universe navigation">
        <button type="button" className="page-wordmark" onClick={() => navigate('')} data-cursor="button">
          <span className="font-display block text-[0.95rem] font-light tracking-[0.38em]">CHETZ</span>
          <span className="mt-0.5 block text-[0.48rem] tracking-[0.52em] text-[var(--ink-faint)]">
            CREATIVE UNIVERSE
          </span>
        </button>
        <div className="page-nav-links">
          {destinations.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => navigate(d.id)}
              aria-current={d.id === id ? 'page' : undefined}
              className={d.id === id ? 'is-active' : ''}
              data-cursor="button"
            >
              {d.index} {d.name}
            </button>
          ))}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={theme === 'light'}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} universe`}
            data-cursor="button"
          >
            {theme === 'dark' ? 'LIGHT ○' : '● DARK'}
          </button>
          <button
            type="button"
            onClick={() => navigate('journal')}
            aria-current={id === 'journal' ? 'page' : undefined}
            className={id === 'journal' ? 'is-active' : ''}
            data-cursor="button"
          >
            JOURNAL
          </button>
        </div>
        <button className="page-switch" onClick={onToggleTheme}>
          {theme === 'dark' ? 'LIGHT' : 'DARK'}
        </button>
      </nav>

      <header className="page-hero">
        <div
          aria-hidden="true"
          className="vista"
          style={{ backgroundImage: 'url(/flight/' + theme + vistas[id] + '.webp)' }}
        />
        <div>
          <p className="eyebrow page-anim">{dest ? dest.index + ' / CHETZ' : eyebrow}</p>
          <h1 className="font-display page-anim page-title">{title}</h1>
          <p className="page-anim mt-4 max-w-xl text-base font-light leading-relaxed text-[var(--ink-soft)]">
            {descriptor}
          </p>
          <button
            type="button"
            className="page-anim mt-8 text-[0.62rem] tracking-[0.32em] text-[var(--ink-soft)] underline-offset-4 hover:text-[var(--ink)] hover:underline"
            onClick={() => navigate('')}
            data-cursor="button"
          >
            ← BACK TO THE UNIVERSE
          </button>
        </div>
      </header>
      <main className="page-body">{children}</main>
    </div>
  );
}

/* ---------------- Creator Planet ---------------- */

const roles = [
  'Graphic Designer',
  'Social Media Creative',
  'Brand Creative',
  'Visual Storyteller',
  'Mobile Photographer',
  'AI Creative Experimenter',
];
const services = [
  'Graphic design',
  'Advertisements',
  'Posters & flyers',
  'Invitations',
  'Branding',
  'Social media campaigns',
  'Product advertisements',
  'Photography & photo editing',
  'Reels & video creatives',
  'AI-assisted visual content',
];
const tools = ['Canva', 'Canva Pro', 'Lightroom', 'AI creative platforms'];

export function CreatorPlanet({ navigate, theme, onToggleTheme }: PageProps) {
  return (
    <PageShell
      id="creator-planet"
      eyebrow="01 — Creator Planet"
      title="ABOUT THE CREATOR"
      descriptor="Chetana Kamble — Chetz. A multidisciplinary creative professional exploring graphic design, branding, social media creativity, visual storytelling, photography, AI-assisted creative production and digital experimentation."
      navigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <section className="recruiter-summary" aria-label="Roles, services and tools at a glance">
        <div className="rs-col">
          <p className="eyebrow">Roles</p>
          <p className="rs-text">
            Graphic Designer · Social Media Creative · Brand Creative · Visual Storyteller · Mobile
            Photographer · AI Creative Experimenter
          </p>
        </div>
        <div className="rs-col">
          <p className="eyebrow">Services</p>
          <p className="rs-text">
            Graphic design · Branding · Social media campaigns · Posters &amp; advertisements · Photography ·
            Reels &amp; video creatives · AI-assisted visuals
          </p>
        </div>
        <div className="rs-col">
          <p className="eyebrow">Tools</p>
          <p className="rs-text">Canva · Canva Pro · Lightroom · AI creative platforms</p>
        </div>
        <div className="rs-col rs-open">
          <p className="eyebrow">Open to</p>
          <p className="rs-text">
            Agencies, brands, clients, recruiters &amp; collaborators — including international opportunities.
          </p>
          <div className="rs-actions">
            <button
              type="button"
              className="fast-path-link"
              onClick={() => navigate('design-galaxy')}
              data-cursor="button"
            >
              VIEW WORK ↓
            </button>
            <button
              type="button"
              className="fast-path-link"
              onClick={() => navigate('connection-portal')}
              data-cursor="button"
            >
              HIRE / CONTACT
            </button>
          </div>
        </div>
      </section>
      <section className="page-section">
        <h2 className="font-editorial page-h2 italic">Designing attention, not just graphics.</h2>
        <p className="page-copy">
          I love exploring visual ideas, experimenting with technology, learning new creative techniques and
          turning ordinary concepts into visually interesting experiences. This universe is how I organise
          that practice: every planet is a different side of my creativity, and every project is an idea made
          visible.
        </p>
        <p className="page-copy">
          My philosophy is simple — <strong>CREATE. EXPLORE. EXPERIMENT. EVOLVE.</strong> I want to work with
          creative agencies, brands, clients, recruiters and collaborators, including international
          opportunities, and to keep growing as a creator who can imagine an idea, design it, communicate it,
          build it and bring it to life.
        </p>
      </section>
      <section className="page-section">
        <p className="eyebrow">Professional identity</p>
        <div className="chip-row">
          {roles.map((r) => (
            <span key={r} className="chip">
              {r}
            </span>
          ))}
        </div>
      </section>
      <section className="page-section">
        <p className="eyebrow">Services</p>
        <div className="chip-row">
          {services.map((s) => (
            <span key={s} className="chip">
              {s}
            </span>
          ))}
        </div>
      </section>
      <section className="page-section">
        <p className="eyebrow">Creative tools</p>
        <div className="chip-row">
          {tools.map((t) => (
            <span key={t} className="chip">
              {t}
            </span>
          ))}
        </div>
        <button
          type="button"
          className="pill-cta mt-12"
          onClick={() => navigate('connection-portal')}
          data-cursor="button"
        >
          CONNECT WITH ME{' '}
          <span className="cta-arrow" aria-hidden="true">
            →
          </span>
        </button>
      </section>
    </PageShell>
  );
}

/* ---------------- Galleries + lightbox ---------------- */

function Lightbox({
  list,
  index,
  onClose,
  onStep,
}: {
  list: MediaItem[];
  index: number;
  onClose: () => void;
  onStep: (dir: 1 | -1) => void;
}) {
  const item = list[index];
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onStep(1);
      if (e.key === 'ArrowLeft') onStep(-1);
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = dialogRef.current.querySelectorAll<HTMLElement>('button');
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [onClose, onStep]);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  if (!item) return null;
  return createPortal(
    <div
      ref={dialogRef}
      className="lightbox"
      data-lenis-prevent=""
      role="dialog"
      aria-modal="true"
      aria-label={`${item.title} — fullscreen view`}
      onClick={onClose}
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (t) touchRef.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        const start = touchRef.current;
        touchRef.current = null;
        if (!start) return;
        const t = e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - start.x;
        const dy = t.clientY - start.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) onStep(dx < 0 ? 1 : -1);
        else if (dy > 90 && Math.abs(dy) > Math.abs(dx) * 1.4) onClose();
      }}
    >
      <button
        ref={closeRef}
        type="button"
        className="lightbox-close"
        onClick={onClose}
        aria-label="Close fullscreen view"
        data-cursor="button"
      >
        ✕
      </button>
      <button
        type="button"
        className="lightbox-nav prev"
        aria-label="Previous image"
        data-cursor="button"
        onClick={(e) => {
          e.stopPropagation();
          onStep(-1);
        }}
      >
        ←
      </button>
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={item.large ?? item.thumb} alt={item.story ? `${item.title} — ${item.story}` : item.title} />
        <figcaption>
          <span className="lightbox-title">
            {item.title}
            {item.category ? ` · ${item.category}` : ''} · {index + 1} / {list.length}
          </span>
          {item.story ? <span className="lightbox-story">{item.story}</span> : null}
          <span className="lightbox-swipe-hint" aria-hidden="true">
            Swipe to explore · swipe down to close
          </span>
        </figcaption>
      </figure>
      <button
        type="button"
        className="lightbox-nav next"
        aria-label="Next image"
        data-cursor="button"
        onClick={(e) => {
          e.stopPropagation();
          onStep(1);
        }}
      >
        →
      </button>
    </div>,
    document.body,
  );
}

function Gallery({ section, label }: { section: 'design' | 'photography'; label: string }) {
  const list = useMemo(() => bySection(section), [section]);
  const [open, setOpen] = useState<number | null>(null);
  const close = useCallback(() => setOpen(null), []);
  const step = useCallback(
    (dir: 1 | -1) => setOpen((cur) => (cur === null ? cur : (cur + dir + list.length) % list.length)),
    [list.length],
  );
  return (
    <>
      <p className="eyebrow mb-8">
        {list.length} {label} — select any piece to view fullscreen
      </p>
      <div className="masonry">
        {list.map((item, i) => (
          <button
            key={item.id}
            type="button"
            className="masonry-item"
            onClick={() => setOpen(i)}
            aria-label={`View ${item.title} fullscreen`}
            data-cursor="image"
          >
            <img
              src={item.thumb}
              alt={item.story ? `${item.title} — ${item.story}` : item.title}
              loading={i < 4 ? 'eager' : 'lazy'}
              decoding="async"
              width={item.width}
              height={item.height}
            />
            <span className="masonry-caption">
              {item.title}
              {item.category ? <span className="masonry-cat">{item.category}</span> : null}
            </span>
          </button>
        ))}
      </div>
      {open !== null && <Lightbox list={list} index={open} onClose={close} onStep={step} />}
    </>
  );
}

export function DesignGalaxy({ navigate, theme, onToggleTheme }: PageProps) {
  return (
    <PageShell
      id="design-galaxy"
      eyebrow="02 — Design Galaxy"
      title="DESIGN GALAXY"
      descriptor="Graphic design that connects ideas to life — branding, social media creatives, posters, advertisements and campaign work from my selected collection."
      navigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <Gallery section="design" label="selected works" />
    </PageShell>
  );
}

export function PhotographyWorld({ navigate, theme, onToggleTheme }: PageProps) {
  return (
    <PageShell
      id="photography-world"
      eyebrow="03 — Photography World"
      title="PHOTOGRAPHY WORLD"
      descriptor="Photos that tell stories — mobile photography, everyday observations, travel frames and Lightroom edits. Shot by still, kept frame by frame."
      navigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <Gallery section="photography" label="photographs" />
    </PageShell>
  );
}

/* ---------------- Motion Moon ---------------- */

function MotionCard({ item }: { item: MediaItem }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);
  // Every Motion Moon reel is portrait 9:16. Keep its true frame: never
  // force it into a landscape/4:5 box with object-fit:cover (that zoom-crops).
  const ratio = item.width && item.height ? `${item.width} / ${item.height}` : '9 / 16';

  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    setFailed(false);
    // Call play() synchronously inside the tap gesture. Mounting a fresh
    // autoPlay <video> after setState loses the gesture on iOS/Android,
    // which left videos paused / "not playing properly".
    const attempt = video.play();
    if (attempt) attempt.catch(() => setFailed(true));
    setStarted(true);
  };

  return (
    <article className="motion-card">
      <div className="motion-frame" style={{ aspectRatio: ratio }}>
        <video
          ref={videoRef}
          src={item.video}
          poster={item.poster}
          controls={started}
          playsInline
          preload="none"
          aria-label={item.title}
          onPlay={() => setStarted(true)}
          onError={() => setFailed(true)}
        />
        {!started && (
          <button
            type="button"
            className="motion-poster"
            onClick={play}
            aria-label={`Play ${item.title}`}
            data-cursor="button"
          >
            <img src={item.poster} alt="" loading="lazy" decoding="async" />
            <span className="motion-play" aria-hidden="true">
              ▶
            </span>
          </button>
        )}
        {failed && (
          <button type="button" className="motion-retry" onClick={play} data-cursor="button">
            Tap to retry
          </button>
        )}
      </div>
      <p className="motion-title">
        {item.title}
        {item.durationSec ? <span> · {Math.round(item.durationSec)}s</span> : null}
      </p>
      {item.category ? <p className="motion-cat">{item.category}</p> : null}
      {item.story ? <p className="motion-story">{item.story}</p> : null}
    </article>
  );
}

export function MotionMoon({ navigate, theme, onToggleTheme }: PageProps) {
  const list = bySection('motion');
  return (
    <PageShell
      id="motion-moon"
      eyebrow="04 — Motion Moon"
      title="MOTION MOON"
      descriptor="Videos & motion work — reels, promotional videos, AI video creatives and experimental short-form storytelling. Select a poster to play."
      navigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <p className="eyebrow mb-8">{list.length} videos</p>
      <div className="motion-grid">
        {list.map((item) => (
          <MotionCard key={item.id} item={item} />
        ))}
      </div>
    </PageShell>
  );
}

/* ---------------- Future Lab ---------------- */

const repos = [
  {
    name: 'Creative-Universe-v1.0',
    url: 'https://github.com/chetzzk07-creator/Creative-Universe-v1.0',
    description:
      'This universe itself — the immersive, cinematic, interactive portfolio you are exploring right now, built with React, Three.js and GSAP.',
    tag: 'This website',
  },
  {
    name: 'chetana-portfolio',
    url: 'https://github.com/chetzzk07-creator/chetana-portfolio',
    description:
      'A creative graphic design portfolio showcasing branding, visual design, social media creatives, photography, and AI-powered visual projects.',
    tag: 'Portfolio experiment',
  },
  {
    name: 'chetzzk07-creator.github.io',
    url: 'https://github.com/chetzzk07-creator/chetzzk07-creator.github.io',
    description:
      'My GitHub Pages site — an earlier home for my work on the web, kept live as part of the journey.',
    tag: 'GitHub Pages',
  },
];

export function FutureLab({ navigate, theme, onToggleTheme }: PageProps) {
  return (
    <PageShell
      id="future-lab"
      eyebrow="05 — Future Lab"
      title="FUTURE LAB"
      descriptor="Experiments & concepts — websites, GitHub projects, prototypes and interactive ideas. Real repositories, real links, always evolving."
      navigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <div className="lab-grid">
        {repos.map((repo) => (
          <article key={repo.name} className="lab-card">
            <div className="lab-browser" aria-hidden="true">
              <span />
              <span />
              <span />
              <p>github.com/chetzzk07-creator/{repo.name}</p>
            </div>
            <p className="eyebrow mt-6">{repo.tag}</p>
            <h2 className="font-display mt-3 text-xl font-light tracking-[0.14em]">{repo.name}</h2>
            <p className="mt-3 text-sm font-light leading-relaxed text-[var(--ink-soft)]">
              {repo.description}
            </p>
            <a className="lab-link" href={repo.url} target="_blank" rel="noreferrer" data-cursor="button">
              OPEN REPOSITORY →
            </a>
          </article>
        ))}
      </div>
      <p className="page-copy mt-12">
        More experiments are always in orbit. Follow the building in public on{' '}
        <a
          className="footer-link"
          href="https://github.com/chetzzk07-creator"
          target="_blank"
          rel="noreferrer"
        >
          GitHub — chetzzk07-creator
        </a>
        .
      </p>
    </PageShell>
  );
}

/* ---------------- Journal ---------------- */

export function JournalIndex({ navigate, theme, onToggleTheme }: PageProps) {
  return (
    <PageShell
      id="journal"
      eyebrow="Journal — Thoughts from Space"
      title="JOURNAL"
      descriptor="Stories, ideas & inspirations from my creative journey — the thinking behind the work, written from inside the universe."
      navigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <div className="journal-grid">
        {journalEntries.map((entry) => (
          <article key={entry.slug} className="journal-card">
            <JournalCover entry={entry} />
            <p className="eyebrow mt-6">
              Entry {entry.number} · {entry.readingTime}
            </p>
            <h2 className="font-editorial mt-3 text-2xl italic">{entry.title}</h2>
            <p className="mt-3 text-sm font-light leading-relaxed text-[var(--ink-soft)]">{entry.subtitle}</p>
            <button
              type="button"
              className="lab-link"
              onClick={() => navigate(`journal/${entry.slug}`)}
              data-cursor="button"
            >
              READ STORY →
            </button>
          </article>
        ))}
      </div>
    </PageShell>
  );
}

export function JournalArticle({ slug, navigate, theme, onToggleTheme }: { slug: string } & PageProps) {
  const entry = journalEntries.find((e) => e.slug === slug) ?? journalEntries[0];
  return (
    <PageShell
      id="journal"
      eyebrow={`Journal — Entry ${entry.number} · ${entry.readingTime}`}
      title={entry.title.toUpperCase()}
      descriptor={entry.subtitle}
      navigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <JournalCover entry={entry} large />
      <article className="article-body">
        {entry.intro.map((p, i) => (
          <p key={i} className={i === 0 ? 'article-lede' : undefined}>
            {p}
          </p>
        ))}
        {entry.sections.map((section) => (
          <section key={section.heading}>
            <h2 className="font-editorial article-h2 italic">{section.heading}</h2>
            {section.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>
        ))}
        <p className="article-closing">{entry.closing}</p>
        <p className="eyebrow mt-14">Create. Explore. Experiment. Evolve.</p>
        <div className="mt-8 flex flex-wrap gap-4">
          <button type="button" className="pill-cta" onClick={() => navigate('journal')} data-cursor="button">
            ALL STORIES{' '}
            <span className="cta-arrow" aria-hidden="true">
              →
            </span>
          </button>
          <button type="button" className="pill-cta" onClick={() => navigate('')} data-cursor="button">
            BACK TO THE UNIVERSE{' '}
            <span className="cta-arrow" aria-hidden="true">
              →
            </span>
          </button>
        </div>
      </article>
    </PageShell>
  );
}

/* ---------------- Connection Portal ---------------- */

export function ConnectionPortal({ navigate, theme, onToggleTheme }: PageProps) {
  return (
    <PageShell
      id="connection-portal"
      eyebrow="06 — Connection Portal"
      title="CONNECTION PORTAL"
      descriptor="Let's connect — for agencies, brands, clients, recruiters, collaborators and international opportunities."
      navigate={navigate}
      theme={theme}
      onToggleTheme={onToggleTheme}
    >
      <h2 className="font-editorial page-h2 italic">Let&apos;s create something amazing together.</h2>
      <ul className="connect-list">
        {links.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              target={link.href.startsWith('http') ? '_blank' : undefined}
              rel={link.href.startsWith('http') ? 'noreferrer' : undefined}
              data-cursor="button"
            >
              <span>{link.label}</span>
              <span aria-hidden="true">→</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="page-copy mt-12">
        Designing attention, not just graphics. Create. Explore. Experiment. Evolve.
      </p>
    </PageShell>
  );
}
