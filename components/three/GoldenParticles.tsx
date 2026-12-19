"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector4,
} from "three";

const PARTICLE_COUNT = 190;

const vertexShader = /* glsl */ `
  uniform float uTime;
  attribute float aSize;
  attribute float aPhase;
  attribute float aAlpha;
  attribute float aFallSpeed;
  uniform float uHeight;
  uniform vec4 uBeam;
  varying float vAlpha;

  void main() {
    vec3 particle = position;
    particle.y = mod(particle.y - uTime * aFallSpeed + uHeight, uHeight * 2.0) - uHeight;
    particle.x += sin(uTime * 0.22 + aPhase) * 0.34;
    particle.x += cos(uTime * 0.11 + aPhase * 1.7) * 0.18;
    particle.z += cos(uTime * 0.12 + aPhase) * 0.3;

    vec4 viewPosition = modelViewMatrix * vec4(particle, 1.0);
    gl_Position = projectionMatrix * viewPosition;
    gl_PointSize = clamp(aSize * (90.0 / -viewPosition.z), 1.8, 9.0);
    float acrossBeam = abs(-sin(uBeam.z) * (particle.x - uBeam.x) + cos(uBeam.z) * (particle.y - uBeam.y));
    float beamLight = exp(-acrossBeam * 2.4) * uBeam.w;
    float twinkle = 0.82 + 0.18 * sin(uTime * 0.55 + aPhase);
    float beamSparkle = beamLight * (0.18 + 0.22 * (0.5 + 0.5 * sin(uTime * 8.0 + aPhase)));
    vAlpha = aAlpha * (twinkle + beamSparkle);
  }
`;

const fragmentShader = /* glsl */ `
  varying float vAlpha;

  void main() {
    float distanceFromCenter = length(gl_PointCoord - vec2(0.5));
    float core = 1.0 - smoothstep(0.0, 0.22, distanceFromCenter);
    float halo = 1.0 - smoothstep(0.08, 0.5, distanceFromCenter);
    float alpha = vAlpha * (core * 0.78 + halo * 0.22);
    if (alpha < 0.015) discard;
    gl_FragColor = vec4(vec3(0.839, 0.686, 0.243), alpha);
  }
`;

function seeded(seed: number) {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const beamVertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const beamFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uSpread;
  varying vec2 vUv;
  void main() {
    vec2 centered = vUv - 0.5;
    float core = exp(-abs(centered.y) * uSpread);
    float halo = exp(-abs(centered.y) * uSpread * 0.22);
    float ends = smoothstep(0.0, 0.13, vUv.x) * (1.0 - smoothstep(0.82, 1.0, vUv.x));
    float alpha = (core * 0.62 + halo * 0.38) * ends * uOpacity;
    if (alpha < 0.002) discard;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

type SweepEffect = {
  material: ShaderMaterial;
  nextAt: number;
  startAt: number;
  duration: number;
  x: number;
  y: number;
  angle: number;
  travel: number;
  breadth: number;
  intensity: number;
};

function randomBetween(seed: number, min: number, max: number) {
  return min + seeded(seed) * (max - min);
}

function CinematicSweeps({
  beamSignal,
  enabled,
}: {
  beamSignal: Vector4;
  enabled: boolean;
}) {
  const viewport = useThree((state) => state.viewport);
  const geometry = useMemo(() => new PlaneGeometry(1, 1), []);
  const meshRefs = useRef<Array<Mesh | null>>([]);
  const serial = useRef(0);
  const effects = useMemo<SweepEffect[]>(() => {
    const now = 0;
    return Array.from({ length: 2 }, (_, index) => {
      const material = new ShaderMaterial({
        uniforms: {
          uColor: { value: new Color() },
          uOpacity: { value: 0 },
          uSpread: { value: 7 },
        },
        vertexShader: beamVertexShader,
        fragmentShader: beamFragmentShader,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      });
      material.uniforms.uColor.value.setRGB(
        0.84,
        0.67,
        0.28,
      );
      return {
        material,
        nextAt: now + randomBetween(index + 12, 12, 22),
        startAt: 0,
        duration: 1,
        x: 0,
        y: 0,
        angle: 0,
        travel: 0,
        breadth: 0,
        intensity: 0,
      };
    });
  }, []);

  useEffect(() => () => {
    geometry.dispose();
    effects.forEach((effect) => effect.material.dispose());
  }, [effects, geometry]);

  useFrame(({ clock }) => {
    const now = clock.elapsedTime;
    let signalStrength = 0;
    beamSignal.set(0, 0, 0, 0);

    effects.forEach((effect, index) => {
      const mesh = meshRefs.current[index];
      if (!mesh) return;

      if (now >= effect.nextAt) {
        effect.startAt = now;
        effect.duration = randomBetween(++serial.current + index * 3, 3.8, 6.8);
        effect.x = randomBetween(++serial.current + index * 7, -viewport.width * 0.38, viewport.width * 0.38);
        effect.y = randomBetween(++serial.current + index * 11, -viewport.height * 0.32, viewport.height * 0.32);
        if (index === 0) {
          effect.angle = randomBetween(++serial.current + index * 13, -0.14, 0.14);
        } else {
          const diagonal = randomBetween(++serial.current + index * 13, 0.34, 0.66);
          effect.angle = seeded(serial.current + index * 15) > 0.5 ? diagonal : -diagonal;
        }
        effect.travel = randomBetween(++serial.current + index * 19, 0.24, 0.58);
        effect.breadth = randomBetween(++serial.current + index * 25, 0.13, 0.23);
        effect.intensity = randomBetween(++serial.current + index * 29, 0.045, 0.09);
        const white = seeded(++serial.current + index * 37) > 0.55;
        effect.material.uniforms.uColor.value.setRGB(white ? 1 : 0.84, white ? 0.95 : 0.67, white ? 0.78 : 0.28);
        effect.nextAt = now + effect.duration + randomBetween(++serial.current + index * 47,
          15,
          30,
        );
      }

      const progress = (now - effect.startAt) / effect.duration;
      const active = progress >= 0 && progress <= 1;
      mesh.visible = enabled && active;
      if (!mesh.visible) return;

      const envelope = Math.sin(Math.PI * progress);
      const direction = index % 2 === 0 ? 1 : -1;
      mesh.position.set(
        effect.x + (progress - 0.5) * effect.travel * viewport.width * direction,
        effect.y + Math.sin(progress * Math.PI) * effect.travel * viewport.height * 0.18,
        -3.2,
      );
      mesh.rotation.z = effect.angle;
      mesh.scale.set(
        viewport.width * 1.65,
        viewport.width * effect.breadth,
        1,
      );
      effect.material.uniforms.uOpacity.value = envelope * effect.intensity;

      if (envelope * effect.intensity > signalStrength) {
        signalStrength = envelope * effect.intensity;
        beamSignal.set(mesh.position.x, mesh.position.y, effect.angle, envelope);
      }
    });
  });

  return (
    <>
      {effects.map((effect, index) => (
        <mesh
          key={index}
          ref={(mesh) => { meshRefs.current[index] = mesh; }}
          geometry={geometry}
          material={effect.material}
          visible={false}
        />
      ))}
    </>
  );
}

function Dust({ beamSignal }: { beamSignal: Vector4 }) {
  const viewport = useThree((state) => state.viewport);
  const materialRef = useRef<ShaderMaterial>(null);

  const geometry = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const sizes = new Float32Array(PARTICLE_COUNT);
    const phases = new Float32Array(PARTICLE_COUNT);
    const alphas = new Float32Array(PARTICLE_COUNT);
    const fallSpeeds = new Float32Array(PARTICLE_COUNT);
    const emblemRadius = Math.min(viewport.height * 0.28, viewport.width * 0.18);

    for (let index = 0; index < PARTICLE_COUNT; index += 1) {
      const seed = index + 1;
      const angle = seeded(seed * 5.3) * Math.PI * 2;
      const isOrbit = index < 78;
      const radius = emblemRadius * (0.92 + seeded(seed * 9.1) * 0.66);
      const x = isOrbit
        ? Math.cos(angle) * radius
        : (seeded(seed * 2.7) - 0.5) * viewport.width * 1.18;
      const y = isOrbit
        ? Math.sin(angle) * radius * 0.76
        : (seeded(seed * 3.9) - 0.5) * viewport.height * 1.9;

      positions[index * 3] = Math.max(-viewport.width * 0.48, Math.min(viewport.width * 0.48, x));
      positions[index * 3 + 1] = Math.max(-viewport.height * 0.92, Math.min(viewport.height * 0.92, y));
      positions[index * 3 + 2] = (seeded(seed * 7.7) - 0.5) * 7;
      sizes[index] = 0.48 + seeded(seed * 11.3) * 0.72;
      phases[index] = seeded(seed * 13.9) * Math.PI * 2;
      alphas[index] = 0.32 + seeded(seed * 17.1) * 0.48;
      fallSpeeds[index] = 0.16 + seeded(seed * 19.3) * 0.34;
    }

    const nextGeometry = new BufferGeometry();
    nextGeometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    nextGeometry.setAttribute("aSize", new Float32BufferAttribute(sizes, 1));
    nextGeometry.setAttribute("aPhase", new Float32BufferAttribute(phases, 1));
    nextGeometry.setAttribute("aAlpha", new Float32BufferAttribute(alphas, 1));
    nextGeometry.setAttribute("aFallSpeed", new Float32BufferAttribute(fallSpeeds, 1));
    return nextGeometry;
  }, [viewport.height, viewport.width]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uHeight: { value: Math.max(viewport.height, 1) },
          uBeam: { value: beamSignal },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    [beamSignal, viewport.height],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame(({ clock }) => {
    if (materialRef.current) materialRef.current.uniforms.uTime.value = clock.elapsedTime;
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <primitive ref={materialRef} object={material} attach="material" />
    </points>
  );
}

export default function GoldenParticles() {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [lowPower, setLowPower] = useState(false);
  const beamSignal = useMemo(() => new Vector4(), []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    const cores = navigator.hardwareConcurrency || 8;
    const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;
    setLowPower(cores <= 4 || memory <= 4 || window.matchMedia("(max-width: 640px)").matches);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  return (
    <div className="waiting-particles" aria-hidden="true">
      <Canvas
        orthographic
        frameloop={reduceMotion ? "demand" : "always"}
        dpr={[1, 1.35]}
        camera={{ position: [0, 0, 10], zoom: 80, near: 0.1, far: 30 }}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        fallback={null}
      >
        <Dust beamSignal={beamSignal} />
        <CinematicSweeps
          beamSignal={beamSignal}
          enabled={!reduceMotion && !lowPower}
        />
      </Canvas>
    </div>
  );
}
