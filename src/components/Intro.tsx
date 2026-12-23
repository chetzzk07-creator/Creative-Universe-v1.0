import { useLayoutEffect, useRef } from 'react';
import { unlockAmbience } from './Ambience';
import { useState } from 'react';
import type { Theme } from './UniverseCanvas';
export default function Intro({ theme, onDone }: { theme: Theme; onDone: () => void }) {
  const [music, setMusic] = useState(false);
  const done = useRef(onDone);
  done.current = onDone;
  const skip = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') done.current();
    };
    const timeout = setTimeout(() => done.current(), 3600);
    window.addEventListener('keydown', key);
    skip.current?.focus({ preventScroll: true });
    const html = document.documentElement;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = '';
      window.removeEventListener('keydown', key);
      clearTimeout(timeout);
    };
  }, []);
  return (
    <div
      className="intro-root departure"
      role="dialog"
      aria-modal="true"
      aria-label="CHETZ Creative Universe intro"
    >
      <div className="horizon" style={{ backgroundImage: 'url(/flight/' + theme + '8.webp)' }} />
      <div className="signature">
        CHETZ<small>Chetana Kamble · Multidisciplinary creator</small>
      </div>
      {!music && (
        <button
          className="score-start"
          onClick={() => {
            try {
              localStorage.setItem('chetz-sound', 'on');
            } catch {}
            setMusic(unlockAmbience());
          }}
        >
          PLAY WITH SOUND
        </button>
      )}
      <button ref={skip} className="skip-flight" onClick={() => done.current()} aria-label="Skip intro">
        SKIP INTRO →
      </button>
    </div>
  );
}
