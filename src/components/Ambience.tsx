import { useEffect, useRef, useState } from 'react';
import type { Theme } from './UniverseCanvas';
import type { QualitySettings } from '../lib/quality';

// Original piano, organ and string score. Each destination has its own tonal centre.
// Synthesis starts on a gesture and fades down during video playback.
export interface AmbienceConfig {
  /** nebula hues [primary, secondary] */
  hues: [number, number];
  /** drone root frequency (Hz) */
  root: number;
  /** lowpass cutoff (Hz) — planet character */
  cutoff: number;
}

export const AMBIENCE: Record<string, AmbienceConfig> = {
  '': { hues: [28, 262], root: 55, cutoff: 320 },
  'creator-planet': { hues: [36, 210], root: 65.41, cutoff: 380 },
  'design-galaxy': { hues: [18, 340], root: 73.42, cutoff: 460 },
  'photography-world': { hues: [205, 225], root: 82.41, cutoff: 340 },
  'motion-moon': { hues: [8, 350], root: 49, cutoff: 520 },
  'future-lab': { hues: [152, 190], root: 98, cutoff: 640 },
  'connection-portal': { hues: [42, 275], root: 87.31, cutoff: 420 },
  journal: { hues: [255, 30], root: 61.74, cutoff: 300 },
};

export function ambienceFor(route: string): AmbienceConfig {
  if (route.startsWith('journal')) return AMBIENCE.journal;
  return AMBIENCE[route] ?? AMBIENCE[''];
}

/* ---------------- realistic planet background ---------------- */

export function PlanetBackground({
  route,
  theme,
  reducedMotion,
  quality,
}: {
  route: string;
  theme: Theme;
  reducedMotion: boolean;
  quality: QualitySettings;
}) {
  // The photographic exposure is separate from the foreground travel layer.
  return (
    <div
      className="planet-bg"
      aria-hidden="true"
      style={{
        backgroundImage: 'url(/flight/' + theme + (route.startsWith('journal') ? 9 : 7) + '.webp)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        filter: theme === 'dark' ? 'brightness(.32)' : 'opacity(.46)',
      }}
    />
  );
}

/* ---------------- generated ambient sound ---------------- */

const MASTER_LEVEL = 0.42;

class AmbienceEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private cfg: AmbienceConfig | null = null;
  private muted = false;
  private listeners = new Set<() => void>();
  private scheduler = 0;
  private nextStepTime = 0;
  private step = 0; // eighth-note steps; 8 per bar
  private notesPlayed = 0;
  started = false;

  // Original eight-bar cycle with an open fifth, a minor ninth and a slow swell.
  private static BPM = 102;
  private static PROGRESSION = [0, -4, 3, -2, 5, 3, -4, -2].map((rootSemi, i) => ({
    rootSemi,
    minor: [0, 4].includes(i),
  }));
  private static ARP = [0, 2, 4, 2, 3, 1, 2, 5, 3, 2, 1, 3, 2, 4, 3, 1];

  get state(): AudioContextState | 'unstarted' {
    return this.ctx?.state ?? 'unstarted';
  }
  get masterGain(): number {
    return this.master?.gain.value ?? 0;
  }
  get playing(): boolean {
    return this.started && !this.muted && this.ctx?.state === 'running' && this.masterGain > 0.01;
  }
  private get bar(): number {
    return Math.floor(this.step / 8);
  }
  private get intensity(): number {
    // 0..1 across four 8-bar loops, then reset (build ~60s).
    return Math.sin((Math.PI * (this.bar % 32)) / 32) ** 2;
  }
  snapshot() {
    return {
      started: this.started,
      state: this.state,
      playing: this.playing,
      masterGain: this.masterGain,
      targetLevel: MASTER_LEVEL,
      score: 'original piano, organ and strings',
      bpm: AmbienceEngine.BPM,
      bar: this.bar,
      intensity: Math.round(this.intensity * 100) / 100,
      notesPlayed: this.notesPlayed,
      rootHz: this.cfg?.root ?? null,
    };
  }
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
  private notify() {
    this.listeners.forEach((l) => l());
  }

  unlock(cfg: AmbienceConfig, feedback = false): boolean {
    if (!this.started) this.start(cfg);
    else this.crossfade(cfg);
    if (!this.ctx) return false;
    try {
      const tick = this.ctx.createBufferSource();
      tick.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      tick.connect(this.ctx.destination);
      tick.start(0);
    } catch {
      /* resume below is primary */
    }
    void this.ctx
      .resume()
      .then(() => this.notify())
      .catch(() => this.notify());
    this.fadeTo(MASTER_LEVEL, feedback ? 0.9 : 2.2);
    if (feedback) this.feedbackSwell(cfg);
    this.notify();
    return true;
  }

  start(cfg: AmbienceConfig) {
    if (this.started) {
      this.crossfade(cfg);
      return;
    }
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.cfg = cfg;
    ctx.onstatechange = () => this.notify();

    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.knee.value = 10;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.02;
    limiter.release.value = 0.3;
    limiter.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(limiter);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0.9;
    this.musicBus.connect(this.master);

    // Generated hall reverb (exponential-decay noise impulse).
    this.reverb = ctx.createConvolver();
    const irLen = Math.floor(ctx.sampleRate * 2.8);
    const ir = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < irLen; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLen, 2.6);
    }
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.32;
    this.reverb.connect(wet);
    wet.connect(this.master);

    // Deep root drone underneath, very low — felt more than heard.
    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = cfg.root * 2;
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.05;
    drone.connect(droneGain);
    droneGain.connect(this.master);
    drone.start();
    this.drone = drone;

    this.started = true;
    this.nextStepTime = ctx.currentTime + 0.08;
    this.step = 0;
    window.clearInterval(this.scheduler);
    this.scheduler = window.setInterval(() => this.schedule(), 90);
    this.fadeTo(MASTER_LEVEL, 2.2);
    this.notify();
  }
  private drone: OscillatorNode | null = null;

  private schedule() {
    if (!this.ctx || this.muted) return;
    if (this.nextStepTime < this.ctx.currentTime) this.nextStepTime = this.ctx.currentTime + 0.04;
    const stepDur = 60 / AmbienceEngine.BPM / 2; // eighth notes
    while (this.nextStepTime < this.ctx.currentTime + 0.28) {
      this.playStep(this.step, this.nextStepTime);
      this.nextStepTime += stepDur;
      this.step += 1;
    }
  }

  private chordTones(bar: number): number[] {
    const root = this.cfg?.root ?? 55;
    const chord = AmbienceEngine.PROGRESSION[bar % 8];
    const third = chord.minor ? 3 : 4;
    // chord tones across two octaves, piano register (root*8 = 392–784Hz base)
    const semis = [0, third, 7, 12, 12 + third, 19, 24];
    return semis.map((semi) => root * 4 * Math.pow(2, (chord.rootSemi + semi) / 12));
  }

  private playStep(step: number, t: number) {
    if (!this.ctx) return;
    const bar = Math.floor(step / 8);
    const inBar = step % 8;
    const inten = this.intensity;
    const tones = this.chordTones(bar);
    const root = this.cfg?.root ?? 55;
    const chord = AmbienceEngine.PROGRESSION[bar % 8];

    // String pad swell at each bar start.
    if (inBar === 0 && this.musicBus) {
      const barLength = 240 / AmbienceEngine.BPM;
      const envelope = this.ctx.createGain();
      envelope.connect(this.musicBus);
      if (this.reverb) envelope.connect(this.reverb);
      envelope.gain.setValueAtTime(0, t);
      envelope.gain.linearRampToValueAtTime(0.055 + inten * 0.1, t + barLength * 0.36);
      envelope.gain.linearRampToValueAtTime(0, t + barLength * 1.48);
      // Organ pipes with independent harmonic levels and rounded attacks.
      for (const [ratio, amount] of [
        [0.5, 1],
        [1, 0.58],
        [1.5, 0.27],
        [2, 0.23],
        [3, 0.09],
      ]) {
        const pipe = this.ctx.createOscillator(),
          stop = this.ctx.createGain();
        pipe.frequency.value = tones[0] * ratio;
        stop.gain.value = amount;
        pipe.connect(stop).connect(envelope);
        pipe.start(t);
        pipe.stop(t + barLength * 1.5);
      }
    }
    if (inBar === 0) this.stringPad(tones.slice(0, 4), t, 0.05 + inten * 0.11);
    // Bass pulse on beats (steps 0 and 4), stronger as it builds.
    if (inBar === 0 || inBar === 4) {
      const bassHz = root * 2 * Math.pow(2, chord.rootSemi / 12);
      this.bassNote(bassHz, t, 0.1 + inten * 0.1);
    }
    // Driving piano arpeggio — always present, velocity follows build.
    const idx = AmbienceEngine.ARP[step % 16];
    const accent = inBar % 4 === 0 ? 1 : inBar % 2 === 0 ? 0.78 : 0.62;
    const vel = accent * (0.25 + inten * 0.32);
    this.pianoNote(tones[idx % tones.length], t, vel);
    // Upper octave echo line enters in later loops.
    if (inten > 0.45 && inBar % 2 === 0) {
      this.pianoNote(tones[(idx + 2) % tones.length] * 2, t, vel * 0.42);
    }
    // Sparse high melody notes at peak intensity (original line).
    if (inten > 0.72 && (step % 16 === 6 || step % 16 === 14)) {
      this.pianoNote(tones[4] * 2, t, 0.18);
    }
    this.notesPlayed += 1;
    if (step % 8 === 0) this.notify();
  }

  /** Synthesized piano: hammer attack, harmonic decay, velocity tone. */
  private pianoNote(freq: number, t: number, velocity: number) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900 + velocity * 2600;
    lp.Q.value = 0.4;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(Math.max(velocity, 0.001), t + 0.008);
    out.gain.exponentialRampToValueAtTime(velocity * 0.32, t + 0.28);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    lp.connect(out);
    out.connect(this.musicBus);
    if (this.reverb) out.connect(this.reverb);
    const partials: [number, number, OscillatorType][] = [
      [1, 1, 'triangle'],
      [2, 0.42, 'sine'],
      [3, 0.16, 'sine'],
      [4.01, 0.06, 'sine'],
    ];
    for (const [mult, amp, type] of partials) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq * mult;
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g);
      g.connect(lp);
      o.start(t);
      o.stop(t + 2.5);
    }
  }

  /** Swelling string pad: detuned saws through a dark lowpass, slow attack. */
  private stringPad(freqs: number[], t: number, level: number) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const barDur = (60 / AmbienceEngine.BPM) * 4;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1150;
    lp.Q.value = 0.5;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(level, t + barDur * 0.55);
    out.gain.exponentialRampToValueAtTime(0.0001, t + barDur * 1.25);
    lp.connect(out);
    out.connect(this.musicBus);
    if (this.reverb) out.connect(this.reverb);
    for (const freq of freqs) {
      for (const det of [-7, 0, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq / 2;
        o.detune.value = det;
        const g = ctx.createGain();
        g.gain.value = 0.16;
        o.connect(g);
        g.connect(lp);
        o.start(t);
        o.stop(t + barDur * 1.3);
      }
    }
  }

  private bassNote(freq: number, t: number, velocity: number) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(velocity, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    o.connect(g);
    g.connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.9);
  }

  private feedbackSwell(cfg: AmbienceConfig) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.pianoNote(cfg.root * 16, t, 0.5);
    this.pianoNote(cfg.root * 16 * 1.5, t + 0.12, 0.42);
  }

  crossfade(cfg: AmbienceConfig) {
    if (!this.ctx || !this.started) return;
    this.cfg = cfg;
    if (this.drone) {
      const t = this.ctx.currentTime;
      this.drone.frequency.cancelScheduledValues(t);
      this.drone.frequency.setValueAtTime(Math.max(this.drone.frequency.value, 1), t);
      this.drone.frequency.exponentialRampToValueAtTime(cfg.root * 2, t + 2.5);
    }
    this.notify();
  }

  fadeTo(v: number, secs: number) {
    if (!this.ctx || !this.master) return;
    const wasMuted = this.muted;
    this.muted = v <= 0;
    if (wasMuted && !this.muted && this.ctx) {
      // Resync the sequencer after a mute/hidden period.
      this.nextStepTime = Math.max(this.nextStepTime, this.ctx.currentTime + 0.06);
    }
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(v, t + secs);
    this.notify();
    window.setTimeout(() => this.notify(), secs * 1000 + 60);
  }

  resume() {
    void this.ctx
      ?.resume()
      .then(() => this.notify())
      .catch(() => this.notify());
  }
}

const engine = new AmbienceEngine();
if (typeof window !== 'undefined') {
  (window as unknown as { __chetzAmbience?: AmbienceEngine }).__chetzAmbience = engine;
}

/** Explicit gesture unlock used by BEGIN JOURNEY / fast-path buttons. */
export function unlockAmbience(route = ''): boolean {
  try {
    if (localStorage.getItem('chetz-sound') === 'off') return false;
  } catch {
    /* preference unavailable — default on */
  }
  return engine.unlock(ambienceFor(route));
}

export function SoundToggle({ route }: { route: string }) {
  const [on, setOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem('chetz-sound') !== 'off';
    } catch {
      return true;
    }
  });
  const [playing, setPlaying] = useState(engine.playing);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const sync = () => setCompact(window.scrollY > 100);
    sync();
    addEventListener('scroll', sync, { passive: true });
    return () => removeEventListener('scroll', sync);
  }, []);
  const onRef = useRef(on);
  onRef.current = on;
  const routeRef = useRef(route);
  routeRef.current = route;

  useEffect(() => engine.subscribe(() => setPlaying(engine.playing)), []);

  // Fallback unlock on any first gesture; BEGIN JOURNEY/toggle also call
  // unlock synchronously in their own handlers.
  useEffect(() => {
    const kick = (e: Event) => {
      if ((e.target as Element)?.closest?.('.sound-toggle,video,.motion-poster')) return;
      if (!onRef.current || engine.started || moviePlaying()) return;
      engine.unlock(ambienceFor(routeRef.current));
    };
    window.addEventListener('pointerdown', kick, { passive: true });
    window.addEventListener('touchend', kick, { passive: true });

    const moviePlaying = () => Array.from(document.querySelectorAll('video')).some((v) => !v.paused);
    const movie = (e: Event) => {
      if (!(e.target instanceof HTMLVideoElement)) return;
      if (e.type === 'play')
        document.querySelectorAll('video').forEach((v) => {
          if (v !== e.target) v.pause();
        });
      if (engine.started)
        engine.fadeTo(onRef.current && !document.hidden && !moviePlaying() ? MASTER_LEVEL : 0, 0.45);
    };
    document.addEventListener('play', movie, true);
    document.addEventListener('pause', movie, true);
    const vis = () => {
      if (!engine.started) return;
      engine.fadeTo(document.hidden || !onRef.current || moviePlaying() ? 0 : MASTER_LEVEL, 0.8);
      if (!document.hidden && onRef.current) engine.resume();
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('touchend', kick);

      document.removeEventListener('play', movie, true);
      document.removeEventListener('pause', movie, true);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  // Crossfade ambience when entering a planet.
  useEffect(() => {
    if (engine.started && on) {
      engine.crossfade(ambienceFor(route));
      engine.fadeTo(MASTER_LEVEL, 0.8);
    }
  }, [route, on]);

  const toggle = () => {
    // Preferred-on but not actually playing (autoplay policy / iOS): this
    // tap is the unlock, not a request to switch sound off.
    if (on && !engine.playing) {
      engine.unlock(ambienceFor(route), true);
      setPlaying(engine.playing);
      return;
    }
    const next = !on;
    setOn(next);
    onRef.current = next;
    try {
      localStorage.setItem('chetz-sound', next ? 'on' : 'off');
    } catch {
      /* ignore */
    }
    if (next) {
      engine.unlock(ambienceFor(route), true);
    } else {
      engine.fadeTo(0, 0.7);
    }
    setPlaying(engine.playing);
  };

  const label = !on ? 'SOUND OFF' : playing ? 'SOUND ON' : 'TAP FOR SOUND';
  return (
    <button
      type="button"
      className={`sound-toggle${compact ? ' mini' : ''}${on ? '' : ' is-off'}${playing ? ' is-playing' : ''}`}
      onClick={toggle}
      aria-pressed={on}
      aria-label={
        !on
          ? 'Ambient sound is off. Turn it on'
          : playing
            ? 'Turn ambient sound off'
            : 'Tap to start ambient sound'
      }
      data-audio-state={engine.state}
      data-audio-playing={playing ? 'true' : 'false'}
    >
      <span className={`sound-bars${playing ? ' is-on' : ''}`} aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="score-label">{label}</span>
      <span className="mobile-nav-label compact-score">{playing && on ? 'ON' : on ? 'SOUND' : 'OFF'}</span>
    </button>
  );
}

/* ---------------- walking-through-space transition ----------------
 * On entering a destination: camera push-in through depth-layered
 * stars (radial streaks accelerating past), slight drift/bob and a
 * vignette breathe, then the planet page settles. ~1.25s, canvas,
 * particle-capped, pointer-events none. Reduced motion: no canvas
 * (page fade via CSS only). */
export function SpaceTransition({
  route,
  reducedMotion,
  quality,
}: {
  route: string;
  reducedMotion: boolean;
  quality: QualitySettings;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previousRoute = useRef(route);

  useEffect(() => {
    if (previousRoute.current === route) return;
    previousRoute.current = route;
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, quality.dpr);
    const w = window.innerWidth,
      h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const dark = document.documentElement.dataset.theme !== 'light';
    const cfg = ambienceFor(route);

    interface P {
      ang: number;
      dist: number;
      speed: number;
      size: number;
      warm: boolean;
    }
    const COUNT = quality.tier === 'high' ? 120 : quality.tier === 'medium' ? 76 : 42;
    const parts: P[] = Array.from({ length: COUNT }, () => ({
      ang: Math.random() * Math.PI * 2,
      dist: Math.pow(Math.random(), 1.6),
      speed: 0.35 + Math.random() * 1.15,
      size: 0.4 + Math.pow(Math.random(), 2) * 1.5,
      warm: Math.random() < 0.3,
    }));

    const DURATION = quality.tier === 'high' ? 880 : 640;
    const start = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const t = Math.min(Math.max((now - start) / DURATION, 0), 1);
      const ease = 1 - Math.pow(1 - t, 3);
      const fade = t < 0.55 ? Math.min(t / 0.18, 1) : 1 - (t - 0.55) / 0.45;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // deep-space wash that breathes in/out with the push-in
      ctx.fillStyle = dark ? `rgba(3,4,10,${0.62 * fade})` : `rgba(246,238,222,${0.55 * fade})`;
      ctx.fillRect(0, 0, w, h);
      // camera centre drifts/bobs like floating forward
      const cx = w / 2 + Math.sin(t * Math.PI * 1.4) * 16;
      const cy = h / 2 + Math.cos(t * Math.PI * 1.1) * 12;
      const maxR = Math.hypot(w, h) * 0.62;
      for (const p of parts) {
        const d0 = Math.max((p.dist + ease * p.speed * 0.85) % 1.15, 0);
        const r = Math.pow(d0, 1.7) * maxR;
        const streak = 6 + ease * p.speed * 46 * d0;
        const x = cx + Math.cos(p.ang) * r;
        const y = cy + Math.sin(p.ang) * r * 0.82;
        const x2 = cx + Math.cos(p.ang) * Math.max(r - streak, 0);
        const y2 = cy + Math.sin(p.ang) * Math.max(r - streak, 0) * 0.82;
        const alpha = fade * Math.min(d0 * 2.2, 1) * (dark ? 0.9 : 0.5);
        if (![x, y, x2, y2].every(Number.isFinite)) continue;
        const grad = ctx.createLinearGradient(x2, y2, x, y);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(
          1,
          p.warm
            ? `hsla(${cfg.hues[0]}, 70%, ${dark ? 82 : 55}%, ${alpha})`
            : `rgba(${dark ? '235,240,255' : '90,70,50'},${alpha})`,
        );
        ctx.strokeStyle = grad;
        ctx.lineWidth = p.size * (0.5 + d0);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      if (t < 1) raf = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [route, reducedMotion, quality]);

  return <canvas ref={canvasRef} className="space-transition" aria-hidden="true" />;
}
