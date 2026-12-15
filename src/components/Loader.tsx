import { useEffect, useRef, useState } from 'react';

/**
 * Cinematic loading experience from the reference board: CHETZ inside a
 * slowly rotating orbital ring, progress percentage, skip option.
 * Hard timeout guarantees visitors are never trapped.
 */
export default function Loader({
  reducedMotion,
  onDone,
}: {
  reducedMotion: boolean;
  onDone: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    setProgress(100);
    setDone(true);
    window.setTimeout(onDone, reducedMotion ? 60 : 520);
  };

  useEffect(() => {
    if (reducedMotion) {
      const t = window.setTimeout(finish, 250);
      return () => window.clearTimeout(t);
    }
    const start = performance.now();
    const minDuration = 1650;
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      // Ease toward 92% while assets settle, then complete.
      const target = Math.min(92, (elapsed / minDuration) * 100);
      setProgress((p) => Math.max(p, Math.round(target)));
      if (elapsed < minDuration) {
        raf = requestAnimationFrame(tick);
      } else {
        finish();
      }
    };
    raf = requestAnimationFrame(tick);
    const hardTimeout = window.setTimeout(finish, 4200);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(hardTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  const R = 86;
  const circumference = 2 * Math.PI * R;

  return (
    <div className="loader" data-done={done} role="status" aria-label="Loading CHETZ Creative Universe">
      <div className="flex flex-col items-center gap-7 px-6 text-center">
        <div className="relative" style={{ width: 210, height: 210 }}>
          <svg viewBox="0 0 210 210" className="h-full w-full -rotate-90">
            <circle cx="105" cy="105" r={R} fill="none" stroke="rgba(244,241,234,0.12)" strokeWidth="1" />
            <circle
              cx="105"
              cy="105"
              r={R}
              fill="none"
              stroke="#e8a34c"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress / 100)}
              style={{ transition: 'stroke-dashoffset 0.25s ease', filter: 'drop-shadow(0 0 6px rgba(232,163,76,0.8))' }}
            />
          </svg>
          <svg viewBox="0 0 210 210" className="loader-ring absolute inset-0 h-full w-full">
            <ellipse
              cx="105"
              cy="105"
              rx="100"
              ry="34"
              fill="none"
              stroke="rgba(167,139,250,0.4)"
              strokeWidth="1"
              transform="rotate(-18 105 105)"
            />
            <circle cx="196" cy="72" r="3" fill="#fb7185" />
            <circle cx="22" cy="140" r="2" fill="#f4f1ea" opacity="0.8" />
          </svg>
          <div className="absolute inset-0 grid place-items-center">
            <div>
              <p className="font-display text-xl font-light tracking-[0.42em] pl-[0.42em]">CHETZ</p>
              <p className="mt-1 text-[0.52rem] tracking-[0.5em] pl-[0.5em] text-white/50">
                CREATIVE UNIVERSE
              </p>
              <p className="font-display mt-3 text-sm font-light text-amber-200/90">{progress}%</p>
            </div>
          </div>
        </div>
        <p className="text-[0.6rem] tracking-[0.44em] pl-[0.44em] text-white/45">
          ENTERING THE UNIVERSE
        </p>
        <button type="button" className="loader-skip" onClick={finish} data-cursor="button">
          SKIP&nbsp;&nbsp;→
        </button>
      </div>
    </div>
  );
}
