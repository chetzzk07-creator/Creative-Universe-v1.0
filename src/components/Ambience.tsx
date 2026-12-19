import { useEffect, useRef, useState } from 'react';
import type { Theme } from './UniverseCanvas';
import type { QualitySettings } from '../lib/quality';

/**
 * Per-planet realistic background + generated ambient sound.
 * Background: photographic-depth nebula (layered soft gas + dark dust
 * lanes), steady realistic starfield in three depth layers, slow
 * parallax, vignette. No sparkles/glitter — restrained and cinematic.
 * Sound: WebAudio deep-space pad. The fundamental stays deep, but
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
  private voices: OscillatorNode[] = [];
  private chordVoices: OscillatorNode[] = [];
  private cfg: AmbienceConfig | null = null;
  private chordIndex = 0;
  private chordTimer = 0;
  private pluckTimer = 0;
  private plucksPlayed = 0;
  private filter: BiquadFilterNode | null = null;
  private muted = false;
  private listeners = new Set<() => void>();
  started = false;

  get state(): AudioContextState | 'unstarted' {
    return this.ctx?.state ?? 'unstarted';
  }

  get masterGain(): number {
    return this.master?.gain.value ?? 0;
  }

  /** True only when sound is genuinely audible, not merely preferred. */
  get playing(): boolean {
    return this.started && !this.muted && this.ctx?.state === 'running' && this.masterGain > 0.01;
  }

  snapshot() {
    return {
      started: this.started,
      state: this.state,
      playing: this.playing,
      masterGain: this.masterGain,
      targetLevel: MASTER_LEVEL,
      voiceFrequencies: this.voices.map((v) => Math.round(v.frequency.value * 10) / 10),
      chordIndex: this.chordIndex,
      chordFrequencies: this.chordVoices.map((v) => Math.round(v.frequency.value * 10) / 10),
      plucksPlayed: this.plucksPlayed,
    };
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  /**
   * Create/resume synchronously in the caller's gesture handler. This is
   * the iOS unlock path: BEGIN JOURNEY and the toggle call it directly,
   * rather than relying on a later effect or animation frame.
   */
  unlock(cfg: AmbienceConfig, feedback = false): boolean {
    this.muted = false;
    if (!this.started) this.start(cfg);
    else this.crossfade(cfg);
    if (!this.ctx) return false;
    // A one-sample silent buffer started in the same gesture is the
    // long-standing iOS unlock nudge; the pad oscillators also start here.
    try {
      const tick = this.ctx.createBufferSource();
      tick.buffer = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      tick.connect(this.ctx.destination);
      tick.start(0);
    } catch { /* context resume below is the primary unlock */ }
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
    ctx.onstatechange = () => this.notify();

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 12;
    compressor.ratio.value = 10;
    compressor.attack.value = 0.03;
    compressor.release.value = 0.35;
    compressor.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(compressor);

    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    // Planet cutoffs describe character, not a ceiling that removes every
    // phone-audible harmonic. Keep the warmth, open the pad enough to hear.
    this.filter.frequency.value = Math.max(1400, cfg.cutoff * 3.2);
    this.filter.Q.value = 0.45;
    this.filter.connect(this.master);

    const mk = (type: OscillatorType, freq: number, gain: number, detune = 0) => {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = freq; o.detune.value = detune;
      const g = ctx.createGain(); g.gain.value = gain;
      o.connect(g); g.connect(this.filter!);
      o.start();
      this.voices.push(o);
      return o;
    };
    // Deep root for headphones, then a restrained harmonic ladder. The
    // octave + fifth-above-octave carry the sound on small speakers;
    // upper voices are only a soft cinematic sheen, never sparkle.
    mk('sine', cfg.root, 0.38);                    // fundamental
    mk('sine', cfg.root * 2, 0.48, -3);            // octave — phone-audible body
    mk('sine', cfg.root * 3, 0.30, 4);             // fifth above octave
    mk('triangle', cfg.root * 4, 0.14, -5);        // second octave pad
    mk('sine', cfg.root * 5, 0.075, 3);            // warm major-third harmonic
    mk('sine', cfg.root * 6, 0.045, -4);           // gentle shimmer

    // Filtered brown noise — deep-space air, now in an audible band.
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf; noise.loop = true;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass'; nFilter.frequency.value = 520; nFilter.Q.value = 0.35;
    const nGain = ctx.createGain(); nGain.gain.value = 0.075;
    noise.connect(nFilter); nFilter.connect(nGain); nGain.connect(this.master);
    noise.start();

    // Slow breathing of the filter.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = Math.max(160, cfg.cutoff * 0.38);
    lfo.connect(lfoGain); lfoGain.connect(this.filter.frequency);
    lfo.start();

    this.cfg = cfg;
    this.startChordPad(cfg);
    this.started = true;
    this.fadeTo(MASTER_LEVEL, 2.2);
    this.notify();
  }

  /** Immediate, warm confirmation when the visitor switches sound on. */
  private feedbackSwell(cfg: AmbienceConfig) {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    [cfg.root * 4, cfg.root * 6].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.012, t + 1.4);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(i === 0 ? 0.24 : 0.11, t + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.1);
      osc.connect(gain); gain.connect(this.master!);
      osc.start(t); osc.stop(t + 2.2);
    });
  }

  /** Slow cinematic progression (i – VI – III – VII in the planet key),
   *  chord pad voices in the phone-audible band + sparse soft plucks,
   *  so the ambience feels like an ambient score, not a static drone. */
  private static PROGRESSION: { rootSemi: number; tones: number[] }[] = [
    { rootSemi: 0, tones: [0, 3, 7, 14] },    // i  (minor, add9 colour)
    { rootSemi: -4, tones: [0, 4, 7, 14] },   // VI (major)
    { rootSemi: 3, tones: [0, 4, 7, 11] },    // III (major)
    { rootSemi: -2, tones: [0, 4, 7, 14] },   // VII (major)
  ];

  private chordFreqs(): number[] {
    const root = this.cfg?.root ?? 55;
    const chord = AmbienceEngine.PROGRESSION[this.chordIndex % AmbienceEngine.PROGRESSION.length];
    // root*4 puts the pad at 196–392Hz — clearly audible on phone speakers.
    return chord.tones.map(
      (semi) => root * 4 * Math.pow(2, (chord.rootSemi + semi) / 12),
    );
  }

  private startChordPad(cfg: AmbienceConfig) {
    if (!this.ctx || !this.master) return;
    const ctx = this.ctx;
    this.cfg = cfg;
    const gains = [0.16, 0.13, 0.11, 0.07];
    this.chordFreqs().forEach((freq, i) => {
      const o = ctx.createOscillator();
      o.type = i < 2 ? 'triangle' : 'sine';
      o.frequency.value = freq;
      o.detune.value = i % 2 === 0 ? -4 : 4;
      const g = ctx.createGain(); g.gain.value = gains[i] ?? 0.08;
      o.connect(g); g.connect(this.filter!);
      o.start();
      this.chordVoices.push(o);
    });
    // Advance the progression every ~9s with a long glide between chords.
    window.clearInterval(this.chordTimer);
    this.chordTimer = window.setInterval(() => {
      if (!this.started) return;
      this.chordIndex = (this.chordIndex + 1) % AmbienceEngine.PROGRESSION.length;
      this.retargetChord(4.5);
      this.notify();
    }, 9000);
    this.schedulePluck();
  }

  private retargetChord(secs: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.chordFreqs().forEach((freq, i) => {
      const voice = this.chordVoices[i];
      if (!voice) return;
      voice.frequency.cancelScheduledValues(t);
      voice.frequency.setValueAtTime(Math.max(voice.frequency.value, 1), t);
      voice.frequency.exponentialRampToValueAtTime(freq, t + secs);
    });
  }

  /** One soft plucked note from the current chord every few seconds —
   *  sparse and low, like a distant piano in a large hall. No sparkle. */
  private schedulePluck() {
    window.clearTimeout(this.pluckTimer);
    const delay = 2600 + Math.random() * 2200;
    this.pluckTimer = window.setTimeout(() => {
      this.playPluck();
      if (this.started) this.schedulePluck();
    }, delay);
  }

  private playPluck() {
    if (!this.ctx || !this.master || this.muted || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const freqs = this.chordFreqs();
    const base = freqs[Math.floor(Math.random() * freqs.length)];
    const freq = base * 2; // one octave above the pad — singable, phone-clear
    const t = ctx.currentTime;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 1600; lp.Q.value = 0.4;
    lp.connect(this.master);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.20, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 3.2);
    gain.connect(lp);
    const osc = ctx.createOscillator();
    osc.type = 'triangle'; osc.frequency.value = freq;
    osc.connect(gain);
    const harm = ctx.createOscillator();
    harm.type = 'sine'; harm.frequency.value = freq * 2;
    const harmGain = ctx.createGain(); harmGain.gain.value = 0.25;
    harm.connect(harmGain); harmGain.connect(gain);
    osc.start(t); harm.start(t);
    osc.stop(t + 3.4); harm.stop(t + 3.4);
    this.plucksPlayed += 1;
    this.notify();
  }

  crossfade(cfg: AmbienceConfig) {
    if (!this.ctx || !this.started) return;
    this.cfg = cfg;
    this.retargetChord(3.2);
    const t = this.ctx.currentTime;
    const ramp = (p: AudioParam, v: number) => {
      p.cancelScheduledValues(t);
      p.setValueAtTime(Math.max(p.value, 0.0001), t);
      p.exponentialRampToValueAtTime(Math.max(v, 0.0001), t + 2.8);
    };
    [1, 2, 3, 4, 5, 6].forEach((multiple, i) => {
      if (this.voices[i]) ramp(this.voices[i].frequency, cfg.root * multiple);
    });
    if (this.filter) ramp(this.filter.frequency, Math.max(1400, cfg.cutoff * 3.2));
  }

  fadeTo(v: number, secs: number) {
    if (!this.ctx || !this.master) return;
    this.muted = v <= 0;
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
