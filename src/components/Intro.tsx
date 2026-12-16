import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import gsap from 'gsap';
import chetzTitle from '../assets/chetz-title-dark';
import type { Theme } from './UniverseCanvas';

/**
 * Cinematic intro sequence (blueprint 05_Final_Animation_Storyboard):
 * 01 Void → 02 First Light → 03 Universe Awakens → 04 Ringed Planet →
 * 05 Title Reveal → homepage arrival. Real 3D (R3F/Three) + GSAP timeline.
 * Film storyboard is 20s; web version compresses proportionally to ~7s,
 * returning visitors get a shortened pass, SKIP INTRO always visible.
 */
interface Params {
  glow: number; light: number; stars: number; nebula: number;
  planet: number; camZ: number; camX: number; flare: number;
}

function radialTexture(stops: [number, string][], size = 256): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

function planetTexture(light: boolean): THREE.CanvasTexture {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const bands = light
    ? ['#e8d9bd', '#d9bd94', '#efe3cb', '#c8a87e', '#e2cda6', '#bfa07c', '#eadfc6', '#d3b58c']
    : ['#9a6c44', '#b98a5c', '#c9a06e', '#a87a4e', '#c29468', '#8f623c', '#bb9164', '#a3744a'];
  for (let y = 0; y < h; y++) {
    const t = y / h;
    const band = bands[Math.floor((t * 30 + Math.sin(t * 90) * 0.5 + 30) % bands.length)];
    ctx.fillStyle = band;
    ctx.fillRect(0, y, w, 1);
  }
  // Turbulent swirls / storms
  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const len = 20 + Math.random() * 130;
    ctx.strokeStyle = `rgba(${light ? '255,250,238' : '255,220,180'},${0.03 + Math.random() * 0.07})`;
    ctx.lineWidth = 0.6 + Math.random() * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + len * 0.3, y + (Math.random() - 0.5) * 14, x + len * 0.7, y + (Math.random() - 0.5) * 14, x + len, y);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * w, y = h * 0.2 + Math.random() * h * 0.6, r = 4 + Math.random() * 16;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, light ? 'rgba(255,252,244,0.5)' : 'rgba(255,214,170,0.45)');
    g.addColorStop(1, 'rgba(255,220,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, r * 1.8, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Soften banding into turbulent gas: blurred self-overlay + fine streaks.
  const soft = document.createElement('canvas');
  soft.width = w; soft.height = h;
  soft.getContext('2d')!.drawImage(c, 0, 0);
  ctx.globalAlpha = 0.55;
  ctx.filter = 'blur(6px)';
  ctx.drawImage(soft, 0, 0);
  ctx.filter = 'none';
  ctx.globalAlpha = 1;
  for (let i = 0; i < 5200; i++) {
    const x = Math.random() * w, y = Math.random() * h, len = 14 + Math.random() * 90;
    ctx.strokeStyle = Math.random() > 0.5
      ? `rgba(255,236,205,${0.025 + Math.random() * 0.05})`
      : `rgba(90,52,26,${0.025 + Math.random() * 0.05})`;
    ctx.lineWidth = 0.5 + Math.random() * 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y + (Math.random() - 0.5) * 6); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function ringTexture(light: boolean): THREE.CanvasTexture {
  const w = 1024;
  const c = document.createElement('canvas');
  c.width = w; c.height = 8;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < w; x++) {
    const t = x / w;
    const gap = (t > 0.52 && t < 0.58) || (t > 0.82 && t < 0.845) || t < 0.03;
    const a = gap ? 0.04 : Math.min(1, Math.sin(t * Math.PI) * 1.25) * (0.45 + 0.55 * Math.abs(Math.sin(t * 90)));
    ctx.fillStyle = light ? `rgba(216,196,164,${a})` : `rgba(178,150,116,${a * 0.82})`;
    ctx.fillRect(x, 0, 1, 8);
  }
  return new THREE.CanvasTexture(c);
}

function Scene({ theme, params, mobile }: { theme: Theme; params: React.RefObject<Params>; mobile: boolean }) {
  const light = theme === 'light';
  const { camera, viewport } = useThree();
  const starsRef = useRef<THREE.Points>(null);
  const starMat = useRef<THREE.PointsMaterial>(null);
  const nebulaRef = useRef<THREE.Group>(null);
  const lightSprite = useRef<THREE.Sprite>(null);
  const lightMat = useRef<THREE.SpriteMaterial>(null);
  const flareMat = useRef<THREE.MeshBasicMaterial>(null);
  const flareMat2 = useRef<THREE.MeshBasicMaterial>(null);
  const glowMat = useRef<THREE.SpriteMaterial>(null);
  const planetGroup = useRef<THREE.Group>(null);
  const planetMesh = useRef<THREE.Mesh>(null);
  const ringMesh = useRef<THREE.Mesh>(null);
  const atmoMat = useRef<THREE.ShaderMaterial>(null);

  const glowTex = useMemo(() => radialTexture([[0, 'rgba(255,244,220,1)'], [0.25, 'rgba(255,205,140,0.55)'], [0.6, 'rgba(240,140,80,0.16)'], [1, 'rgba(240,140,80,0)']]), []);
  const nebTexA = useMemo(() => radialTexture([[0, light ? 'rgba(255,214,190,0.9)' : 'rgba(255,150,80,0.9)'], [0.5, light ? 'rgba(240,190,200,0.35)' : 'rgba(200,90,90,0.35)'], [1, 'rgba(200,90,90,0)']]), [light]);
  const nebTexB = useMemo(() => radialTexture([[0, light ? 'rgba(205,190,240,0.9)' : 'rgba(150,110,255,0.9)'], [0.5, light ? 'rgba(190,180,235,0.35)' : 'rgba(110,70,220,0.35)'], [1, 'rgba(110,70,220,0)']]), [light]);
  const pTex = useMemo(() => planetTexture(light), [light]);
  const rTex = useMemo(() => ringTexture(light), [light]);

  const starGeo = useMemo(() => {
    const count = mobile ? 900 : 2600;
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = light
      ? [[0.55, 0.5, 0.75], [0.8, 0.62, 0.45], [0.45, 0.5, 0.7]]
      : [[1, 0.95, 0.88], [0.75, 0.82, 1], [1, 0.82, 0.62], [0.85, 0.75, 1]];
    for (let i = 0; i < count; i++) {
      const r = 16 + Math.random() * 26;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.62;
      pos[i * 3 + 2] = -Math.abs(r * Math.sin(ph) * Math.sin(th)) - 4;
      const c = palette[Math.floor(Math.random() * palette.length)];
      col.set(c, i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, [mobile, light]);

  const nebulaSprites = useMemo(() => {
    const arr: { pos: [number, number, number]; scale: number; tex: 'a' | 'b'; base: number }[] = [];
    const n = mobile ? 16 : 30;
    for (let i = 0; i < n; i++) {
      const cluster = i % 3;
      const cx = cluster === 0 ? -3.4 : cluster === 1 ? 2.8 : 0.4;
      const cy = cluster === 0 ? 1.7 : cluster === 1 ? 1.2 : -0.6;
      arr.push({
        pos: [cx + (Math.random() - 0.5) * 5.2, cy + (Math.random() - 0.5) * 2.6, -7 - Math.random() * 5],
        scale: 3.4 + Math.random() * 5.4,
        tex: i % 2 ? 'a' : 'b',
        base: 0.06 + Math.random() * 0.13,
      });
    }
    return arr;
  }, [mobile]);

  const ringGeo = useMemo(() => {
    const inner = 3.15, outer = 5.6;
    const g = new THREE.RingGeometry(inner, outer, 160, 1);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - inner) / (outer - inner), 0.5);
    }
    return g;
  }, []);

  useFrame((state, delta) => {
    const p = params.current;
    const t = state.clock.elapsedTime;
    camera.position.z = p.camZ;
    camera.position.x = p.camX + Math.sin(t * 0.12) * 0.08;
    camera.lookAt(0, 0, -4);
    if (glowMat.current) glowMat.current.opacity = p.glow * (0.16 + Math.sin(t * 1.6) * 0.05);
    if (lightMat.current) lightMat.current.opacity = p.light;
    if (lightSprite.current) {
      const s = 0.25 + p.light * 3.4;
      lightSprite.current.scale.set(s, s, 1);
    }
    const flare = p.flare * 0.5;
    if (flareMat.current) flareMat.current.opacity = flare;
    if (flareMat2.current) flareMat2.current.opacity = flare * 0.8;
    if (starMat.current) starMat.current.opacity = p.stars * (light ? 0.75 : 0.95);
    if (starsRef.current) starsRef.current.rotation.z += delta * 0.004;
    if (nebulaRef.current) {
      nebulaRef.current.children.forEach((child, i) => {
        const m = (child as THREE.Sprite).material as THREE.SpriteMaterial;
        m.opacity = p.nebula * nebulaSprites[i].base * (light ? 1.15 : 1);
        child.position.x += Math.sin(t * 0.1 + i) * delta * 0.03;
      });
    }
    if (planetGroup.current) {
      const e = p.planet;
      const aspect = viewport.width / viewport.height;
      const baseX = aspect < 0.8 ? 1.7 : 4.15;
      const baseY = aspect < 0.8 ? -2.7 : -2.75;
      planetGroup.current.position.set(baseX + (1 - e) * 3.4, baseY - (1 - e) * 1.5, -2.2);
      const s = (aspect < 0.8 ? 0.62 : 0.92) * (0.82 + e * 0.18);
      planetGroup.current.scale.setScalar(s);
      planetGroup.current.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            m.transparent = true;
            const base = (m.userData.baseOpacity as number | undefined) ?? 1;
            m.opacity = base * e;
          });
        }
      });
    }
    if (atmoMat.current) atmoMat.current.uniforms.uOpacity.value = p.planet * 0.3;
    if (planetMesh.current) planetMesh.current.rotation.y += delta * 0.022;
    if (ringMesh.current) ringMesh.current.rotation.z += delta * 0.006;
  });

  return (
    <>
      <ambientLight intensity={light ? 0.95 : 0.32} />
      <directionalLight position={[-6, 3.5, 5]} intensity={light ? 1.7 : 2.6} color={light ? '#ffe9cf' : '#ffd9ae'} />
      <directionalLight position={[7, -2, 3]} intensity={0.55} color="#8b7bff" />
      {/* Stage 1 — void glow */}
      <sprite position={[0.4, 0.3, -9]} scale={[13, 8, 1]}>
        <spriteMaterial ref={glowMat} map={glowTex} transparent opacity={0} depthWrite={false} blending={light ? THREE.NormalBlending : THREE.AdditiveBlending} />
      </sprite>
      {/* Stage 3 — nebula */}
      <group ref={nebulaRef}>
        {nebulaSprites.map((s, i) => (
          <sprite key={i} position={s.pos} scale={[s.scale, s.scale * 0.62, 1]}>
            <spriteMaterial map={s.tex === 'a' ? nebTexA : nebTexB} transparent opacity={0} depthWrite={false} blending={light ? THREE.NormalBlending : THREE.AdditiveBlending} />
          </sprite>
        ))}
      </group>
      {/* Stage 3 — starfield */}
      <points ref={starsRef} geometry={starGeo}>
        <pointsMaterial ref={starMat} size={0.075} vertexColors transparent opacity={0} depthWrite={false} sizeAttenuation />
      </points>
      {/* Stage 2 — first light + flare */}
      <sprite ref={lightSprite} position={[0, 0.15, -6]}>
        <spriteMaterial ref={lightMat} map={glowTex} transparent opacity={0} depthWrite={false} blending={light ? THREE.NormalBlending : THREE.AdditiveBlending} />
      </sprite>
      <mesh position={[0, 0.15, -6]} rotation={[0, 0, 0.6]}>
        <planeGeometry args={[4.6, 0.028]} />
        <meshBasicMaterial ref={flareMat} color={light ? '#d9a86c' : '#ffe4bb'} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh position={[0, 0.15, -6]} rotation={[0, 0, 0.6 + Math.PI / 2]}>
        <planeGeometry args={[3.4, 0.024]} />
        <meshBasicMaterial ref={flareMat2} color={light ? '#c9a8e8' : '#ffe4bb'} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {/* Stage 4 — ringed planet, bottom-right cropped */}
      <group ref={planetGroup}>
        <mesh ref={planetMesh}>
          <sphereGeometry args={[2.6, 64, 64]} />
          <meshStandardMaterial map={pTex} roughness={0.82} metalness={0.04} transparent opacity={0} />
        </mesh>
        {/* atmosphere rim */}
        <mesh scale={1.045}>
          <sphereGeometry args={[2.6, 48, 48]} />
          <shaderMaterial
            ref={atmoMat}
            transparent
            depthWrite={false}
            side={THREE.BackSide}
            blending={THREE.AdditiveBlending}
            uniforms={{ uColor: { value: new THREE.Color(light ? '#e8c9a8' : '#9a86ff') }, uOpacity: { value: 0.55 } }}
            vertexShader={`varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`}
            fragmentShader={`uniform vec3 uColor; uniform float uOpacity; varying vec3 vN; void main(){ float f = pow(0.72 - dot(vN, vec3(0.0,0.0,1.0)), 2.4); gl_FragColor = vec4(uColor, f * uOpacity); }`}
          />
        </mesh>
        <mesh ref={ringMesh} geometry={ringGeo} rotation={[-1.22, 0, -0.34]}>
          <meshBasicMaterial map={rTex} transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}

const STAGES = ['01 — THE VOID', '02 — FIRST LIGHT', '03 — UNIVERSE AWAKENS', '04 — RINGED PLANET', '05 — TITLE REVEAL'];

export default function Intro({
  theme, reducedMotion, onDone,
}: {
  theme: Theme; reducedMotion: boolean; onDone: () => void;
}) {
  const [gone, setGone] = useState(false);
  const [stage, setStage] = useState(0);
  const [webgl] = useState(() => {
    try {
      const c = document.createElement('canvas');
      return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
    } catch { return false; }
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const params = useRef<Params>({ glow: 0, light: 0, stars: 0, nebula: 0, planet: 0, camZ: 13.5, camX: 0, flare: 0 });
  const finished = useRef(false);
  const timeline = useRef<gsap.core.Timeline | null>(null);
  const mobile = typeof window !== 'undefined' && window.innerWidth < 768;

  const finish = (fast = false) => {
    if (finished.current) return;
    finished.current = true;
    try { localStorage.setItem('chetz-intro-seen', '1'); } catch { /* private mode */ }
    onDone();
    const root = rootRef.current;
    if (root) {
      gsap.to(root, {
        opacity: 0, scale: fast ? 1 : 1.06, filter: 'blur(6px)',
        duration: fast ? 0.35 : 0.95, ease: 'power2.inOut',
        onComplete: () => setGone(true),
      });
    } else setGone(true);
  };

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    const seen = (() => { try { return localStorage.getItem('chetz-intro-seen') === '1'; } catch { return false; } })();
    const force = new URLSearchParams(window.location.search).get('intro');
    if (reducedMotion || force === 'skip') {
      const t = window.setTimeout(() => finish(true), 320);
      return () => { window.clearTimeout(t); document.body.style.overflow = ''; };
    }
    const scale = force === 'full' ? 1 : seen ? 0.34 : 1;
    const p = params.current;
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut' } });
    timeline.current = tl;
    tl.timeScale(1 / scale);
    // Stage 1 — void glow pulses in
    tl.to(p, { glow: 1, duration: 0.9 }, 0)
      .call(() => setStage(1), [], 0.75)
      // Stage 2 — first light ignites, camera dollies forward
      .to(p, { light: 1, flare: 1, camZ: 11.4, duration: 1.35, ease: 'power3.out' }, 0.75)
      .call(() => setStage(2), [], 1.9)
      // Stage 3 — stars + nebula awaken, light settles, orbital drift
      .to(p, { stars: 1, nebula: 1, light: 0.3, flare: 0, camZ: 10.4, camX: -0.35, duration: 1.8 }, 1.9)
      .call(() => setStage(3), [], 3.3)
      // Stage 4 — ringed planet tracks in bottom-right
      .to(p, { planet: 1, camX: 0.25, duration: 2.0, ease: 'power3.out' }, 3.3)
      .call(() => setStage(4), [], 4.7);
    if (brandRef.current) {
      tl.fromTo(brandRef.current,
        { opacity: 0, y: 34, filter: 'blur(14px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.5, ease: 'power3.out' }, 4.7);
    }
    // Stage 6 — arrival into homepage
    tl.call(() => finish(false), [], 6.55);
    const hard = window.setTimeout(() => finish(true), 9500);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter') finish(true); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(hard);
      window.removeEventListener('keydown', onKey);
      tl.kill();
      document.body.style.overflow = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (gone) document.body.style.overflow = ''; }, [gone]);

  if (gone) return null;
  const light = theme === 'light';
  return (
    <div
      ref={rootRef}
      className="intro-root"
      role="dialog"
      aria-label="CHETZ Creative Universe intro"
      style={{
        background: light
          ? 'radial-gradient(120% 90% at 50% 40%, #fdf8ee 0%, #f6ecdd 55%, #efe0d2 100%)'
          : 'radial-gradient(120% 90% at 50% 42%, #0b1020 0%, #050509 62%, #02030a 100%)',
      }}
    >
      {webgl && !reducedMotion ? (
        <Canvas
          dpr={[1, mobile ? 1.5 : 1.75]}
          camera={{ position: [0, 0, 13.5], fov: 52, near: 0.1, far: 80 }}
          gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          style={{ position: 'absolute', inset: 0 }}
        >
          <Scene theme={theme} params={params} mobile={mobile} />
        </Canvas>
      ) : (
        <div aria-hidden="true" className="intro-fallback" />
      )}

      {/* Stage 5 — brand reveal */}
      <div ref={brandRef} className="intro-brand" style={{ opacity: 0 }}>
        <p className="intro-brand-eyebrow">WELCOME TO</p>
        <div
          aria-hidden="true"
          className="hero-title-img intro-title-img"
          style={{ WebkitMaskImage: `url(${chetzTitle})`, maskImage: `url(${chetzTitle})` }}
        />
        <p className="intro-brand-sub">CREATIVE UNIVERSE</p>
        <p className="intro-brand-philosophy">CREATE. EXPLORE. CONNECT. EVOLVE.</p>
      </div>

      <p className="intro-stage" aria-hidden="true">{STAGES[stage]}</p>
      <button type="button" className="intro-skip" onClick={() => finish(true)} data-cursor="button" aria-label="Skip intro">
        SKIP INTRO&nbsp;&nbsp;→
      </button>
    </div>
  );
}
