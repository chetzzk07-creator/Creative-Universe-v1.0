import JournalCover from './JournalCover';
import manifest from '../data/media-manifest.json';
const designCount = manifest.items.filter((item) => item.section === 'design').length;
import { destinations, links, type Destination } from '../data/destinations';
import { journalEntries } from '../data/journal';

/**
 * Below-the-hero editorial sections for the homepage preview: the board's
 * scroll-animation interlude, the destinations index (navigation only —
 * names and the board's own descriptors, no invented content), the Journal
 * titles from the brief, and a footer with real links only.
 */

const featuredProjects = [
  {
    id: 'design-galaxy',
    index: '02',
    name: 'DESIGN GALAXY',
    count: designCount + ' designs',
    image: '/media/design/01-thumb.webp',
    alt: 'Selected graphic design work from Design Galaxy',
    brief:
      'Graphic design work — posters, social creatives and visual communication, gathered as one planet in the universe.',
    role: 'Graphic designer · Brand creative · Social media creative',
    work: 'Invitations, campaign graphics and social posts.',
    result: 'A selection of ' + designCount + ' designs in Design Galaxy.',
  },
  {
    id: 'photography-world',
    index: '03',
    name: 'PHOTOGRAPHY WORLD',
    count: '72 frames',
    image: '/media/photography/frame-001-thumb.webp',
    alt: 'Photograph from Photography World',
    brief: 'Photos that tell stories — mobile photography and visual storytelling from Shot By Still.',
    role: 'Mobile photographer · Visual storyteller',
    work: '72 frames, presented as a single photographic world.',
    result: 'A collection of 72 mobile photographs in Photography World.',
  },
  {
    id: 'motion-moon',
    index: '04',
    name: 'MOTION MOON',
    count: '16 motion pieces',
    image: '/media/motion/01-poster.webp',
    alt: 'Poster frame from a Motion Moon video',
    brief: 'Videos and motion work — reels and moving pieces that carry the design into time.',
    role: 'Social media creative · Visual storyteller · AI creative experimenter',
    work: '16 motion pieces with posters, click-to-play.',
    result: '16 videos available to play in Motion Moon.',
  },
];

export function FeaturedWork({ onChoose }: { onChoose: (d: Destination) => void }) {
  return (
    <section
      id="featured-work"
      aria-label="Featured work"
      className="featured-work relative px-[6%] pt-24 pb-10 sm:pt-32"
    >
      <div className="reveal flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="eyebrow">Featured work — start here</h2>
        <p className="text-[0.6rem] tracking-[0.34em] text-[var(--ink-faint)] uppercase">
          {designCount} designs · 72 frames · 16 motion pieces
        </p>
      </div>
      <p className="reveal mt-5 max-w-2xl text-base leading-relaxed font-light text-[var(--ink-soft)]">
        A selection of my designs, mobile photographs and motion work.
      </p>
      <div className="featured-grid mt-12">
        {featuredProjects.map((project) => {
          const destination = destinations.find((d) => d.id === project.id);
          return (
            <article key={project.id} className="featured-card reveal">
              <button
                className="art-frame"
                onClick={() => destination && onChoose(destination)}
                aria-label={'Open ' + project.name}
              >
                <img
                  src={project.image}
                  alt={project.alt}
                  loading="lazy"
                  decoding="async"
                  width="640"
                  height="800"
                />
              </button>
              <div className="featured-card-body">
                <p className="text-[0.62rem] tracking-[0.4em] text-[var(--ink-faint)]">
                  {project.index} · {project.count.toUpperCase()}
                </p>
                <h3 className="font-display mt-3 text-xl font-light tracking-[0.18em]">{project.name}</h3>
                <dl className="featured-facts">
                  <div>
                    <dt>Brief</dt>
                    <dd>{project.brief}</dd>
                  </div>
                  <div>
                    <dt>Role</dt>
                    <dd>{project.role}</dd>
                  </div>
                  <div>
                    <dt>Work</dt>
                    <dd>{project.work}</dd>
                  </div>
                  <div>
                    <dt>Result</dt>
                    <dd>{project.result}</dd>
                  </div>
                </dl>
                {destination && (
                  <button
                    type="button"
                    className="lab-link featured-enter"
                    onClick={() => onChoose(destination)}
                    data-cursor="button"
                  >
                    ENTER {project.name} →
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function Interlude() {
  return (
    <section aria-label="Design philosophy" className="relative px-[6%] py-28 sm:py-40">
      <div className="flyover" aria-hidden="true" />
      <p className="eyebrow reveal">The philosophy</p>
      <h2
        className="font-display reveal mt-6 max-w-5xl font-light leading-[1.08] tracking-[0.06em]"
        style={{ fontSize: 'clamp(2rem, 5.2vw, 4.3rem)' }}
      >
        DESIGN IS INTELLIGENCE
        <br />
        MADE <span className="font-editorial italic tracking-normal">visible.</span>
      </h2>
      <p className="reveal mt-8 max-w-xl text-[0.7rem] leading-[2] font-light tracking-[0.3em] text-[var(--ink-soft)] uppercase">
        Designing attention, not just graphics.
      </p>
      <p className="reveal mt-5 max-w-xl text-base leading-relaxed font-light text-[var(--ink-soft)]">
        I am Chetana Kamble — Chetz — a multidisciplinary creative professional working across graphic design,
        branding, social media creativity, visual storytelling, photography and AI-assisted creative
        production. Every planet in this universe is a different side of that practice.
      </p>
    </section>
  );
}

export function DestinationsIndex({
  selectedId,
  onChoose,
}: {
  selectedId: string | null;
  onChoose: (d: Destination) => void;
}) {
  return (
    <section id="destinations" aria-label="Destinations index" className="relative px-[6%] pb-28 sm:pb-36">
      <div className="reveal flex flex-wrap items-baseline justify-between gap-4">
        <h2 className="eyebrow">The destinations — index</h2>
        <p className="text-[0.6rem] tracking-[0.34em] text-[var(--ink-faint)] uppercase">
          Six planets · One universe
        </p>
      </div>
      <div className="mt-8 border-b border-[var(--hairline)]">
        {destinations.map((d) => (
          <button
            key={d.id}
            type="button"
            id={`index-${d.id}`}
            className="index-row reveal"
            style={{ '--row-glow': d.glow } as React.CSSProperties}
            onClick={() => onChoose(d)}
            aria-pressed={selectedId === d.id}
            data-cursor="button"
          >
            <span className="text-[0.66rem] tracking-[0.34em] text-[var(--ink-faint)]">{d.index}</span>
            <span>
              <span className="row-name block" style={{ fontSize: 'clamp(1.35rem, 3.6vw, 2.6rem)' }}>
                {d.name}
              </span>
              <span className="mt-1 block text-sm font-light text-[var(--ink-soft)]">{d.descriptor}</span>
            </span>
            <span aria-hidden="true" className="text-lg font-light text-[var(--ink-faint)]">
              {'→'}
            </span>
          </button>
        ))}
      </div>
      <p className="reveal mt-6 text-[0.62rem] leading-relaxed tracking-[0.22em] text-[var(--ink-faint)] uppercase">
        Select a destination to enter its planet.
      </p>
    </section>
  );
}

export function JournalPreview({ onRead }: { onRead: (slug: string) => void }) {
  return (
    <section
      id="journal"
      aria-label="Journal — Thoughts from Space"
      className="relative px-[6%] pb-28 sm:pb-36"
    >
      <p className="eyebrow reveal">Journal — Thoughts from Space</p>
      <h2
        className="font-editorial reveal mt-6 max-w-3xl font-normal italic"
        style={{ fontSize: 'clamp(1.8rem, 4.4vw, 3.4rem)', lineHeight: 1.15 }}
      >
        Stories, ideas &amp; inspirations from my creative journey.
      </h2>
      <div className="mt-12 grid gap-px overflow-hidden rounded-sm border border-[var(--hairline)] bg-[var(--hairline)] md:grid-cols-3">
        {journalEntries.map((entry) => (
          <article
            key={entry.slug}
            className="reveal bg-[var(--charcoal)] p-8 transition-colors duration-700"
          >
            <JournalCover entry={entry} />
            <p className="mt-5 text-[0.62rem] tracking-[0.4em] text-[var(--ink-faint)]">
              ENTRY {entry.number} · {entry.readingTime}
            </p>
            <h3 className="font-display mt-5 text-lg leading-snug font-light tracking-[0.16em]">
              {entry.title.toUpperCase()}
            </h3>
            <p className="mt-3 text-sm leading-relaxed font-light text-[var(--ink-soft)]">{entry.subtitle}</p>
            <button
              type="button"
              className="lab-link"
              onClick={() => onRead(entry.slug)}
              data-cursor="button"
            >
              READ STORY →
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}

export function Footer({ compact = false }: { compact?: boolean }) {
  if (compact) {
    // Connection Portal already shows the heading, links and tagline —
    // footer stays minimal there so nothing repeats.
    return (
      <footer className="relative border-t border-[var(--hairline)] px-[6%] py-10">
        <div className="flex flex-wrap items-center justify-between gap-4 text-[0.58rem] tracking-[0.3em] text-[var(--ink-faint)] uppercase">
          <p>© {new Date().getFullYear()} Chetana Kamble (Chetz)</p>
          <p>CHETZ CREATIVE UNIVERSE</p>
        </div>
      </footer>
    );
  }
  return (
    <footer className="relative border-t border-[var(--hairline)] px-[6%] pt-16 pb-10">
      <div className="flex flex-wrap items-start justify-between gap-12">
        <div>
          <p className="font-display text-lg font-light tracking-[0.38em]">CHETZ</p>
          <p className="mt-1 text-[0.52rem] tracking-[0.52em] text-[var(--ink-faint)]">CREATIVE UNIVERSE</p>
          <p className="font-editorial mt-6 text-xl italic text-[var(--ink-soft)]">
            Let&apos;s create something amazing together.
          </p>
          <p className="mt-4 text-[0.62rem] tracking-[0.36em] text-[var(--ink-faint)] uppercase">
            Create. Explore. Experiment. Evolve.
          </p>
        </div>
        <nav aria-label="Connection portal links">
          <p className="eyebrow">Connection Portal</p>
          <ul className="mt-5 space-y-3">
            {links.map((link) => (
              <li key={link.href}>
                <a
                  className="footer-link text-sm font-light"
                  href={link.href}
                  target={link.href.startsWith('http') ? '_blank' : undefined}
                  rel={link.href.startsWith('http') ? 'noreferrer' : undefined}
                  data-cursor="button"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--hairline)] pt-6 text-[0.58rem] tracking-[0.3em] text-[var(--ink-faint)] uppercase">
        <p>© {new Date().getFullYear()} Chetana Kamble (Chetz)</p>
        <p>Designing attention, not just graphics.</p>
      </div>
    </footer>
  );
}
