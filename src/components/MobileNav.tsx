import { useEffect, useState } from 'react';
import { destinations } from '../data/destinations';

/**
 * Phase 5 — thumb-reach bottom navigation for phones.
 * Universe / Work / Planets (sheet) / Contact, safe-area aware.
 * Rendered always; CSS shows it only on small screens.
 */
export default function MobileNav({
  route,
  navigate,
}: {
  route: string;
  navigate: (route: string) => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => setSheetOpen(false), [route]);
  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSheetOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheetOpen]);

  const go = (r: string) => {
    setSheetOpen(false);
    navigate(r);
  };
  const planetActive = destinations.some((d) => d.id === route) || route.startsWith('journal');

  const tab = (
    label: string,
    active: boolean,
    onClick: () => void,
    icon: React.ReactNode,
    ariaLabel: string,
  ) => (
    <button
      type="button"
      className="mobile-nav-tab"
      data-active={active ? 'true' : 'false'}
      aria-current={active ? 'page' : undefined}
      aria-label={ariaLabel}
      onClick={onClick}
    >
      <span className="mobile-nav-icon" aria-hidden="true">{icon}</span>
      <span className="mobile-nav-label">{label}</span>
    </button>
  );

  const ring = (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
      <circle cx="12" cy="12" r="5" />
      <ellipse cx="12" cy="12" rx="10" ry="3.4" transform="rotate(-18 12 12)" />
    </svg>
  );
  const grid = (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
      <rect x="4" y="4" width="7" height="7" rx="1" />
      <rect x="13" y="4" width="7" height="7" rx="1" />
      <rect x="4" y="13" width="7" height="7" rx="1" />
      <rect x="13" y="13" width="7" height="7" rx="1" />
    </svg>
  );
  const orbit = (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
      <circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="8" strokeDasharray="2.5 3" />
      <circle cx="19" cy="7" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  );
  const portal = (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.4">
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );

  return (
    <>
      {sheetOpen && (
        <div className="mobile-sheet-backdrop" onClick={() => setSheetOpen(false)}>
          <div
            className="mobile-sheet"
            role="dialog"
            aria-modal="true"
            aria-label="Planetary destinations"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="eyebrow mobile-sheet-title">Six planets · One universe</p>
            <ul className="mobile-sheet-list">
              {destinations.map((d) => (
                <li key={d.id}>
                  <button
                    type="button"
                    className="mobile-sheet-row"
                    data-active={route === d.id ? 'true' : 'false'}
                    aria-current={route === d.id ? 'page' : undefined}
                    onClick={() => go(d.id)}
                  >
                    <span className="mobile-sheet-index" style={{ color: d.glow }}>{d.index}</span>
                    <span className="mobile-sheet-name">
                      {d.name}
                      <span className="mobile-sheet-desc">{d.descriptor}</span>
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  className="mobile-sheet-row"
                  data-active={route.startsWith('journal') ? 'true' : 'false'}
                  aria-current={route.startsWith('journal') ? 'page' : undefined}
                  onClick={() => go('journal')}
                >
                  <span className="mobile-sheet-index">✦</span>
                  <span className="mobile-sheet-name">
                    JOURNAL
                    <span className="mobile-sheet-desc">Thoughts from space.</span>
                  </span>
                  <span aria-hidden="true">→</span>
                </button>
              </li>
            </ul>
            <button type="button" className="mobile-sheet-close" onClick={() => setSheetOpen(false)}>
              CLOSE
            </button>
          </div>
        </div>
      )}
      <nav className="mobile-nav" aria-label="Primary">
        {tab('Universe', route === '', () => go(''), ring, 'Universe — home')}
        {tab('Work', route === 'design-galaxy', () => go('design-galaxy'), grid, 'Work — Design Galaxy')}
        {tab('Planets', planetActive && route !== 'design-galaxy' && route !== 'connection-portal', () => setSheetOpen((v) => !v), orbit, 'Planets — all destinations')}
        {tab('Contact', route === 'connection-portal', () => go('connection-portal'), portal, 'Contact — Connection Portal')}
      </nav>
    </>
  );
}
