import { useEffect, useRef, useState } from 'react';

/**
 * Adaptive quality tiers — the universe stays cinematic on every phone.
 * High: desktop / strong phone, full scene.
 * Medium: most phones — DPR ~1.1, fewer stars, static galaxy layer,
 *         halved geometry, no backdrop-blur, static grain.
 * Low: weak phone or FPS watchdog stepped down — hero becomes a cached
 *      2D cosmic scene (transform parallax + scroll dolly, still the
 *      walking-in-space feel), no idle rAF, poster-only videos.
 * Override for QA: ?quality=high|medium|low
 */
export type QualityTier = 'high' | 'medium' | 'low';

export interface QualitySettings {
  tier: QualityTier;
  dpr: number;
  heroStars: number;
  nebulaParticles: number;
  ambienceStars: number;
  scrollStars: number;
  introStars: number;
  segmentScale: number;
  pinLength: number;
}

export const QUALITY: Record<QualityTier, QualitySettings> = {
  high: {
    tier: 'high',
    dpr: 1.5,
    heroStars: 2600,
    nebulaParticles: 2400,
    ambienceStars: 430,
    scrollStars: 240,
    introStars: 1800,
    segmentScale: 1,
    pinLength: 1.15,
  },
  medium: {
    tier: 'medium',
    dpr: 1.1,
    heroStars: 1200,
    nebulaParticles: 650,
    ambienceStars: 220,
    scrollStars: 130,
    introStars: 900,
    segmentScale: 0.5,
    pinLength: 0.65,
  },
  low: {
    tier: 'low',
    dpr: 1,
    heroStars: 0,
    nebulaParticles: 0,
    ambienceStars: 140,
    scrollStars: 80,
    introStars: 450,
    segmentScale: 0.35,
    pinLength: 0.5,
  },
};

function rendererName(): string {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl') as WebGLRenderingContext | null;
    if (!gl) return '';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}

export function detectTier(): QualityTier {
  if (typeof window === 'undefined') return 'high';
  const override = new URLSearchParams(window.location.search).get('quality');
  if (override === 'high' || override === 'medium' || override === 'low') return override;
  try {
    const saved = sessionStorage.getItem('chetz-quality');
    if (saved === 'medium' || saved === 'low') return saved;
  } catch {
    /* ignore */
  }

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const width = Math.min(window.innerWidth, window.screen?.width ?? window.innerWidth);
  const mobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  const isPhone = mobileUA || (coarse && width < 900);
  if (!isPhone) return 'high';

  // Phone: score the hardware. Most phones land on Medium by design —
  // High is reserved for clearly strong devices.
  let score = 0;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (cores >= 8) score += 2;
  else if (cores >= 6) score += 1;
  else if (cores <= 4) score -= 2;
  const mem = nav.deviceMemory;
  if (mem !== undefined) {
    if (mem >= 8) score += 2;
    else if (mem >= 6) score += 1;
    else if (mem <= 3) score -= 3;
    else if (mem <= 4) score -= 1;
  }
  if (nav.connection?.saveData) score -= 3;
  const et = nav.connection?.effectiveType;
  if (et === '2g' || et === 'slow-2g') score -= 2;
  const gpu = rendererName();
  if (/Mali-4|Mali-T|Adreno \(TM\) [0-4]\d\d|PowerVR|SwiftShader|llvmpipe/i.test(gpu)) score -= 3;
  else if (/Adreno \(TM\) 7|Apple A1[5-9]|Apple A2|Mali-G7|Mali-G8|Xclipse 9/i.test(gpu)) score += 2;

  // Every phone starts SAFE (medium/low) — smoothness guaranteed first;
  // the FPS watchdog may upgrade to high only on proven headroom.
  if (score <= -3) return 'low';
  return 'medium';
}

const ORDER: QualityTier[] = ['high', 'medium', 'low'];

/**
 * Live FPS watchdog: samples frame times in windows; sustained slow
 * frames step the tier down (never up) and remember it for the session.
 */
export function useQuality(reducedMotion: boolean): QualitySettings {
  const [tier, setTier] = useState<QualityTier>(detectTier);
  const tierRef = useRef(tier);
  tierRef.current = tier;

  useEffect(() => {
    document.documentElement.dataset.quality = tier;
  }, [tier]);

  useEffect(() => {
    if (reducedMotion) return;
    if (new URLSearchParams(window.location.search).get('quality')) return;
    let raf = 0;
    let frames = 0;
    let start = performance.now();
    let slowWindows = 0,
      fastWindows = 0;
    let upgraded = false;
    let stopped = false;
    const tick = (now: number) => {
      if (stopped) return;
      frames++;
      const elapsed = now - start;
      if (elapsed >= 1800) {
        const fps = (frames / elapsed) * 1000;
        frames = 0;
        start = now;
        if (
          !document.hidden &&
          !upgraded &&
          fps >= 55 &&
          tierRef.current === 'medium' &&
          window.innerWidth < 900 &&
          window.scrollY < 100
        ) {
          slowWindows = 0;
          // Proven headroom on a phone: allow one upgrade to high.
          if (++fastWindows >= 3) {
            fastWindows = 0;
            upgraded = true;
            setTier('high');
          }
        } else if (!document.hidden && fps < 27) {
          fastWindows = 0;
          slowWindows++;
          if (slowWindows >= 2) {
            slowWindows = 0;
            const idx = ORDER.indexOf(tierRef.current);
            if (idx < ORDER.length - 1) {
              const next = ORDER[idx + 1];
              try {
                sessionStorage.setItem('chetz-quality', next);
              } catch {
                /* ignore */
              }
              setTier(next);
              if (next === 'low') {
                stopped = true;
                return;
              }
            } else {
              stopped = true;
              return;
            }
          }
        } else {
          slowWindows = 0;
          fastWindows = 0;
        }
      }
      raf = requestAnimationFrame(tick);
    };
    // Let the intro/first paint settle before judging.
    const delay = window.setTimeout(() => {
      start = performance.now();
      raf = requestAnimationFrame(tick);
    }, 1200);
    return () => {
      stopped = true;
      window.clearTimeout(delay);
      cancelAnimationFrame(raf);
    };
  }, [reducedMotion]);

  return QUALITY[tier];
}
