import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import * as T from 'three';
import { destinations } from '../data/destinations';
import type { QualitySettings } from '../lib/quality';
export type Theme = 'dark' | 'light';
type Props = {
  host: RefObject<HTMLElement | null>;
  flight: RefObject<{ progress: number; x: number; y: number; entry: number }>;
  visible: boolean;
  active: number;
  quality: QualitySettings;
  theme: Theme;
};
const maps = destinations.map((_, i) => '/flight/p' + i + '.webp');
const depth = [-0.5, -2, 0.4, -1, -0.1, -1.8];

// Project the front hemisphere of each supplied planetary study onto its mesh.
// Local normals keep surface detail attached during small axial movements.
const vertexShader = `
 varying vec3 n;
 void main(){n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const fragmentShader = `
 varying vec3 n;
 uniform sampler2D surface;
 void main(){
   vec3 p=normalize(n);
   vec3 col=texture2D(surface,.5+.494*p.xy).rgb;
   float light=smoothstep(-.23,.65,dot(p,normalize(vec3(-.85,.62,.18))));
   float edge=pow(1.-abs(p.z),3.);
   gl_FragColor=vec4(col*(.19+light*1.02)+vec3(.38,.54,.77)*edge*(.1+light),1.);
   #include <colorspace_fragment>
 }
`;
function System({ host, flight, active, quality, theme }: Props) {
  const maps3d = useLoader(T.TextureLoader, maps);
  const { camera, size, gl } = useThree();
  const system = useRef<T.Group>(null!);
  const points = useRef<T.Points>(null!);
  const stars = useMemo(() => {
    let seed = 139;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    return Float32Array.from({ length: quality.heroStars * 3 }, (_, i) =>
      i % 3 === 2 ? rand() * 26 - 19 : (rand() - 0.5) * 36,
    );
  }, [quality.heroStars]);
  useLayoutEffect(() => {
    const root = host.current!;
    const anchors = root.querySelectorAll<HTMLElement>('.anchor');
    const align = () => {
      const chart = root.querySelector<HTMLElement>('.chart')!;
      anchors.forEach((el, i) => {
        const btn = el.parentElement!;
        const unit = (2 * (10 - depth[i]) * Math.tan(Math.PI / 8)) / size.height;
        const group = system.current.children[i];
        const radius = el.offsetWidth * 0.5;
        const x = chart.offsetLeft + btn.offsetLeft + el.offsetLeft + radius;
        const y = chart.offsetTop + btn.offsetTop + el.offsetTop + radius;
        group.position.set((x - size.width / 2) * unit, (size.height / 2 - y) * unit, depth[i]);
        group.scale.setScalar(radius * unit);
        group.lookAt(0, 0, 10);
      });
    };
    align();
    const ro = new ResizeObserver(align);
    anchors.forEach((a) => ro.observe(a));
    const lost = () => root.classList.remove('rendered');
    gl.domElement.addEventListener('webglcontextlost', lost);
    return () => {
      ro.disconnect();
      lost();
      gl.domElement.removeEventListener('webglcontextlost', lost);
    };
  }, [size, host, gl]);
  useFrame(({ clock }, dt) => {
    const { x, y, progress: p, entry } = flight.current;
    const t = clock.elapsedTime;
    camera.position.set(
      T.MathUtils.damp(camera.position.x, x * 0.085 + p * p * 1.9 + entry * 2.45, 6, dt),
      T.MathUtils.damp(camera.position.y, -y * 0.08, 6, dt),
      10 - 5.6 * p * p - 7.9 * entry,
    );
    points.current.rotation.y = Math.sin(t * 0.035) * 0.012;
    system.current.children.forEach((g, i) => {
      const body = g.children[0];
      body.rotation.y = Math.sin(t * 0.105 + i) * 0.077;
      body.scale.setScalar(T.MathUtils.damp(body.scale.x, active === i ? 1.16 : 1, 7, dt));
      g.children[1].rotation.z = Math.sin(t * 0.16 + i) * 0.055;
    });
    if (!host.current?.classList.contains('rendered')) host.current?.classList.add('rendered');
  });
  return (
    <>
      <points ref={points}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[stars, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color={theme === 'dark' ? '#e0edff' : '#85674a'}
          size={0.019}
          transparent
          opacity={0.65}
        />
      </points>
      <group ref={system}>
        {maps3d.map((map, i) => {
          map.colorSpace = T.SRGBColorSpace;
          const segments = quality.tier === 'high' ? 64 : 36;
          return (
            <group key={i}>
              <mesh>
                <sphereGeometry args={[1, segments, segments / 2]} />
                <shaderMaterial
                  uniforms={{ surface: { value: map } }}
                  vertexShader={vertexShader}
                  fragmentShader={fragmentShader}
                />
              </mesh>
              <group>
                <group rotation={[0, 0, [0.26, -0.31, 0.28, -0.14, 0.4, 0.5][i]]}>
                  {[1.27, 1.37, 1.49, 1.68].map((r, j) => (
                    <mesh key={r} rotation={[1.33, 0, 0]}>
                      <ringGeometry args={[r, r + (j === 1 ? 0.075 : 0.018), 96]} />
                      <meshBasicMaterial
                        side={T.DoubleSide}
                        transparent
                        depthWrite={false}
                        opacity={i === 4 ? 0.15 : 0.42}
                        color={destinations[i].glow}
                      />
                    </mesh>
                  ))}
                </group>
              </group>
            </group>
          );
        })}
      </group>
    </>
  );
}
export default function UniverseCanvas(props: Props) {
  return (
    <div className="flight-canvas" aria-hidden="true">
      <Canvas
        camera={{ position: [0, 0, 10], fov: 45, near: 0.1, far: 45 }}
        dpr={[1, props.quality.dpr]}
        frameloop={props.visible ? 'always' : 'never'}
        gl={{ alpha: true, antialias: props.quality.tier === 'high' }}
      >
        <System {...props} />
      </Canvas>
    </div>
  );
}
