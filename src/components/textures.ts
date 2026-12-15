import * as THREE from 'three';

/** Deterministic pseudo-random so planets look identical on every load. */
function seeded(seed: number) {
  let s = seed * 9301 + 49297;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/* ---- Periodic value noise + fbm (wraps in x so the texture seam vanishes) ---- */
function hash(ix: number, iy: number, seed: number): number {
  let h = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number, periodX: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const wrap = (i: number) => ((i % periodX) + periodX) % periodX;
  const a = hash(wrap(xi), yi, seed);
  const b = hash(wrap(xi + 1), yi, seed);
  const c = hash(wrap(xi), yi + 1, seed);
  const d = hash(wrap(xi + 1), yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal Brownian motion over equirectangular uv, seamless in u. */
function fbm(u: number, v: number, seed: number, octaves = 6): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 4;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * valueNoise(u * freq, v * freq * 0.62, freq, seed + o * 131);
    norm += amp;
    amp *= 0.52;
    freq *= 2;
  }
  return sum / norm;
}

export interface PlanetMaps {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
}

/**
 * High-fidelity procedural planet: multi-octave fbm continents with domain
 * warping, latitudinal banding, polar caps, craters, speckle and optional
 * city-light clusters. Returns colour + bump maps for real relief shading.
 */
export function makePlanetMaps(
  palette: [string, string, string, string],
  banding: number,
  seed: number,
  size = 1024,
  cityLights = false,
  craterCount = 55,
): PlanetMaps {
  const rand = seeded(seed);
  const w = size;
  const h = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  const img = ctx.createImageData(w, h);
  const bimg = bctx.createImageData(w, h);
  const stops = palette.map(hexToRgb);
  const ramp = (t: number): [number, number, number] => {
    const c = Math.min(0.999, Math.max(0, t)) * 3;
    const i = Math.floor(c);
    const f = c - i;
    const a = stops[i];
    const b = stops[i + 1];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  };

  for (let y = 0; y < h; y++) {
    const v = y / h;
    const lat = Math.abs(v - 0.5) * 2; // 0 equator → 1 poles
    for (let x = 0; x < w; x++) {
      const u = x / w;
      // Domain-warped continents.
      const warp = fbm(u + 0.37, v + 0.11, seed + 900, 4);
      const continent = fbm(u + warp * 0.16, v + warp * 0.08, seed, 6);
      const detail = fbm(u, v, seed + 500, 5);
      const band =
        0.5 + 0.5 * Math.sin((v + continent * 0.06) * Math.PI * (5 + banding * 13) + seed);
      let e = continent * 0.78 + detail * 0.34 - 0.1;
      e += (band - 0.5) * banding * 0.22;
      e -= lat * lat * 0.16;
      const t = Math.min(1, Math.max(0, e));
      let [r, g, b] = ramp(Math.pow(t, 0.9));
      // Fine grain.
      const grain = 0.92 + detail * 0.16;
      r *= grain;
      g *= grain;
      b *= grain;
      // Polar caps, broken up by noise.
      const cap = THREE.MathUtils.smoothstep(lat + (detail - 0.5) * 0.14, 0.86, 0.99);
      if (cap > 0) {
        const cr = 225;
        const cg = 232;
        const cb = 240;
        r += (cr - r) * cap * 0.75;
        g += (cg - g) * cap * 0.75;
        b += (cb - b) * cap * 0.75;
      }
      const idx = (y * w + x) * 4;
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
      const bv = Math.round(Math.min(1, Math.max(0, e)) * 255);
      bimg.data[idx] = bv;
      bimg.data[idx + 1] = bv;
      bimg.data[idx + 2] = bv;
      bimg.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bimg, 0, 0);

  // Craters: dark bowl + lit rim arc, wrapped horizontally.
  for (let i = 0; i < craterCount; i++) {
    const x = rand() * w;
    const y = h * (0.1 + rand() * 0.8);
    const rad = 1.5 + Math.pow(rand(), 2) * (size / 42);
    for (const ox of [0, -w, w]) {
      ctx.beginPath();
      ctx.arc(x + ox, y, rad, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(0,0,0,${0.06 + rand() * 0.1})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + ox, y, rad, Math.PI * 0.9, Math.PI * 1.75);
      ctx.strokeStyle = `rgba(255,238,214,${0.05 + rand() * 0.09})`;
      ctx.lineWidth = Math.max(1, rad * 0.14);
      ctx.stroke();
    }
  }

  // Cloud wisps, stretched and sparse.
  for (let i = 0; i < 46; i++) {
    const x = rand() * w;
    const y = h * (0.12 + rand() * 0.76);
    const rx = 30 + rand() * (size / 5);
    const ry = rx * (0.05 + rand() * 0.09);
    for (const ox of [0, -w, w]) {
      const grad = ctx.createRadialGradient(x + ox, y, 0, x + ox, y, rx);
      grad.addColorStop(0, `rgba(255,250,240,${0.03 + rand() * 0.07})`);
      grad.addColorStop(1, 'rgba(255,250,240,0)');
      ctx.save();
      ctx.translate(x + ox, y);
      ctx.scale(1, ry / rx);
      ctx.translate(-(x + ox), -y);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x + ox, y, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // City-light speckle clusters (read on the dark terminator side).
  if (cityLights) {
    for (let c = 0; c < 16; c++) {
      const cx = rand() * w;
      const cy = h * (0.22 + rand() * 0.56);
      const spread = 6 + rand() * 26;
      const n = 14 + Math.floor(rand() * 34);
      for (let i = 0; i < n; i++) {
        const x = (cx + (rand() - 0.5) * spread * 2 + w) % w;
        const y = cy + (rand() - 0.5) * spread;
        ctx.fillStyle = `rgba(255,${190 + Math.floor(rand() * 50)},120,${0.18 + rand() * 0.35})`;
        ctx.fillRect(x, y, 1.1, 1.1);
      }
    }
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 8;
  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  return { map, bump };
}

/** Back-compat single-texture helper. */
export function makePlanetTexture(
  palette: [string, string, string, string],
  banding: number,
  seed: number,
  size = 1024,
): THREE.CanvasTexture {
  return makePlanetMaps(palette, banding, seed, size).map;
}

/** Soft radial glow sprite texture (nebula, atmosphere halos, star cores). */
export function makeGlowTexture(color: string, innerAlpha = 0.85): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const [r, g, b] = hexToRgb(color);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, `rgba(255,255,255,${innerAlpha})`);
  grad.addColorStop(0.16, `rgba(${r},${g},${b},${innerAlpha * 0.8})`);
  grad.addColorStop(0.42, `rgba(${r},${g},${b},${innerAlpha * 0.3})`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Wispy nebula cloud texture: many small offset blobs, never a plain oval. */
export function makeNebulaTexture(colors: string[], seed: number): THREE.CanvasTexture {
  const rand = seeded(seed);
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 240; i++) {
    const angle = rand() * Math.PI * 2;
    const dist = Math.pow(rand(), 1.7) * size * 0.36;
    const x = size / 2 + Math.cos(angle) * dist * 1.3;
    const y = size / 2 + Math.sin(angle) * dist * 0.68;
    const rad = 8 + rand() * 64;
    const color = colors[Math.floor(rand() * colors.length)];
    const [r, g, b] = hexToRgb(color);
    const a = 0.02 + rand() * 0.075;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(${r},${g},${b},${a})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // Dust lanes: subtractive dark streaks for structure.
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    const x = size / 2 + (rand() - 0.5) * size * 0.62;
    const y = size / 2 + (rand() - 0.5) * size * 0.4;
    const rad = 14 + rand() * 54;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, `rgba(0,0,0,${0.1 + rand() * 0.22})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  // Radial edge fade so the sprite never shows a square boundary.
  ctx.globalCompositeOperation = 'destination-in';
  const mask = ctx.createRadialGradient(size / 2, size / 2, size * 0.16, size / 2, size / 2, size * 0.5);
  mask.addColorStop(0, 'rgba(0,0,0,1)');
  mask.addColorStop(0.7, 'rgba(0,0,0,0.5)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Seamless alpha cloud layer: stretched wisps + swirl bands, wraps in u. */
export function makeCloudTexture(seed: number, size = 1024): THREE.CanvasTexture {
  const rand = seeded(seed);
  const w = size;
  const h = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 520; i++) {
    const x = rand() * w;
    const y = h * (0.06 + rand() * 0.88);
    const rx = 18 + rand() * (size / 4.2);
    const ry = rx * (0.045 + rand() * 0.1);
    const a = 0.025 + rand() * 0.11;
    for (const ox of [0, -w, w]) {
      const grad = ctx.createRadialGradient(x + ox, y, 0, x + ox, y, rx);
      grad.addColorStop(0, `rgba(255,252,246,${a})`);
      grad.addColorStop(0.65, `rgba(255,252,246,${a * 0.45})`);
      grad.addColorStop(1, 'rgba(255,252,246,0)');
      ctx.save();
      ctx.translate(x + ox, y);
      ctx.scale(1, ry / rx);
      ctx.translate(-(x + ox), -y);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(x + ox, y, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Night-side city lights: warm speckle clusters on black, for emissiveMap. */
export function makeCityLightsTexture(seed: number, size = 1024): THREE.CanvasTexture {
  const rand = seeded(seed);
  const w = size;
  const h = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  for (let c = 0; c < 42; c++) {
    const cx = rand() * w;
    const cy = h * (0.18 + rand() * 0.64);
    const spread = 5 + rand() * 34;
    const n = 24 + Math.floor(rand() * 90);
    for (let i = 0; i < n; i++) {
      const x = (cx + (rand() + rand() - 1) * spread + w) % w;
      const y = cy + (rand() + rand() - 1) * spread * 0.55;
      ctx.fillStyle = `rgba(255,${175 + Math.floor(rand() * 60)},105,${0.35 + rand() * 0.65})`;
      const s = rand() < 0.12 ? 1.8 : 1;
      ctx.fillRect(x, y, s, s);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

/** Diffraction sparkle for the nebula's stellar core. */
export function makeSparkleTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.globalCompositeOperation = 'lighter';
  for (const rot of [0, Math.PI / 2]) {
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(rot);
    const grad = ctx.createLinearGradient(-size / 2, 0, size / 2, 0);
    grad.addColorStop(0, 'rgba(255,220,170,0)');
    grad.addColorStop(0.5, 'rgba(255,240,214,0.85)');
    grad.addColorStop(1, 'rgba(255,220,170,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-size / 2, -1.4, size, 2.8);
    ctx.restore();
  }
  const core = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, 34);
  core.addColorStop(0, 'rgba(255,255,255,0.95)');
  core.addColorStop(1, 'rgba(255,220,170,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
