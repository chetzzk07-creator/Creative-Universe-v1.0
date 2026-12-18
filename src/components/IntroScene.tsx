import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { Theme } from './UniverseCanvas';
import type { QualitySettings } from '../lib/quality';

/** Heavy 3D intro scene — lazy-loaded only when the intro plays on
 *  medium/high tiers, so phones never parse Three.js for the gate. */
export interface IntroParams {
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

function flareTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 16;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 512, 0);
  g.addColorStop(0, 'rgba(255,228,187,0)');
  g.addColorStop(0.42, 'rgba(255,228,187,0.55)');
  g.addColorStop(0.5, 'rgba(255,248,232,1)');
  g.addColorStop(0.58, 'rgba(255,228,187,0.55)');
  g.addColorStop(1, 'rgba(255,228,187,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 16);
  const v = ctx.createLinearGradient(0, 0, 0, 16);
  v.addColorStop(0, 'rgba(0,0,0,1)');
  v.addColorStop(0.5, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 512, 16);
  return new THREE.CanvasTexture(c);
}

function planetTexture(light: boolean): THREE.CanvasTexture {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const bands = light
    ? ['#e8d9bd', '#d9bd94', '#efe3cb', '#c8a87e', '#e2cda6', '#bfa07c', '#eadfc6', '#d3b58c']
    : ['#7d5230', '#a97a4c', '#c8a06c', '#8a5f38', '#b98d5c', '#6e4526', '#c39a68', '#8f623c'];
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

function SceneInner({ theme, params, mobile, quality }: { theme: Theme; params: React.RefObject<IntroParams>; mobile: boolean; quality: QualitySettings }) {
  const light = theme === 'light';
  const { camera, viewport } = useThree();
  const starsRef = useRef<THREE.Points>(null);
  const starMat = useRef<THREE.PointsMaterial>(null);
  const dustMat = useRef<THREE.PointsMaterial>(null);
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
  const dustTex = useMemo(() => radialTexture([[0, 'rgba(2,3,10,0.95)'], [0.6, 'rgba(2,3,10,0.55)'], [1, 'rgba(2,3,10,0)']]), []);
  const flareTex = useMemo(() => flareTexture(), []);
  const pTex = useMemo(() => planetTexture(light), [light]);
  const rTex = useMemo(() => ringTexture(light), [light]);

  const starGeo = useMemo(() => {
    const count = quality.introStars;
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
    // Filamentary diagonal band (storyboard stage 03): elongated sprites
    // strung along a diagonal with a bright core centre-right, plus dark
    // dust lanes cutting across it.
    const arr: { pos: [number, number, number]; scale: [number, number]; tex: 'a' | 'b' | 'dust'; base: number; rot: number }[] = [];
    const n = mobile ? 26 : 52;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const bx = -8 + t * 16;
      const by = -3.1 + t * 6.0;
      const spread = 0.55 + Math.sin(t * Math.PI) * 0.9;
      const coreBoost = Math.exp(-Math.pow(t - 0.64, 2) / 0.02);
      arr.push({
        pos: [bx + (Math.random() - 0.5) * 1.6, by + (Math.random() - 0.5) * spread * 2, -8 - Math.random() * 4],
        scale: [2.2 + Math.random() * 3.6 + coreBoost * 2.4, 0.55 + Math.random() * 1.15],
        tex: Math.random() < 0.42 + coreBoost * 0.3 ? 'a' : 'b',
        base: 0.1 + Math.random() * 0.16 + coreBoost * 0.3,
        rot: 0.36 + (Math.random() - 0.5) * 0.35,
      });
    }
    for (let i = 0; i < (mobile ? 5 : 9); i++) {
      const t = 0.15 + Math.random() * 0.75;
      arr.push({
        pos: [-8 + t * 16 + (Math.random() - 0.5), -3.1 + t * 6 + (Math.random() - 0.5) * 1.4, -6.5 - Math.random() * 2],
        scale: [2.6 + Math.random() * 3.4, 0.4 + Math.random() * 0.7],
        tex: 'dust',
        base: 0.16 + Math.random() * 0.2,
        rot: 0.36 + (Math.random() - 0.5) * 0.3,
      });
    }
    return arr;
  }, [mobile]);

  // Nebula dust particles concentrated along the same diagonal band.
  const nebulaDustGeo = useMemo(() => {
    const count = Math.round(quality.introStars * 0.5);
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const palette = light
      ? [[0.85, 0.62, 0.5], [0.62, 0.55, 0.85], [0.95, 0.8, 0.62]]
      : [[1, 0.58, 0.32], [0.62, 0.42, 1], [1, 0.78, 0.5], [0.45, 0.55, 1]];
    for (let i = 0; i < count; i++) {
      const t = Math.pow(Math.random(), 0.85);
      const spread = (Math.random() + Math.random() - 1) * (0.5 + Math.sin(t * Math.PI) * 1.1);
      pos[i * 3] = -8.5 + t * 17 + (Math.random() - 0.5) * 1.2;
      pos[i * 3 + 1] = -3.3 + t * 6.4 + spread;
      pos[i * 3 + 2] = -7.5 - Math.random() * 4.5;
      col.set(palette[Math.floor(Math.random() * palette.length)], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }, [mobile, light]);

  const ringGeo = useMemo(() => {
    const inner = 2.5, outer = 4.85;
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
    if (glowMat.current) glowMat.current.opacity = p.glow * 0.05;
    if (lightMat.current) lightMat.current.opacity = p.light;
    if (lightSprite.current) {
      const s = 0.25 + p.light * 3.4;
      lightSprite.current.scale.set(s, s, 1);
    }
    const flare = p.flare * 0.55;
    if (flareMat.current) flareMat.current.opacity = flare;
    if (flareMat2.current) flareMat2.current.opacity = flare * 0.8;
    if (starMat.current) starMat.current.opacity = p.stars * (light ? 0.6 : 0.8);
    if (dustMat.current) dustMat.current.opacity = p.nebula * (light ? 0.32 : 0.42);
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
      const baseX = aspect < 0.8 ? 0.9 : 3.35;
      const baseY = aspect < 0.8 ? 1.35 : 0.25;
      planetGroup.current.position.set(baseX + (1 - e) * 3.2, baseY - (1 - e) * 0.9, -2.2);
      const s = (aspect < 0.8 ? 0.58 : 0.94) * (0.84 + e * 0.16);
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
      <ambientLight intensity={light ? 0.95 : 0.16} />
      <directionalLight position={[-6, 3.5, 5]} intensity={light ? 1.7 : 3.1} color={light ? '#ffe9cf' : '#ffd9ae'} />
      <directionalLight position={[7, -2, 3]} intensity={0.55} color="#8b7bff" />
      {/* Stage 1 — void glow */}
      <sprite position={[0.4, 0.3, -9]} scale={[13, 8, 1]}>
        <spriteMaterial ref={glowMat} map={glowTex} transparent opacity={0} depthWrite={false} blending={light ? THREE.NormalBlending : THREE.AdditiveBlending} />
      </sprite>
      {/* Stage 3 — nebula */}
      <group ref={nebulaRef}>
        {nebulaSprites.map((s, i) => (
          <sprite key={i} position={s.pos} scale={[s.scale[0], s.scale[1], 1]}>
            <spriteMaterial
              map={s.tex === 'a' ? nebTexA : s.tex === 'b' ? nebTexB : dustTex}
              rotation={s.rot}
              transparent opacity={0} depthWrite={false}
              blending={s.tex === 'dust' || light ? THREE.NormalBlending : THREE.AdditiveBlending}
            />
          </sprite>
        ))}
      </group>
      {/* Stage 3 — starfield */}
      <points ref={starsRef} geometry={starGeo}>
        <pointsMaterial ref={starMat} size={0.075} vertexColors transparent opacity={0} depthWrite={false} sizeAttenuation />
      </points>
      <points geometry={nebulaDustGeo}>
        <pointsMaterial ref={dustMat} size={0.042} vertexColors transparent opacity={0} depthWrite={false} sizeAttenuation blending={light ? THREE.NormalBlending : THREE.AdditiveBlending} />
      </points>
      {/* Stage 2 — first light + flare */}
      <sprite ref={lightSprite} position={[0, 0.15, -6]}>
        <spriteMaterial ref={lightMat} map={glowTex} transparent opacity={0} depthWrite={false} blending={light ? THREE.NormalBlending : THREE.AdditiveBlending} />
      </sprite>
      <mesh position={[0, 0.15, -6]} rotation={[0, 0, -0.62]}>
        <planeGeometry args={[12.5, 0.16]} />
        <meshBasicMaterial ref={flareMat} map={flareTex} color={light ? '#d9a86c' : '#ffe4bb'} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh position={[0, 0.15, -6]} rotation={[0, 0, -0.62 + Math.PI / 2]}>
        <planeGeometry args={[9, 0.12]} />
        <meshBasicMaterial ref={flareMat2} map={flareTex} color={light ? '#c9a8e8' : '#ffe9c9'} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {/* Stage 4 — ringed planet, bottom-right cropped */}
      <group ref={planetGroup}>
        <mesh ref={planetMesh}>
          <sphereGeometry args={[2.0, quality.tier === 'high' ? 64 : 36, quality.tier === 'high' ? 64 : 36]} />
          <meshStandardMaterial map={pTex} bumpMap={pTex} bumpScale={0.6} roughness={0.9} metalness={0.02} transparent opacity={0} />
        </mesh>
        {/* atmosphere rim */}
        <mesh scale={1.045}>
          <sphereGeometry args={[2.0, quality.tier === 'high' ? 48 : 28, quality.tier === 'high' ? 48 : 28]} />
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
        <mesh ref={ringMesh} geometry={ringGeo} rotation={[-1.34, 0, -0.30]}>
          <meshBasicMaterial map={rTex} transparent opacity={0} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
      </group>
    </>
  );
}



export default function IntroScene({ theme, params, mobile, quality }: { theme: Theme; params: React.RefObject<IntroParams>; mobile: boolean; quality: QualitySettings }) {
  return (
    <Canvas
      dpr={[1, quality.dpr]}
      camera={{ position: [0, 0, 13.5], fov: 52, near: 0.1, far: 80 }}
      gl={{ antialias: quality.tier === 'high', alpha: true, powerPreference: quality.tier === 'high' ? 'high-performance' : 'default', stencil: false }}
      style={{ position: 'absolute', inset: 0 }}
    >
      <SceneInner theme={theme} params={params} mobile={mobile} quality={quality} />
    </Canvas>
  );
}
