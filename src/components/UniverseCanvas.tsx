import { useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import { destinations, type Destination } from '../data/destinations';
import {
  makeCityLightsTexture,
  makeCloudTexture,
  makeGlowTexture,
  makeNebulaTexture,
} from './textures';
import creatorTex from '../assets/textures/creator';
import designTex from '../assets/textures/design';
import photographyTex from '../assets/textures/photography';
import motionTex from '../assets/textures/motion';
import futureTex from '../assets/textures/future';
import amberTex from '../assets/textures/amber';
import giantTex from '../assets/textures/giant';
import type { QualitySettings } from '../lib/quality';

/* Photoreal equirectangular planet maps (generated, seam-blended, graded
   to the reference palettes, WebP-optimised). */
const PLANET_TEXTURES: Record<string, string> = {
  'creator-planet': creatorTex,
  'design-galaxy': designTex,
  'photography-world': photographyTex,
  'motion-moon': motionTex,
  'future-lab': futureTex,
};

function loadPlanetTexture(url: string): THREE.Texture {
  const tex = new THREE.TextureLoader().load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 2;
  return tex;
}

export type Theme = 'dark' | 'light';

interface SceneProps {
  theme: Theme;
  selectedId: string | null;
  hoveredId: string | null;
  labelsVisible: boolean;
  paused?: boolean;
  reducedMotion: boolean;
  quality: QualitySettings;
  onSelect: (d: Destination) => void;
  onHover: (id: string | null) => void;
}

/* Nebula core position measured from the reference hero panel (~30% / 31%). */
const CORE: [number, number, number] = [-4.0, 2.35, -5.2]; // depth-compensated to land at ~30%/31% on screen
const AMBER: [number, number, number] = [-1.52, -2.32, -0.9];

const atmosphereVertex = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const atmosphereFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uIntensity;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  void main() {
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    vec3 n = normalize(vNormal);
    float fresnel = pow(1.0 - abs(dot(viewDir, n)), 4.2);
    float sunSide = 0.35 + 0.65 * clamp(dot(n, normalize(vec3(-0.62, 0.42, 0.66))) * 0.5 + 0.5, 0.0, 1.0);
    gl_FragColor = vec4(uColor, fresnel * uIntensity * sunSide);
  }
`;

function Atmosphere({
  radius,
  color,
  intensity,
  scale = 1.09,
}: {
  radius: number;
  color: string;
  intensity: number;
  scale?: number;
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: atmosphereVertex,
        fragmentShader: atmosphereFragment,
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uIntensity: { value: intensity },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    [color, intensity],
  );
  return (
    <mesh material={material} scale={scale}>
      <sphereGeometry args={[radius, 32, 32]} />
    </mesh>
  );
}

/* ---------------- Stars: realistic points, near-steady light ---------------- */
const starVertex = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vBright;
  void main() {
    vColor = aColor;
    float tw = 0.94 + 0.06 * sin(uTime * 0.35 + aPhase * 39.0);
    vTwinkle = tw;
    vBright = step(0.86, aPhase);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPixelRatio * tw * (140.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const starFragment = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vBright;
  void main() {
    vec2 uv = gl_PointCoord - 0.5;
    float d = length(uv) * 2.0;
    float core = smoothstep(1.0, 0.0, d);
    core = pow(core, 2.4);
    float a = core * uOpacity * vTwinkle;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor, a);
  }
`;

function StarLayer({
  count,
  radiusMin,
  radiusMax,
  size,
  opacity,
  speed,
  parallax,
  theme,
  reducedMotion,
  seedBase,
}: {
  count: number;
  radiusMin: number;
  radiusMax: number;
  size: number;
  opacity: number;
  speed: number;
  parallax: number;
  theme: Theme;
  reducedMotion: boolean;
  seedBase: number;
}) {
  const ref = useRef<THREE.Points>(null);
  const material = useRef<THREE.ShaderMaterial>(null);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const palette = ['#ffffff', '#cfe0ff', '#ffe3c2', '#e6d9ff', '#ffd9a8'].map(
      (c) => new THREE.Color(c),
    );
    let s = seedBase * 7919 + 13;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let i = 0; i < count; i++) {
      const r = radiusMin + rand() * (radiusMax - radiusMin);
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta) * 1.25;
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.72;
      positions[i * 3 + 2] = -Math.abs(r * Math.sin(phi) * Math.sin(theta)) - 2;
      const c = palette[Math.floor(rand() * palette.length)];
      const dim = 0.4 + rand() * 0.6;
      colors[i * 3] = c.r * dim;
      colors[i * 3 + 1] = c.g * dim;
      colors[i * 3 + 2] = c.b * dim;
      sizes[i] = size * (0.55 + Math.pow(rand(), 2.2) * 1.9);
      phases[i] = rand();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    return geo;
  }, [count, radiusMin, radiusMax, size, seedBase]);

  const shader = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: starVertex,
        fragmentShader: starFragment,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: opacity },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.75) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [opacity],
  );

  useFrame((state, delta) => {
    if (material.current && !reducedMotion) {
      material.current.uniforms.uTime.value = state.clock.elapsedTime;
      material.current.uniforms.uOpacity.value =
        theme === 'dark' ? opacity : opacity * 0.16;
    }
    if (!ref.current || reducedMotion) return;
    ref.current.rotation.z += delta * speed;
    ref.current.position.x = THREE.MathUtils.lerp(
      ref.current.position.x,
      state.pointer.x * parallax,
      0.04,
    );
    ref.current.position.y = THREE.MathUtils.lerp(
      ref.current.position.y,
      state.pointer.y * parallax * 0.6,
      0.04,
    );
  });

  return <points ref={ref} geometry={geometry} material={shader} />;
}

/* ---------------- Nebula: dense particle cluster + wispy sprites ---------------- */
function NebulaCluster({
  count,
  theme,
  reducedMotion,
}: {
  count: number;
  theme: Theme;
  reducedMotion: boolean;
}) {
  const ref = useRef<THREE.Points>(null);
  const glowTex = useMemo(() => makeGlowTexture('#ffb35c', 0.9), []);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    let s = 424243;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    const gauss = () => (rand() + rand() + rand() - 1.5) / 1.5;
    const core = new THREE.Color('#ffd9a0');
    const gold = new THREE.Color('#f59e0b');
    const ember = new THREE.Color('#c2410c');
    const violet = new THREE.Color('#7c3aed');
    const blue = new THREE.Color('#3b82f6');
    for (let i = 0; i < count; i++) {
      const kind = rand();
      let x: number, y: number, z: number;
      let c: THREE.Color;
      if (kind < 0.52) {
        // Dense bright core cluster.
        const spread = Math.pow(rand(), 1.6);
        x = CORE[0] + gauss() * 1.55 * spread + gauss() * 0.22;
        y = CORE[1] + gauss() * 1.0 * spread + gauss() * 0.16;
        z = CORE[2] + gauss() * 0.9;
        const d = Math.min(1, spread * 1.5);
        c = core.clone().lerp(gold, d).lerp(ember, Math.max(0, d - 0.55));
      } else if (kind < 0.78) {
        // Blue-violet wisps above and trailing right of the core.
        const t = rand();
        x = CORE[0] - 0.7 + t * 3.4 + gauss() * 0.55;
        y = CORE[1] + 0.85 - t * 0.55 + gauss() * 0.5;
        z = CORE[2] - 0.7 + gauss() * 0.8;
        c = blue.clone().lerp(violet, rand()).multiplyScalar(0.75);
      } else {
        // Faint ember dust drifting down-right toward the amber planet.
        const t = rand();
        x = CORE[0] + 0.4 + t * 2.6 + gauss() * 0.7;
        y = CORE[1] - 0.5 - t * 2.4 + gauss() * 0.55;
        z = CORE[2] - 0.4 + gauss() * 0.8;
        c = ember.clone().lerp(gold, rand() * 0.6).multiplyScalar(0.42);
      }
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const dim = 0.22 + rand() * 0.6;
      colors[i * 3] = c.r * dim;
      colors[i * 3 + 1] = c.g * dim;
      colors[i * 3 + 2] = c.b * dim;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [count]);

  useFrame((state, delta) => {
    if (!ref.current || reducedMotion) return;
    ref.current.rotation.z += delta * 0.0007;
    ref.current.position.x = THREE.MathUtils.lerp(
      ref.current.position.x,
      state.pointer.x * -0.16,
      0.03,
    );
    ref.current.position.y = THREE.MathUtils.lerp(
      ref.current.position.y,
      state.pointer.y * -0.1,
      0.03,
    );
  });

  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial
        map={glowTex}
        size={0.095}
        sizeAttenuation
        vertexColors
        transparent
        opacity={theme === 'dark' ? 0.62 : 0.5}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

/** Filamentary nebula streams: curl-like particle arcs around the core,
    gold near the heart cooling to violet/blue at the edges (board grading). */
function NebulaFilaments({ count, theme, reducedMotion }: { count: number; theme: Theme; reducedMotion: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const tex = useMemo(() => makeGlowTexture('#ffd9a0', 0.85), []);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    let seed = 1357911;
    const rand = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    const gold = new THREE.Color('#fbbf24');
    const ember = new THREE.Color('#ea580c');
    const violet = new THREE.Color('#8b5cf6');
    const blue = new THREE.Color('#3b82f6');
    const streams = 26;
    for (let i = 0; i < count; i++) {
      const stream = Math.floor(rand() * streams);
      const t = Math.pow(rand(), 0.8);
      const baseAngle = (stream / streams) * Math.PI * 2 + (stream % 5) * 0.37;
      const curl = 1.5 + (stream % 4) * 0.55;
      const radius = 0.25 + t * (2.1 + (stream % 3) * 0.75);
      const angle = baseAngle + t * curl;
      const jitter = (rand() + rand() - 1) * (0.05 + t * 0.34);
      const x = CORE[0] + Math.cos(angle) * radius * 1.32 + jitter;
      const y = CORE[1] + Math.sin(angle) * radius * 0.72 + (rand() + rand() - 1) * (0.04 + t * 0.26);
      const z = CORE[2] - 0.35 + (rand() - 0.5) * 1.1 - t * 0.5;
      positions[i * 3] = x; positions[i * 3 + 1] = y; positions[i * 3 + 2] = z;
      const c = t < 0.38
        ? gold.clone().lerp(ember, t / 0.38)
        : ember.clone().lerp(stream % 2 ? violet : blue, (t - 0.38) / 0.62);
      const dim = (0.16 + rand() * 0.5) * (1 - t * 0.45);
      colors[i * 3] = c.r * dim; colors[i * 3 + 1] = c.g * dim; colors[i * 3 + 2] = c.b * dim;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geo;
  }, [count]);
  useFrame((state, delta) => {
    if (!ref.current || reducedMotion) return;
    ref.current.rotation.z += delta * 0.004;
    ref.current.position.x = THREE.MathUtils.lerp(ref.current.position.x, state.pointer.x * -0.18, 0.03);
    ref.current.position.y = THREE.MathUtils.lerp(ref.current.position.y, state.pointer.y * -0.11, 0.03);
  });
  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial map={tex} size={0.09} sizeAttenuation vertexColors transparent
        opacity={theme === 'dark' ? 0.55 : 0.4} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

function Nebula({
  theme,
  reducedMotion,
  particleCount,
  lite = false,
}: {
  theme: Theme;
  reducedMotion: boolean;
  particleCount: number;
  lite?: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const coreGlow = useRef<THREE.SpriteMaterial>(null);
  const textures = useMemo(
    () => ({
      core: makeNebulaTexture(['#f59e0b', '#ea580c', '#fbbf24', '#7c3aed'], 7),
      violet: makeNebulaTexture(['#7c3aed', '#3b82f6', '#a855f7'], 19),
      blue: makeNebulaTexture(['#2563eb', '#0ea5e9', '#7c3aed'], 31),
    }),
    [],
  );
  const coreTex = useMemo(() => makeGlowTexture('#ffcf8a', 0.95), []);
  const dustTex = useMemo(() => makeNebulaTexture(['#05070f', '#0a0d1c'], 43), []);
  useFrame((state, delta) => {
    if (group.current && !reducedMotion) {
      group.current.rotation.z += delta * 0.0006;
      group.current.position.x = THREE.MathUtils.lerp(
        group.current.position.x,
        state.pointer.x * -0.2,
        0.03,
      );
      group.current.position.y = THREE.MathUtils.lerp(
        group.current.position.y,
        state.pointer.y * -0.12,
        0.03,
      );
    }
    if (coreGlow.current && !reducedMotion) {
      coreGlow.current.opacity =
        (theme === 'dark' ? 0.38 : 0.24) +
        Math.sin(state.clock.elapsedTime * 0.5) * 0.03;
    }
  });
  const dark = theme === 'dark';
  return (
    <group ref={group}>
      <sprite position={[CORE[0] + 0.5, CORE[1] + 0.45, CORE[2] - 1.3]} scale={[8.6, 5.5, 1]}>
        <spriteMaterial
          map={textures.core}
          transparent
          opacity={dark ? 0.3 : 0.18}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <sprite position={[0.4, 3.15, -7.6]} scale={[9.5, 5.6, 1]}>
        <spriteMaterial
          map={textures.violet}
          transparent
          opacity={dark ? 0.18 : 0.12}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <sprite position={[5.1, -0.5, -7.4]} scale={[7.5, 5.4, 1]}>
        <spriteMaterial
          map={textures.blue}
          transparent
          opacity={dark ? 0.12 : 0.08}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <NebulaCluster count={particleCount} theme={theme} reducedMotion={reducedMotion} />
      <NebulaFilaments count={Math.round(particleCount * (lite ? 0.35 : 0.85))} theme={theme} reducedMotion={reducedMotion} />
      {/* Dark dust lanes carving structure into the glow. */}
      <sprite position={[CORE[0] + 0.9, CORE[1] + 0.15, CORE[2] + 0.55]} scale={[4.6, 2.5, 1]}>
        <spriteMaterial map={dustTex} transparent opacity={dark ? 0.26 : 0.12} depthWrite={false} />
      </sprite>
      <sprite position={[CORE[0] - 1.15, CORE[1] - 0.55, CORE[2] + 0.55]} scale={[3.6, 2.0, 1]}>
        <spriteMaterial map={dustTex} transparent opacity={dark ? 0.2 : 0.09} depthWrite={false} />
      </sprite>
      {/* Bright stellar core — the reference's glowing heart. */}
      <sprite position={CORE} scale={[1.45, 1.45, 1]}>
        <spriteMaterial
          ref={coreGlow}
          map={coreTex}
          transparent
          opacity={dark ? 0.38 : 0.24}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <sprite position={CORE} scale={[0.42, 0.42, 1]}>
        <spriteMaterial
          map={coreTex}
          transparent
          opacity={dark ? 0.7 : 0.45}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}

/* ---------------- Energy trails with travelling pulses ---------------- */
const TRAILS: Record<string, Array<[number, number, number]>> = {
  'creator-planet': [CORE],
  'design-galaxy': [[-0.7, 0.95, -2.2]],
  'photography-world': [
    [-1.5, 0.32, -2.2],
    [-0.7, -0.55, -2.2],
  ],
  'motion-moon': [
    [-0.9, -0.35, -2.2],
    [AMBER[0] + 0.55, AMBER[1] + 0.62, -1.4],
  ],
  'future-lab': [[AMBER[0] + 0.72, AMBER[1] + 0.18, -1.3]],
  'connection-portal': [],
};

function EnergyTrails({ theme, reducedMotion }: { theme: Theme; reducedMotion: boolean }) {
  const pulses = useRef<Array<THREE.Sprite | null>>([]);
  const pulseTex = useMemo(() => makeGlowTexture('#ffd9a0', 0.95), []);
  const segments = useMemo(() => {
    const segs: Array<{
      from: THREE.Vector3;
      to: THREE.Vector3;
      color: string;
      speed: number;
      offset: number;
    }> = [];
    for (const d of destinations) {
      const targets = TRAILS[d.id] ?? [];
      targets.forEach((t, i) => {
        segs.push({
          from: new THREE.Vector3(t[0], t[1], t[2]),
          to: new THREE.Vector3(
            d.position[0] - d.radius - 0.04,
            d.position[1],
            d.position[2] - 0.25,
          ),
          color: d.glow,
          speed: 0.055 + i * 0.02,
          offset: (d.seed % 10) / 10 + i * 0.37,
        });
      });
    }
    return segs;
  }, []);

  useFrame((state) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    segments.forEach((seg, i) => {
      for (let k = 0; k < 2; k++) {
        const sprite = pulses.current[i * 2 + k];
        if (!sprite) continue;
        const p = (t * seg.speed + seg.offset + k * 0.5) % 1;
        sprite.position.lerpVectors(seg.from, seg.to, p);
        const fade = Math.sin(p * Math.PI);
        const s = 0.1 + fade * 0.16;
        sprite.scale.set(s, s, 1);
        (sprite.material as THREE.SpriteMaterial).opacity =
          fade * (theme === 'dark' ? 0.95 : 0.5);
      }
    });
  });

  const lineColor = theme === 'dark' ? '#e8d9b8' : '#8a6a35';
  return (
    <group>
      {segments.map((seg, i) => (
        <group key={i}>
          <Line
            points={[seg.from, seg.to]}
            color={lineColor}
            transparent
            opacity={theme === 'dark' ? 0.34 : 0.3}
            lineWidth={1}
            dashed
            dashSize={0.055}
            gapSize={0.075}
          />
          {/* Bright node where the trail meets the planet, as on the board. */}
          <sprite position={seg.to} scale={[0.3, 0.3, 1]}>
            <spriteMaterial
              map={pulseTex}
              transparent
              opacity={theme === 'dark' ? 0.9 : 0.45}
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
          {[0, 1].map((k) => (
            <sprite
              key={k}
              ref={(el) => {
                pulses.current[i * 2 + k] = el;
              }}
              scale={[0.16, 0.16, 1]}
            >
              <spriteMaterial
                map={pulseTex}
                color={seg.color}
                transparent
                opacity={0}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          ))}
        </group>
      ))}
    </group>
  );
}

/* ---------------- Planets ---------------- */
function Planet({
  destination,
  theme,
  selected,
  hovered,
  labelsVisible,
  labelDelay,
  reducedMotion,
  seg = 1,
  onSelect,
  onHover,
}: {
  destination: Destination;
  theme: Theme;
  selected: boolean;
  hovered: boolean;
  labelsVisible: boolean;
  paused?: boolean;
  labelDelay: number;
  reducedMotion: boolean;
  seg?: number;
  onSelect: (d: Destination) => void;
  onHover: (id: string | null) => void;
}) {
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.Mesh>(null);
  const portal = useRef<THREE.Group>(null);
  const glowMat = useRef<THREE.SpriteMaterial>(null);
  const isPortal = destination.id === 'connection-portal';
  const surface = useMemo(
    () => loadPlanetTexture(PLANET_TEXTURES[destination.id] ?? creatorTex),
    [destination.id],
  );
  const clouds = useMemo(() => makeCloudTexture(destination.seed * 7 + 3), [destination.seed]);
  const cityLights = useMemo(
    () =>
      destination.id === 'creator-planet' || destination.id === 'photography-world'
        ? makeCityLightsTexture(destination.seed * 13 + 5)
        : null,
    [destination.id, destination.seed],
  );
  const cloudMesh = useRef<THREE.Mesh>(null);
  const glowTexture = useMemo(() => makeGlowTexture(destination.glow, 0.55), [destination.glow]);
  const [x, y, z] = destination.position;
  const r = destination.radius;

  useFrame((state, delta) => {
    if (!group.current) return;
    const t = state.clock.elapsedTime;
    if (!reducedMotion) {
      if (mesh.current) mesh.current.rotation.y += delta * (0.045 + destination.seed * 0.0006);
      if (cloudMesh.current) cloudMesh.current.rotation.y += delta * (0.062 + destination.seed * 0.0006);
      if (portal.current) {
        portal.current.rotation.z += delta * 0.35;
        portal.current.rotation.x = Math.sin(t * 0.7) * 0.35;
      }
      group.current.position.y = y + Math.sin(t * 0.45 + destination.seed) * 0.035;
    }
    const targetScale = selected ? 1.3 : hovered ? 1.14 : 1;
    const s = THREE.MathUtils.lerp(group.current.scale.x, targetScale, 0.07);
    group.current.scale.setScalar(s);
    if (glowMat.current) {
      const target = selected ? 0.55 : hovered ? 0.4 : 0.13;
      glowMat.current.opacity = THREE.MathUtils.lerp(glowMat.current.opacity, target, 0.08);
    }
  });

  return (
    <>
      <group ref={group} position={[x, y, z]}>
        <sprite scale={[r * 4.2, r * 4.2, 1]}>
          <spriteMaterial
            ref={glowMat}
            map={glowTexture}
            transparent
            opacity={0.13}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
        {isPortal ? (
          /* The board marks 06 with a glowing portal/mouse icon, not a planet. */
          <group
            ref={portal}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(destination);
            }}
            onPointerOver={(e) => {
              e.stopPropagation();
              onHover(destination.id);
            }}
            onPointerOut={() => onHover(null)}
          >
            <mesh>
              <torusGeometry args={[0.13, 0.014, 16, 64]} />
              <meshStandardMaterial
                color="#e8c87a"
                emissive="#b8860b"
                emissiveIntensity={1.4}
                roughness={0.3}
                metalness={0.6}
              />
            </mesh>
            <mesh position={[0, 0.045, 0]}>
              <sphereGeometry args={[0.026, 16, 16]} />
              <meshBasicMaterial color="#ffe9b8" />
            </mesh>
            <sprite scale={[0.62, 0.62, 1]}>
              <spriteMaterial
                map={glowTexture}
                transparent
                opacity={0.5}
                depthWrite={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </group>
        ) : (
          <>
            <mesh
              ref={mesh}
              rotation={[0.08, destination.seed, -0.06]}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(destination);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                onHover(destination.id);
              }}
              onPointerOut={() => onHover(null)}
            >
              <sphereGeometry args={[r, Math.max(20, Math.round(64 * seg)), Math.max(20, Math.round(64 * seg))]} />
              <meshStandardMaterial
                map={surface}
                bumpMap={surface}
                bumpScale={0.9}
                roughnessMap={surface}
                roughness={0.86}
                metalness={0.0}
                emissive={cityLights ? '#ffb46a' : destination.palette[1]}
                emissiveMap={cityLights ?? surface}
                emissiveIntensity={cityLights ? (theme === 'dark' ? 0.85 : 0.3) : theme === 'dark' ? 0.1 : 0.05}
              />
            </mesh>
            {/* Independent cloud shell drifting over the surface. */}
            <mesh ref={cloudMesh} rotation={[0.08, destination.seed + 0.6, -0.06]}>
              <sphereGeometry args={[r * 1.02, Math.max(16, Math.round(48 * seg)), Math.max(16, Math.round(48 * seg))]} />
              <meshStandardMaterial
                map={clouds}
                transparent
                opacity={theme === 'dark' ? 0.55 : 0.4}
                depthWrite={false}
                roughness={1}
              />
            </mesh>
            <Atmosphere
              radius={r}
              color={destination.glow}
              intensity={theme === 'dark' ? 0.58 : 0.3}
            />
          </>
        )}
        {(selected || hovered) && !isPortal && (
          <mesh rotation={[Math.PI / 2.25, 0, -0.35]}>
            <ringGeometry args={[r * 1.42, r * 1.47, Math.max(40, Math.round(96 * seg))]} />
            <meshBasicMaterial
              color={destination.glow}
              transparent
              opacity={selected ? 0.7 : 0.4}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
      <group position={[x, y, z]}>
        <Html
          key={destination.id}
          position={[r + 0.16, 0, 0]}
          zIndexRange={[30, 0]}
          style={{ pointerEvents: 'auto' }}
        >
          <button
            type="button"
            className="planet-label"
            data-selected={selected}
            data-cursor="planet"
            aria-label={`${destination.index} ${destination.name} — ${destination.descriptor}`}
            aria-pressed={selected}
            style={
              {
                '--pl-glow': destination.glow,
                opacity: labelsVisible ? 1 : 0,
                transitionDelay: labelsVisible ? `${labelDelay}s` : '0s',
                position: 'relative',
              } as React.CSSProperties
            }
            onClick={() => onSelect(destination)}
            onMouseEnter={() => onHover(destination.id)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => onHover(destination.id)}
            onBlur={() => onHover(null)}
          >
            <span className="pl-index">{destination.index}</span>
            <span className="pl-name">{destination.name}</span>
            <span className="pl-desc">{destination.descriptor}</span>
          </button>
        </Html>
      </group>
    </>
  );
}

function GiantPlanet({
  theme,
  reducedMotion,
  isMobile,
  seg = 1,
}: {
  theme: Theme;
  reducedMotion: boolean;
  isMobile: boolean;
  seg?: number;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const surface = useMemo(() => loadPlanetTexture(giantTex), []);
  const clouds = useMemo(() => makeCloudTexture(97 * 7), []);
  const cloudMesh = useRef<THREE.Mesh>(null);
  const glowTexture = useMemo(() => makeGlowTexture('#bcd9ff', 0.5), []);
  useFrame((_, delta) => {
    if (mesh.current && !reducedMotion) mesh.current.rotation.y += delta * 0.005;
    if (cloudMesh.current && !reducedMotion) cloudMesh.current.rotation.y += delta * 0.0075;
  });
  const R = 4.9;
  return (
    <group position={isMobile ? [6.5, -8.3, -2] : [7.95, -6.15, -1.2]}>
      <sprite position={[-R * 0.66, R * 0.66, -0.5]} scale={[R * 2.2, R * 2.2, 1]}>
        <spriteMaterial
          map={glowTexture}
          transparent
          opacity={theme === 'dark' ? 0.4 : 0.22}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <mesh ref={mesh} rotation={[0.12, 0, -0.14]}>
        <sphereGeometry args={[R, Math.max(28, Math.round(96 * seg)), Math.max(28, Math.round(96 * seg))]} />
        <meshStandardMaterial
          map={surface}
          bumpMap={surface}
          bumpScale={1.4}
          roughnessMap={surface}
          roughness={0.88}
          metalness={0.0}
          emissive="#3a2412"
          emissiveMap={surface}
          emissiveIntensity={theme === 'dark' ? 0.12 : 0.05}
        />
      </mesh>
      <mesh ref={cloudMesh} rotation={[0.12, 0.5, -0.14]}>
        <sphereGeometry args={[R * 1.008, Math.max(24, Math.round(72 * seg)), Math.max(24, Math.round(72 * seg))]} />
        <meshStandardMaterial
          map={clouds}
          transparent
          opacity={theme === 'dark' ? 0.34 : 0.24}
          depthWrite={false}
          roughness={1}
        />
      </mesh>
      {/* Bright thin atmospheric rim along the limb, as on the board. */}
      <Atmosphere radius={R} color="#cfe6ff" intensity={theme === 'dark' ? 1.05 : 0.5} scale={1.012} />
      <group rotation={[Math.PI / 2.08, 0, -0.16]}>
        {[1.18, 1.3, 1.44, 1.6].map((k, i) => (
          <mesh key={k}>
            <ringGeometry args={[R * k, R * (k + 0.04), Math.max(56, Math.round(160 * seg))]} />
            <meshBasicMaterial
              color={i % 2 ? '#a8c4dc' : '#d9c9a8'}
              transparent
              opacity={(theme === 'dark' ? 0.15 : 0.2) - i * 0.025}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function MediumPlanet({
  theme,
  reducedMotion,
  isMobile,
  seg = 1,
}: {
  theme: Theme;
  reducedMotion: boolean;
  isMobile: boolean;
  seg?: number;
}) {
  const group = useRef<THREE.Group>(null);
  const mesh = useRef<THREE.Mesh>(null);
  const surface = useMemo(() => loadPlanetTexture(amberTex), []);
  const clouds = useMemo(() => makeCloudTexture(71 * 7), []);
  const cityLights = useMemo(() => makeCityLightsTexture(71 * 13), []);
  const cloudMesh = useRef<THREE.Mesh>(null);
  const glowTexture = useMemo(() => makeGlowTexture('#e8a34c', 0.5), []);
  const glintTex = useMemo(() => makeGlowTexture('#fff2d8', 0.95), []);
  const base = isMobile ? [-2.55, -6.0, -3.2] : AMBER;
  useFrame((state, delta) => {
    if (!group.current || !mesh.current) return;
    if (!reducedMotion) {
      mesh.current.rotation.y += delta * 0.016;
      if (cloudMesh.current) cloudMesh.current.rotation.y += delta * 0.021;
      group.current.position.y = base[1] + Math.sin(state.clock.elapsedTime * 0.32) * 0.04;
    }
  });
  return (
    <group ref={group} position={[base[0], base[1], base[2]]}>
      <sprite position={[0, 0, -0.4]} scale={[3.4, 3.4, 1]}>
        <spriteMaterial
          map={glowTexture}
          transparent
          opacity={theme === 'dark' ? 0.24 : 0.14}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <mesh ref={mesh} rotation={[0.06, 1.2, -0.05]}>
        <sphereGeometry args={[0.73, Math.max(24, Math.round(80 * seg)), Math.max(24, Math.round(80 * seg))]} />
        <meshStandardMaterial
          map={surface}
          bumpMap={surface}
          bumpScale={1.1}
          roughnessMap={surface}
          roughness={0.87}
          metalness={0.0}
          emissive="#ffb46a"
          emissiveMap={cityLights}
          emissiveIntensity={theme === 'dark' ? 0.7 : 0.25}
        />
      </mesh>
      <mesh ref={cloudMesh} rotation={[0.06, 1.8, -0.05]}>
        <sphereGeometry args={[0.73 * 1.02, Math.max(20, Math.round(56 * seg)), Math.max(20, Math.round(56 * seg))]} />
        <meshStandardMaterial
          map={clouds}
          transparent
          opacity={theme === 'dark' ? 0.42 : 0.3}
          depthWrite={false}
          roughness={1}
        />
      </mesh>
      <Atmosphere radius={0.73} color="#f0b46a" intensity={theme === 'dark' ? 0.66 : 0.32} scale={1.05} />
      {/* Sun glint on the upper-left limb, as on the board. */}
      <sprite position={[-0.52, 0.52, 0.35]} scale={[0.85, 0.85, 1]}>
        <spriteMaterial
          map={glintTex}
          transparent
          opacity={theme === 'dark' ? 0.9 : 0.5}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}

/** Small satellite orbiting the amber planet — blinking beacon, solar wings. */
function Satellite({ reducedMotion, isMobile }: { reducedMotion: boolean; isMobile: boolean }) {
  const orbit = useRef<THREE.Group>(null);
  const beacon = useRef<THREE.SpriteMaterial>(null);
  const beaconTex = useMemo(() => makeGlowTexture('#fb7185', 0.95), []);
  useFrame((state, delta) => {
    if (!orbit.current) return;
    if (!reducedMotion) orbit.current.rotation.y += delta * 0.24;
    if (beacon.current) {
      beacon.current.opacity =
        0.3 + 0.7 * Math.pow(Math.max(0, Math.sin(state.clock.elapsedTime * 2.6)), 6);
    }
  });
  const center = isMobile ? [-2.55, -6.0, -3.2] : AMBER;
  return (
    <group position={[center[0], center[1], center[2]]} rotation={[0.42, 0, -0.28]}>
      {/* Faint orbit ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.16, 1.175, 128]} />
        <meshBasicMaterial
          color="#c9d4ff"
          transparent
          opacity={0.06}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <group ref={orbit}>
        <group position={[1.17, 0, 0]} rotation={[0, 0.5, 0.2]}>
          <mesh>
            <boxGeometry args={[0.085, 0.085, 0.15]} />
            <meshStandardMaterial color="#d4d8e0" roughness={0.3} metalness={0.9} />
          </mesh>
          {[-1, 1].map((side) => (
            <mesh key={side} position={[side * 0.17, 0, 0]}>
              <boxGeometry args={[0.24, 0.012, 0.1]} />
              <meshStandardMaterial
                color="#2c4a8f"
                roughness={0.22}
                metalness={0.75}
                emissive="#1a3266"
                emissiveIntensity={0.8}
              />
            </mesh>
          ))}
          <sprite position={[0, 0.09, 0]} scale={[0.26, 0.26, 1]}>
            <spriteMaterial
              ref={beacon}
              map={beaconTex}
              transparent
              depthWrite={false}
              blending={THREE.AdditiveBlending}
            />
          </sprite>
        </group>
      </group>
    </group>
  );
}

/** Occasional shooting star streaking through the upper universe. */
function ShootingStar({ theme, reducedMotion }: { theme: Theme; reducedMotion: boolean }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const head = useRef<THREE.SpriteMaterial>(null);
  const headTex = useMemo(() => makeGlowTexture('#eaf2ff', 0.95), []);
  useFrame((state) => {
    if (!ref.current || !mat.current || reducedMotion || theme === 'light') {
      if (mat.current) mat.current.opacity = 0;
      if (head.current) head.current.opacity = 0;
      return;
    }
    const cycle = (state.clock.elapsedTime % 8) / 8;
    const active = cycle > 0.55 && cycle < 0.72;
    const t = active ? (cycle - 0.55) / 0.17 : 0;
    ref.current.position.set(-5.8 + t * 10, 3.9 - t * 2.9, -4.5);
    const fade = active ? Math.sin(t * Math.PI) : 0;
    mat.current.opacity = fade * 0.9;
    if (head.current) head.current.opacity = fade;
  });
  return (
    <group>
      <mesh ref={ref} rotation={[0, 0, -0.28]}>
        <planeGeometry args={[1.7, 0.018]} />
        <meshBasicMaterial
          ref={mat}
          color="#eaf2ff"
          transparent
          opacity={0}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
        <sprite position={[0.85, 0, 0]} scale={[0.34, 0.34, 1]}>
          <spriteMaterial
            ref={head}
            map={headTex}
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      </mesh>
    </group>
  );
}

/** Cosmic dust drifting slowly through the foreground. */
function CosmicDust({
  count,
  theme,
  reducedMotion,
}: {
  count: number;
  theme: Theme;
  reducedMotion: boolean;
}) {
  const ref = useRef<THREE.Points>(null);
  const tex = useMemo(() => makeGlowTexture('#ffe3c2', 0.7), []);
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3);
    let s = 987654;
    const rand = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (rand() - 0.5) * 15;
      positions[i * 3 + 1] = (rand() - 0.5) * 9;
      positions[i * 3 + 2] = -1 - rand() * 4;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [count]);
  useFrame((state, delta) => {
    if (!ref.current || reducedMotion) return;
    ref.current.rotation.z += delta * 0.006;
    ref.current.position.x = Math.sin(state.clock.elapsedTime * 0.07) * 0.35;
    ref.current.position.y = Math.cos(state.clock.elapsedTime * 0.055) * 0.22;
  });
  return (
    <points ref={ref} geometry={geometry}>
      <pointsMaterial
        map={tex}
        size={0.055}
        sizeAttenuation
        transparent
        opacity={theme === 'dark' ? 0.5 : 0.22}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

function CameraRig({
  selected,
  reducedMotion,
}: {
  selected: Destination | null;
  reducedMotion: boolean;
}) {
  const { size } = useThree();
  const lookTarget = useRef(new THREE.Vector3(0, 0, 0));
  useFrame((state) => {
    const aspect = size.width / size.height;
    const baseZ = aspect < 0.8 ? 14.6 : aspect < 1.15 ? 11.4 : 10;
    const focusX = selected ? selected.position[0] * 0.14 : 0;
    const focusY = selected ? selected.position[1] * 0.12 : 0;
    const mouseX = reducedMotion ? 0 : state.pointer.x * 0.3;
    const mouseY = reducedMotion ? 0 : state.pointer.y * 0.18;
    const cam = state.camera;
    cam.position.x = THREE.MathUtils.lerp(cam.position.x, focusX + mouseX, 0.045);
    cam.position.y = THREE.MathUtils.lerp(cam.position.y, focusY + mouseY, 0.045);
    cam.position.z = THREE.MathUtils.lerp(cam.position.z, selected ? baseZ - 0.85 : baseZ, 0.045);
    lookTarget.current.lerp(new THREE.Vector3(focusX * 1.5, focusY * 1.5, 0), 0.045);
    cam.lookAt(lookTarget.current);
  });
  return null;
}

function Scene(props: SceneProps) {
  const { size } = useThree();
  const aspect = size.width / size.height;
  const isMobile = aspect < 0.8;
  const isTablet = aspect >= 0.8 && aspect < 1.15;
  const selected = destinations.find((d) => d.id === props.selectedId) ?? null;
  const starScale = props.quality.heroStars / 2600;
  const seg = props.quality.segmentScale;

  return (
    <>
      <ambientLight intensity={props.theme === 'dark' ? 0.3 : 0.42} />
      <hemisphereLight args={props.theme === 'dark' ? ['#8fb4e8', '#2a1608', 0.22] : ['#bcd2f2', '#8a5a28', 0.5]} />
      {/* Key light from the nebula core direction: realistic terminators. */}
      <directionalLight
        position={[-7, 5, 7]}
        intensity={props.theme === 'dark' ? 4.4 : 4.9}
        color="#ffe0b8"
      />
      <pointLight position={[-2.65, 1.57, 2.5]} intensity={22} color="#f59e0b" distance={24} />
      <pointLight position={[4.5, 3.2, 4]} intensity={10} color="#8b5cf6" distance={22} />
      {/* Cool rim light from behind-right: separates limbs from the void. */}
      <directionalLight position={[8, 2.5, -6]} intensity={props.theme === 'dark' ? 1.1 : 0.5} color="#7fb2ff" />

      <Nebula
        theme={props.theme}
        reducedMotion={props.reducedMotion}
        particleCount={props.quality.nebulaParticles}
        lite={props.quality.tier !== 'high'}
      />
      <StarLayer count={Math.round(1500 * starScale)} radiusMin={13} radiusMax={27} size={0.34} opacity={0.7} speed={0.0022} parallax={-0.1} theme={props.theme} reducedMotion={props.reducedMotion} seedBase={3} />
      <StarLayer count={Math.round(800 * starScale)} radiusMin={9} radiusMax={16} size={0.52} opacity={0.85} speed={0.0038} parallax={-0.2} theme={props.theme} reducedMotion={props.reducedMotion} seedBase={7} />
      <StarLayer count={Math.round(300 * starScale)} radiusMin={6.5} radiusMax={11} size={0.78} opacity={0.95} speed={0.0055} parallax={-0.34} theme={props.theme} reducedMotion={props.reducedMotion} seedBase={11} />
      <CosmicDust count={props.quality.tier === 'high' ? 280 : 70} theme={props.theme} reducedMotion={props.reducedMotion} />

      <MediumPlanet theme={props.theme} reducedMotion={props.reducedMotion} isMobile={isMobile} seg={seg} />
      <Satellite reducedMotion={props.reducedMotion} isMobile={isMobile} />
      <GiantPlanet theme={props.theme} reducedMotion={props.reducedMotion} isMobile={isMobile} seg={seg} />

      {/* Nav planets + trails: exact board diagonal on desktop,
          reframed column on mobile so labels never clip or overlap. */}
      <group
        position={isMobile ? [-1.58, -2.3, 0] : isTablet ? [-0.25, -0.05, 0] : [0, 0, 0]}
        scale={isMobile ? 0.68 : isTablet ? 0.92 : 1}
      >
        <EnergyTrails theme={props.theme} reducedMotion={props.reducedMotion} />
        {/* drei Html drops the first mounted label in this scene; this
            invisible anchor absorbs that so all six real labels render. */}
        <Html position={[0, 6, -4]} zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
          <span aria-hidden="true" style={{ display: 'none' }} />
        </Html>
        {destinations.map((d, i) => (
          <Planet
            key={d.id}
            destination={d}
            theme={props.theme}
            selected={props.selectedId === d.id}
            hovered={props.hoveredId === d.id}
            labelsVisible={props.labelsVisible}
            labelDelay={0.15 + i * 0.12}
            reducedMotion={props.reducedMotion}
            seg={seg}
            onSelect={props.onSelect}
            onHover={props.onHover}
          />
        ))}
      </group>

      <CameraRig selected={selected} reducedMotion={props.reducedMotion} />
    </>
  );
}

export default function UniverseCanvas(props: SceneProps) {
  return (
    <Canvas
      frameloop={props.paused ? 'never' : 'always'}
      dpr={[1, props.quality.dpr]}
      camera={{ position: [0, 0, 10], fov: 45, near: 0.1, far: 80 }}
      gl={{ antialias: props.quality.tier === 'high', alpha: true, powerPreference: props.quality.tier === 'high' ? 'high-performance' : 'default', stencil: false, depth: true }}
      aria-label="Interactive 3D universe with six planetary destinations"
      role="img"
    >
      <Scene {...props} />
    </Canvas>
  );
}
