import { useEffect, useRef, useState } from 'react';
import type { Theme } from './UniverseCanvas';
import type { QualitySettings } from '../lib/quality';

/**
 * Per-planet realistic background + generated ambient sound.
 * Background: photographic-depth nebula (layered soft gas + dark dust
 * lanes), steady realistic starfield in three depth layers, slow
 * parallax, vignette. No sparkles/glitter — restrained and cinematic.
 * Sound: original WebAudio score — driving piano arpeggios + swelling string pad (I–V–vi–IV), building over ~60s, transposed per planet. The fundamental stays deep, but
 * octave/fifth harmonics sit in the range phone speakers can actually
 * reproduce. No audio files, nothing copyrighted. The context is
 * created/resumed synchronously inside a user gesture (BEGIN JOURNEY,
 * toggle, planet click), crossfades per planet, ducks when hidden.
 */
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cfg = ambienceFor(route);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dark = theme === 'dark';
    const dpr = Math.min(window.devicePixelRatio || 1, quality.dpr);
    let w = window.innerWidth;
    let h = window.innerHeight;

    // Deterministic pseudo-random so each planet keeps its own sky.
    let seed = route.split('').reduce((a, c) => a + c.charCodeAt(0) * 131, 977);
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };

    // Pre-render the nebula gas + dust lanes once (photographic depth,
    // soft and dim — realistic, not magical).
    const neb = document.createElement('canvas');
    const renderNebula = () => {
      neb.width = Math.max(2, Math.floor(w / 2));
      neb.height = Math.max(2, Math.floor(h / 2));
      const n = neb.getContext('2d');
      if (!n) return;
      const W = neb.width, H = neb.height;
      // deep space base
      const base = n.createLinearGradient(0, 0, W, H);
      if (dark) {
        base.addColorStop(0, '#04050c');
        base.addColorStop(0.55, '#070912');
        base.addColorStop(1, '#030409');
      } else {
        base.addColorStop(0, '#f3e7cf');
        base.addColorStop(0.55, '#f8efdb');
        base.addColorStop(1, '#efe0c6');
      }
      n.fillStyle = base;
      n.fillRect(0, 0, W, H);
      n.globalCompositeOperation = dark ? 'lighter' : 'source-over';
      // gas clouds along a diagonal band
      for (let i = 0; i < (quality.tier === 'high' ? 90 : 45); i++) {
        const t = rand();
        const cx = (0.08 + t * 0.84 + (rand() - 0.5) * 0.22) * W;
        const cy = (0.72 - t * 0.5 + (rand() - 0.5) * 0.3) * H;
        const r = (0.05 + rand() * 0.2) * Math.max(W, H);
        const hue = rand() < 0.62 ? cfg.hues[0] : cfg.hues[1];
        const a = dark ? 0.02 + rand() * 0.036 : 0.024 + rand() * 0.036;
        const g = n.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, `hsla(${hue}, ${dark ? 42 : 38}%, ${dark ? 42 : 68}%, ${a})`);
        g.addColorStop(0.6, `hsla(${hue}, ${dark ? 65 : 50}%, ${dark ? 34 : 74}%, ${a * 0.45})`);
        g.addColorStop(1, 'hsla(0,0%,0%,0)');
        n.fillStyle = g;
        n.beginPath(); n.arc(cx, cy, r, 0, Math.PI * 2); n.fill();
      }

      // Spiral galaxies + star clusters — photographic forms, planet-tinted.
      const galaxy = (gx: number, gy: number, R: number, rot: number, hue: number, alpha: number) => {
        n.save();
        n.translate(gx, gy);
        n.rotate(rot);
        n.scale(1, 0.42); // inclined disk
        // disk glow
        const disk = n.createRadialGradient(0, 0, 0, 0, 0, R);
        disk.addColorStop(0, `hsla(${hue}, 60%, ${dark ? 78 : 60}%, ${alpha})`);
        disk.addColorStop(0.25, `hsla(${hue}, 55%, ${dark ? 58 : 66}%, ${alpha * 0.55})`);
        disk.addColorStop(0.7, `hsla(${hue}, 50%, ${dark ? 42 : 72}%, ${alpha * 0.18})`);
        disk.addColorStop(1, 'hsla(0,0%,0%,0)');
        n.fillStyle = disk;
        n.beginPath(); n.arc(0, 0, R, 0, Math.PI * 2); n.fill();
        // spiral arms: two logarithmic arms of soft starlight
        for (let arm = 0; arm < 2; arm++) {
          const armPts = quality.tier === 'high' ? 900 : 380;
          for (let i = 0; i < armPts; i++) {
            const t = i / armPts;
            const ang = arm * Math.PI + t * 4.4 + (rand() - 0.5) * (0.5 + t * 1.1);
            const rr = (0.08 + t * 0.92) * R * (0.78 + rand() * 0.44);
            const x = Math.cos(ang) * rr;
            const y = Math.sin(ang) * rr;
            const sz = (1 - t * 0.5) * R * 0.03 * (0.5 + rand());
            const a = alpha * 0.5 * (1 - t * 0.75) * (0.3 + rand() * 0.7);
            n.fillStyle = rand() < 0.25
              ? `hsla(${cfg.hues[1]}, 70%, ${dark ? 72 : 58}%, ${a})`
              : `hsla(${hue}, 45%, ${dark ? 84 : 62}%, ${a})`;
            n.beginPath(); n.arc(x, y, Math.max(sz, 0.4), 0, Math.PI * 2); n.fill();
          }
        }
        // bright core
        const core = n.createRadialGradient(0, 0, 0, 0, 0, R * 0.22);
        core.addColorStop(0, dark ? `rgba(255,244,220,${alpha * 1.15})` : `rgba(255,250,238,${alpha})`);
        core.addColorStop(1, 'hsla(0,0%,0%,0)');
        n.fillStyle = core;
        n.beginPath(); n.arc(0, 0, R * 0.22, 0, Math.PI * 2); n.fill();
        n.restore();
      };
      const cluster = (cx: number, cy: number, R: number, hue: number) => {
        for (let i = 0; i < (quality.tier === 'high' ? 170 : 80); i++) {
          const ang = rand() * Math.PI * 2;
          const rr = Math.pow(rand(), 1.8) * R;
          const x = cx + Math.cos(ang) * rr;
          const y = cy + Math.sin(ang) * rr * 0.8;
          const a = (dark ? 0.75 : 0.4) * (1 - rr / R) * (0.4 + rand() * 0.6);
          n.fillStyle = rand() < 0.3
            ? `hsla(${hue}, 65%, ${dark ? 80 : 60}%, ${a})`
            : `rgba(240,244,255,${a})`;
          n.beginPath(); n.arc(x, y, 0.4 + rand() * 0.9, 0, Math.PI * 2); n.fill();
        }
        const halo = n.createRadialGradient(cx, cy, 0, cx, cy, R);
        halo.addColorStop(0, `hsla(${hue}, 60%, ${dark ? 65 : 70}%, ${dark ? 0.16 : 0.1})`);
        halo.addColorStop(1, 'hsla(0,0%,0%,0)');
        n.fillStyle = halo;
        n.beginPath(); n.arc(cx, cy, R, 0, Math.PI * 2); n.fill();
      };
      const M = Math.max(W, H);
      galaxy(W * (0.56 + rand() * 0.08), H * (0.15 + rand() * 0.08), M * 0.105, -0.5 + rand() * 0.5, cfg.hues[0], dark ? 0.4 : 0.26);
      galaxy(W * (0.16 + rand() * 0.08), H * (0.66 + rand() * 0.1), M * 0.085, 0.4 + rand() * 0.6, cfg.hues[1], dark ? 0.34 : 0.22);
      galaxy(W * (0.55 + rand() * 0.2), H * (0.82 + rand() * 0.1), M * 0.055, rand() * 1.2, cfg.hues[0], dark ? 0.26 : 0.17);
      cluster(W * (0.3 + rand() * 0.15), H * (0.26 + rand() * 0.12), M * 0.055, cfg.hues[1]);
      cluster(W * (0.84 + rand() * 0.08), H * (0.58 + rand() * 0.14), M * 0.045, cfg.hues[0]);
      // dark dust lanes carving structure
      n.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 26; i++) {
        const t = rand();
        const cx = (0.12 + t * 0.76 + (rand() - 0.5) * 0.18) * W;
        const cy = (0.68 - t * 0.46 + (rand() - 0.5) * 0.24) * H;
        const r = (0.03 + rand() * 0.1) * Math.max(W, H);
        const g = n.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, dark ? 'rgba(2,3,8,0.34)' : 'rgba(120,90,50,0.10)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        n.fillStyle = g;
        n.beginPath(); n.arc(cx, cy, r, 0, Math.PI * 2); n.fill();
      }
    };

    interface Star { x: number; y: number; z: number; r: number; warm: boolean }
    const COUNT = quality.ambienceStars;
    const stars: Star[] = Array.from({ length: COUNT }, () => ({
      x: rand(), y: rand(),
      z: 0.2 + rand() * 0.8,
      r: 0.35 + Math.pow(rand(), 2.4) * 1.25,
      warm: rand() < 0.3,
    }));

    const resize = () => {
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
      renderNebula();
    };
    resize();
    let resizeTimer = 0;
    const onResize = () => { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(resize, 180); };
    window.addEventListener('resize', onResize);

    let mx = 0, my = 0, smx = 0, smy = 0;
    const onMouse = (e: MouseEvent) => {
      mx = e.clientX / w - 0.5;
      my = e.clientY / h - 0.5;
    };
    if (!reducedMotion) window.addEventListener('mousemove', onMouse, { passive: true });

    let raf = 0;
    let lastScroll = -1;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      const settled = Math.abs(mx - smx) < 0.0004 && Math.abs(my - smy) < 0.0004;
      if (settled && window.scrollY === lastScroll) return; // idle: skip paint
      lastScroll = window.scrollY;
      smx += (mx - smx) * 0.03;
      smy += (my - smy) * 0.03;
      const scroll = window.scrollY;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // nebula layer with slow parallax (slightly oversized to hide edges)
      const px = reducedMotion ? 0 : -smx * 14;
      const py = reducedMotion ? 0 : -smy * 10 - (scroll * 0.02) % 40;
      ctx.drawImage(neb, px - 24, py - 24, w + 48, h + 48);
      // steady realistic stars, three depth layers
      for (const s of stars) {
        const sx = s.x * w - smx * 26 * s.z;
        const sy = (((s.y - (scroll * s.z * 0.05) / h) % 1) + 1) % 1 * h - smy * 18 * s.z;
        const alpha = (dark ? 0.82 : 0.34) * (0.3 + s.z * 0.7);
        ctx.fillStyle = s.warm
          ? `rgba(255,226,190,${alpha})`
          : dark ? `rgba(232,238,255,${alpha})` : `rgba(90,70,50,${alpha})`;
        ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
      }
      // vignette
      const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
      v.addColorStop(0, 'rgba(0,0,0,0)');
      v.addColorStop(1, dark ? 'rgba(0,0,0,0.5)' : 'rgba(96,68,32,0.16)');
      ctx.fillStyle = v;
      ctx.fillRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouse);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route, theme, reducedMotion, quality]);

  if (!route) return null; // homepage keeps its hero universe
  return <canvas key={route + theme} ref={canvasRef} className="planet-bg" aria-hidden="true" />;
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

  /* Original composition (not any existing film score): a driving
     piano-arpeggio + swelling string-pad piece in a hopeful major
     progression I–V–vi–IV, transposed per planet. Intensity builds
     over four 8-bar loops (~60s), then breathes back down. */
  private static BPM = 126;
  private static PROGRESSION: { rootSemi: number; minor: boolean }[] = [
    { rootSemi: 0, minor: false },  // I
    { rootSemi: 7, minor: false },  // V
    { rootSemi: 9, minor: true },   // vi
    { rootSemi: 5, minor: false },  // IV
    { rootSemi: 0, minor: false },  // I
    { rootSemi: 7, minor: false },  // V
    { rootSemi: 9, minor: true },   // vi
    { rootSemi: 5, minor: false },  // IV
  ];
  // Original arpeggio figure (chord-tone indices, 2 bars of eighths).
  private static ARP = [0, 1, 2, 3, 2, 4, 3, 2, 1, 2, 3, 4, 3, 2, 1, 2];

  get state(): AudioContextState | 'unstarted' {
    return this.ctx?.state ?? 'unstarted';
  }
  get masterGain(): number { return this.master?.gain.value ?? 0; }
  get playing(): boolean {
    return this.started && !this.muted && this.ctx?.state === 'running' && this.masterGain > 0.01;
  }
  private get bar(): number { return Math.floor(this.step / 8); }
  private get intensity(): number {
    // 0..1 across four 8-bar loops, then reset (build ~60s).
    return (this.bar % 32) / 31;
  }
  snapshot() {
    return {
      started: this.started,
      state: this.state,
      playing: this.playing,
      masterGain: this.masterGain,
      targetLevel: MASTER_LEVEL,
      score: 'original piano arpeggio + string pad, I-V-vi-IV',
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
  private notify() { this.listeners.forEach((l) => l()); }

  unlock(cfg: AmbienceConfig, feedback = false): boolean {
    this.muted = false;
    if (!this.started) this.start(cfg);
    else this.crossfade(cfg);
    if (!this.ctx) return false;
    try {
      const tick = this.ctx.createBufferSource();
      tick.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      tick.connect(this.ctx.destination);
      tick.start(0);
    } catch { /* resume below is primary */ }
    void this.ctx.resume().then(() => this.notify()).catch(() => this.notify());
    this.fadeTo(MASTER_LEVEL, feedback ? 0.9 : 2.2);
    if (feedback) this.feedbackSwell(cfg);
    this.notify();
    return true;
  }

  start(cfg: AmbienceConfig) {
    if (this.started) { this.crossfade(cfg); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    const wet = ctx.createGain(); wet.gain.value = 0.32;
    this.reverb.connect(wet); wet.connect(this.master);

    // Deep root drone underneath, very low — felt more than heard.
    const drone = ctx.createOscillator();
    drone.type = 'sine'; drone.frequency.value = cfg.root * 2;
    const droneGain = ctx.createGain(); droneGain.gain.value = 0.05;
    drone.connect(droneGain); droneGain.connect(this.master);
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
    return semis.map((semi) => root * 8 * Math.pow(2, (chord.rootSemi + semi) / 12));
  }

  private playStep(step: number, t: number) {
    if (!this.ctx) return;
    const bar = Math.floor(step / 8);
    const inBar = step % 8;
    const inten = (bar % 32) / 31;
    const tones = this.chordTones(bar);
    const root = this.cfg?.root ?? 55;
    const chord = AmbienceEngine.PROGRESSION[bar % 8];

    // String pad swell at each bar start.
    if (inBar === 0) this.stringPad(tones.slice(0, 4), t, 0.05 + inten * 0.11);
    // Bass pulse on beats (steps 0 and 4), stronger as it builds.
    if (inBar === 0 || inBar === 4) {
      const bassHz = root * 4 * Math.pow(2, chord.rootSemi / 12);
      this.bassNote(bassHz, t, 0.10 + inten * 0.10);
    }
    // Driving piano arpeggio — always present, velocity follows build.
    const idx = AmbienceEngine.ARP[step % 16];
    const accent = inBar % 4 === 0 ? 1 : inBar % 2 === 0 ? 0.78 : 0.62;
    const vel = accent * (0.34 + inten * 0.5);
    this.pianoNote(tones[idx % tones.length], t, vel);
    // Upper octave echo line enters in later loops.
    if (inten > 0.45 && inBar % 2 === 0) {
      this.pianoNote(tones[(idx + 2) % tones.length] * 2, t, vel * 0.42);
    }
    // Sparse high melody notes at peak intensity (original line).
    if (inten > 0.72 && (step % 16 === 6 || step % 16 === 14)) {
      this.pianoNote(tones[4] * 2, t, 0.5);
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
      [1, 1, 'triangle'], [2, 0.42, 'sine'], [3, 0.16, 'sine'], [4.01, 0.06, 'sine'],
    ];
    for (const [mult, amp, type] of partials) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = freq * mult;
      const g = ctx.createGain(); g.gain.value = amp;
      o.connect(g); g.connect(lp);
      o.start(t); o.stop(t + 2.5);
    }
  }

  /** Swelling string pad: detuned saws through a dark lowpass, slow attack. */
  private stringPad(freqs: number[], t: number, level: number) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const barDur = (60 / AmbienceEngine.BPM) * 4;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1150; lp.Q.value = 0.5;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(level, t + barDur * 0.55);
    out.gain.exponentialRampToValueAtTime(0.0001, t + barDur * 1.25);
    lp.connect(out); out.connect(this.musicBus);
    if (this.reverb) out.connect(this.reverb);
    for (const freq of freqs) {
      for (const det of [-7, 0, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = freq / 2; o.detune.value = det;
        const g = ctx.createGain(); g.gain.value = 0.16;
        o.connect(g); g.connect(lp);
        o.start(t); o.stop(t + barDur * 1.3);
      }
    }
  }

  private bassNote(freq: number, t: number, velocity: number) {
    if (!this.ctx || !this.musicBus) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine'; o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(velocity, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    o.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + 0.9);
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
    void this.ctx?.resume().then(() => this.notify()).catch(() => this.notify());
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
  } catch { /* preference unavailable — default on */ }
  return engine.unlock(ambienceFor(route));
}

export function SoundToggle({ route }: { route: string }) {
  const [on, setOn] = useState<boolean>(() => {
    try { return localStorage.getItem('chetz-sound') !== 'off'; } catch { return true; }
  });
  const [playing, setPlaying] = useState(engine.playing);
  const onRef = useRef(on);
  onRef.current = on;
  const routeRef = useRef(route);
  routeRef.current = route;

  useEffect(() => engine.subscribe(() => setPlaying(engine.playing)), []);

  // Fallback unlock on any first gesture; BEGIN JOURNEY/toggle also call
  // unlock synchronously in their own handlers.
  useEffect(() => {
    const kick = () => {
      if (!onRef.current) return;
      engine.unlock(ambienceFor(routeRef.current));
    };
    window.addEventListener('pointerdown', kick, { passive: true });
    window.addEventListener('touchend', kick, { passive: true });
    window.addEventListener('keydown', kick);
    const vis = () => {
      if (!engine.started) return;
      engine.fadeTo(document.hidden || !onRef.current ? 0 : MASTER_LEVEL, 0.8);
      if (!document.hidden && onRef.current) engine.resume();
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      window.removeEventListener('pointerdown', kick);
      window.removeEventListener('touchend', kick);
      window.removeEventListener('keydown', kick);
      document.removeEventListener('visibilitychange', vis);
    };
  }, []);

  // Crossfade ambience when entering a planet.
  useEffect(() => {
    if (engine.started && on) engine.crossfade(ambienceFor(route));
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
    try { localStorage.setItem('chetz-sound', next ? 'on' : 'off'); } catch { /* ignore */ }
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
      className={`sound-toggle${on ? '' : ' is-off'}${playing ? ' is-playing' : ''}`}
      onClick={toggle}
      aria-pressed={on}
      aria-label={!on ? 'Ambient sound is off. Turn it on' : playing ? 'Turn ambient sound off' : 'Tap to start ambient sound'}
      data-audio-state={engine.state}
      data-audio-playing={playing ? 'true' : 'false'}
    >
      <span className={`sound-bars${playing ? ' is-on' : ''}`} aria-hidden="true">
        <i /><i /><i /><i />
      </span>
      {label}
    </button>
  );
}

/* ---------------- walking-through-space transition ----------------
 * On entering a destination: camera push-in through depth-layered
 * stars (radial streaks accelerating past), slight drift/bob and a
 * vignette breathe, then the planet page settles. ~1.25s, canvas,
 * particle-capped, pointer-events none. Reduced motion: no canvas
 * (page fade via CSS only). */
export function SpaceTransition({ route, reducedMotion, quality }: { route: string; reducedMotion: boolean; quality: QualitySettings }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, quality.dpr);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = `${w}px`; canvas.style.height = `${h}px`;
    const dark = document.documentElement.dataset.theme !== 'light';
    const cfg = ambienceFor(route);

    interface P { ang: number; dist: number; speed: number; size: number; warm: boolean }
    const COUNT = quality.tier === 'high' ? 460 : quality.tier === 'medium' ? 180 : 110;
    const parts: P[] = Array.from({ length: COUNT }, () => ({
      ang: Math.random() * Math.PI * 2,
      dist: Math.pow(Math.random(), 1.6),
      speed: 0.35 + Math.random() * 1.15,
      size: 0.4 + Math.pow(Math.random(), 2) * 1.5,
      warm: Math.random() < 0.3,
    }));

    const DURATION = quality.tier === 'high' ? 1250 : 900;
    const start = performance.now();
    let raf = 0;
    const draw = (now: number) => {
      const t = Math.min(Math.max((now - start) / DURATION, 0), 1);
      const ease = 1 - Math.pow(1 - t, 3);
      const fade = t < 0.55 ? Math.min(t / 0.18, 1) : 1 - (t - 0.55) / 0.45;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // deep-space wash that breathes in/out with the push-in
      ctx.fillStyle = dark
        ? `rgba(3,4,10,${0.62 * fade})`
        : `rgba(246,238,222,${0.55 * fade})`;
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
        grad.addColorStop(1, p.warm
          ? `hsla(${cfg.hues[0]}, 70%, ${dark ? 82 : 55}%, ${alpha})`
          : `rgba(${dark ? '235,240,255' : '90,70,50'},${alpha})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = p.size * (0.5 + d0);
        ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x, y); ctx.stroke();
      }
      if (t < 1) raf = requestAnimationFrame(draw);
      else ctx.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [route, reducedMotion, quality]);

  return <canvas ref={canvasRef} className="space-transition" aria-hidden="true" />;
}
