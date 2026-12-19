"use client";

import Image from "next/image";
import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, Color, Group, Mesh, Points, BufferGeometry, BufferAttribute, MathUtils } from "three";
import WaitingChronometer from "../../sequence/WaitingChronometer";
import type { WaitingScreenProps } from "../../sequence/types";
import { subscribeWaitingAudioSignal, type WaitingAudioSignal } from "../../sequence/audio-signal";

const VIOLET = "#9b4dff";
const BLUE = "#398cff";
const CYAN = "#54e6ff";

function Microphone() {
  const body = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!body.current) return;
    const time = clock.getElapsedTime();
    body.current.rotation.z = Math.sin(time * 0.26) * 0.035;
    body.current.position.y = 2.78 + Math.sin(time * 0.72) * 0.035;
  });

  const grilleLines = useMemo(() => Array.from({ length: 10 }, (_, index) => {
    const angle = (index / 10) * Math.PI * 2;
    return { key: index, x: Math.cos(angle) * 0.285, z: Math.sin(angle) * 0.285 };
  }), []);

  return (
    <group ref={body} position={[0, 2.78, -1.3]} scale={1.48}>
      <mesh position={[0, 0.62, 0]} castShadow>
        <cylinderGeometry args={[0.34, 0.38, 1.03, 32, 1, false]} />
        <meshPhysicalMaterial color="#151626" metalness={0.78} roughness={0.23} clearcoat={0.72} emissive="#321d64" emissiveIntensity={0.34} />
      </mesh>
      <mesh position={[0, 1.13, 0]}>
        <sphereGeometry args={[0.34, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshPhysicalMaterial color="#27223a" metalness={0.72} roughness={0.28} clearcoat={0.82} />
      </mesh>
      {[-0.06, 0.12, 0.3, 0.48, 0.66, 0.84, 1.02].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.347, 0.018, 6, 40]} />
          <meshStandardMaterial color="#a6a2ba" metalness={0.86} roughness={0.24} emissive={VIOLET} emissiveIntensity={0.28} />
        </mesh>
      ))}
      {grilleLines.map((line) => (
        <mesh key={line.key} position={[line.x, 0.57, line.z]}>
          <cylinderGeometry args={[0.012, 0.012, 0.91, 6]} />
          <meshStandardMaterial color="#d5d3e1" metalness={0.84} roughness={0.3} emissive={BLUE} emissiveIntensity={0.18} />
        </mesh>
      ))}
      <mesh position={[0, -0.12, 0]}>
        <cylinderGeometry args={[0.39, 0.31, 0.12, 32]} />
        <meshStandardMaterial color="#4b3974" metalness={0.84} roughness={0.22} emissive={VIOLET} emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[0, -0.75, 0]}>
        <cylinderGeometry args={[0.08, 0.08, 1.15, 16]} />
        <meshStandardMaterial color="#26283b" metalness={0.78} roughness={0.27} />
      </mesh>
      <mesh position={[0, -1.35, 0]}>
        <cylinderGeometry args={[0.52, 0.68, 0.16, 32]} />
        <meshStandardMaterial color="#171827" metalness={0.72} roughness={0.32} emissive="#281653" emissiveIntensity={0.24} />
      </mesh>
      <mesh position={[0, -1.25, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.43, 0.023, 6, 48]} />
        <meshBasicMaterial color={CYAN} />
      </mesh>
      <pointLight position={[-0.8, 0.8, 0.3]} color={VIOLET} intensity={4.5} distance={5} />
      <pointLight position={[0.8, 0.25, 0.2]} color={CYAN} intensity={3.5} distance={4.5} />
    </group>
  );
}

function MusicWaves({ signal }: { signal: React.MutableRefObject<WaitingAudioSignal> }) {
  const rings = useRef<(Mesh | null)[]>([]);
  const bars = useRef<(Mesh | null)[]>([]);
  const count = 42;
  const barPositions = useMemo(() => Array.from({ length: count }, (_, index) => {
    const x = (index / (count - 1) - 0.5) * 11.6;
    return { x, phase: index * 0.73, color: index < count / 2 ? VIOLET : BLUE };
  }), []);

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    const measured = signal.current;
    const demoLow = 0.18 + 0.18 * (0.5 + 0.5 * Math.sin(time * 2.15 + Math.sin(time * 0.19)));
    const demoMid = 0.15 + 0.16 * (0.5 + 0.5 * Math.sin(time * 1.52 + 1.1));
    const bass = measured.active ? measured.low : demoLow;
    const mid = measured.active ? measured.mid : demoMid;
    const energy = measured.active ? measured.energy : (demoLow + demoMid) * 0.5;

    rings.current.forEach((ring, index) => {
      if (!ring) return;
      const period = 5.6 + index * 1.35;
      const progress = ((time + index * 1.9) % period) / period;
      const scale = 0.55 + progress * 0.95 + bass * 0.15;
      ring.scale.setScalar(scale);
      const material = ring.material as import("three").MeshBasicMaterial;
      material.opacity = (1 - progress) * (0.32 + energy * 0.42);
    });

    bars.current.forEach((bar, index) => {
      if (!bar) return;
      const shape = Math.sin(time * (1.2 + (index % 5) * 0.11) + barPositions[index]!.phase) * 0.5 + 0.5;
      const centerBoost = 1 - Math.abs(index - (count - 1) / 2) / ((count - 1) / 2);
      const height = 0.16 + shape * (0.26 + mid * 0.42) + bass * 0.34 * centerBoost + (measured.active ? measured.beat * 0.18 : 0);
      bar.scale.y = height;
      bar.position.y = 0.52 + height * 0.5;
      const material = bar.material as import("three").MeshStandardMaterial;
      material.emissiveIntensity = 0.56 + energy * 1.35 + shape * 0.2;
    });
  });

  return (
    <>
      <group position={[0, 2.9, -1.8]}>
        {[1.95, 2.7, 3.5].map((radius, index) => (
          <mesh key={radius} ref={(node) => { rings.current[index] = node; }}>
            <torusGeometry args={[radius, 0.018, 6, 112]} />
            <meshBasicMaterial color={index === 1 ? CYAN : VIOLET} transparent opacity={0.2} depthWrite={false} blending={AdditiveBlending} />
          </mesh>
        ))}
      </group>
      {barPositions.map((bar, index) => (
        <mesh key={index} ref={(node) => { bars.current[index] = node; }} position={[bar.x, 0.68, 1.55]}>
          <cylinderGeometry args={[0.038, 0.065, 1, 8]} />
          <meshStandardMaterial color={bar.color} emissive={bar.color} emissiveIntensity={0.75} metalness={0.32} roughness={0.24} />
        </mesh>
      ))}
    </>
  );
}

function DropletImpacts({ signal }: { signal: React.MutableRefObject<WaitingAudioSignal> }) {
  const drops = useRef<(Mesh | null)[]>([]);
  const ripples = useRef<(Mesh | null)[]>([]);
  const motion = useRef([
    { active: false, startedAt: 0, duration: 1.45, impactAt: -10, strength: 0.9 },
    { active: false, startedAt: 0, duration: 1.55, impactAt: -10, strength: 0.9 },
    { active: false, startedAt: 0, duration: 1.35, impactAt: -10, strength: 0.9 },
  ]);
  const lastTriggerAt = useRef(-10);
  const nextDemoAt = useRef(4.5);
  const nextDropIndex = useRef(0);
  const positions = [-2.7, 0, 2.7];
  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    const audio = signal.current;
    const demoPeak = !audio.active && time >= nextDemoAt.current;
    const audioPeak = audio.active && audio.low >= 0.32 && audio.beat >= 0.42;
    const cooldownElapsed = time - lastTriggerAt.current >= 1.35;

    if ((audioPeak || demoPeak) && cooldownElapsed) {
      const availableOffset = motion.current.findIndex((drop, index) => !drop.active && time - drop.impactAt > 0.7 && index >= nextDropIndex.current);
      const fallbackOffset = motion.current.findIndex((drop) => !drop.active && time - drop.impactAt > 0.7);
      const index = availableOffset >= 0 ? availableOffset : fallbackOffset;
      if (index >= 0) {
        const drop = motion.current[index];
        drop.active = true;
        drop.startedAt = time;
        drop.duration = 1.42 + ((index * 17) % 3) * 0.11;
        drop.strength = demoPeak ? 0.88 : MathUtils.clamp(0.82 + audio.energy * 0.28, 0.82, 1.08);
        lastTriggerAt.current = time;
        nextDropIndex.current = (index + 1) % positions.length;
        if (demoPeak) nextDemoAt.current = time + 5.5 + ((Math.floor(time) * 17) % 31) / 10;
      }
    }

    positions.forEach((x, index) => {
      const state = motion.current[index];
      const drop = drops.current[index];
      const ripple = ripples.current[index];
      let progress = 0;
      if (state.active) {
        progress = (time - state.startedAt) / state.duration;
        if (progress >= 1) {
          state.active = false;
          state.impactAt = time;
          progress = 1;
        }
      }
      if (drop) {
        drop.position.set(x, 3.8 - Math.min(1, progress) * 3.5, 0.65 + index * 0.35);
        drop.visible = state.active;
        drop.scale.setScalar(state.strength);
      }
      if (ripple) {
        const rippleProgress = MathUtils.clamp((time - state.impactAt) / 0.72, 0, 1);
        ripple.scale.set(0.15 + rippleProgress * 1.55, 0.15 + rippleProgress * 1.55, 1);
        const material = ripple.material as import("three").MeshBasicMaterial;
        material.opacity = time - state.impactAt >= 0 && rippleProgress < 1 ? 0.24 * (1 - rippleProgress) : 0;
      }
    });
  });

  return (
    <>
      {positions.map((x, index) => (
        <group key={x}>
          <mesh ref={(node) => { drops.current[index] = node; }} position={[x, 3.8, 0.65 + index * 0.35]}>
            <sphereGeometry args={[0.045, 10, 8]} />
            <meshBasicMaterial color={index === 1 ? CYAN : VIOLET} transparent opacity={0.9} blending={AdditiveBlending} />
          </mesh>
          <mesh ref={(node) => { ripples.current[index] = node; }} position={[x, 0.1, 0.65 + index * 0.35]} rotation={[-Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.24, 0.018, 6, 48]} />
            <meshBasicMaterial color={index === 1 ? CYAN : VIOLET} transparent opacity={0} depthWrite={false} blending={AdditiveBlending} />
          </mesh>
        </group>
      ))}
    </>
  );
}

function MusicParticles({ signal }: { signal: React.MutableRefObject<WaitingAudioSignal> }) {
  const points = useRef<Points>(null);
  const geometry = useMemo(() => {
    const count = 100;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const angle = index * 2.399963;
      const radius = 3 + ((index * 37) % 100) / 100 * 7;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = ((index * 61) % 100) / 100 * 6;
      positions[index * 3 + 2] = -4 + ((index * 23) % 100) / 100 * 8;
      const color = new Color(index % 3 === 0 ? CYAN : index % 2 ? VIOLET : BLUE);
      colors[index * 3] = color.r; colors[index * 3 + 1] = color.g; colors[index * 3 + 2] = color.b;
    }
    const result = new BufferGeometry();
    result.setAttribute("position", new BufferAttribute(positions, 3));
    result.setAttribute("color", new BufferAttribute(colors, 3));
    result.computeBoundingSphere();
    return result;
  }, []);

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    const pos = geometry.getAttribute("position");
    for (let index = 0; index < pos.count; index += 1) {
      const base = ((index * 61) % 100) / 100 * 6;
      pos.setY(index, MathUtils.euclideanModulo(base + time * (0.07 + (index % 6) * 0.018), 6));
    }
    pos.needsUpdate = true;
    if (points.current) {
      points.current.rotation.y = Math.sin(time * 0.08) * 0.06;
      points.current.scale.setScalar(1 + (signal.current.active ? signal.current.energy : 0.08) * 0.08);
    }
  });

  return <points ref={points} geometry={geometry}><pointsMaterial size={0.035} vertexColors transparent opacity={0.72} depthWrite={false} blending={AdditiveBlending} /></points>;
}

function MusicScene({ signal }: { signal: React.MutableRefObject<WaitingAudioSignal> }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    group.current.position.x = Math.sin(clock.getElapsedTime() * 0.11) * 0.04;
  });
  return (
    <>
      <ambientLight intensity={0.55} color="#9ba5ff" />
      <directionalLight position={[0, 7, 5]} intensity={1.3} color="#d8d8ff" />
      <pointLight position={[-5, 3, 1]} intensity={30} distance={13} color={VIOLET} />
      <pointLight position={[5, 3, -1]} intensity={28} distance={12} color={BLUE} />
      <pointLight position={[0, 2.6, -2]} intensity={8} distance={8} color={CYAN} />
      <group ref={group}>
        <MusicWaves signal={signal} />
        <Microphone />
        <DropletImpacts signal={signal} />
        <MusicParticles signal={signal} />
      </group>
    </>
  );
}

export default function MusicWaitingScreen({ logoSrc, remainingSeconds }: WaitingScreenProps) {
  const signal = useRef<WaitingAudioSignal>({ active: false, low: 0, mid: 0, high: 0, energy: 0, beat: 0 });
  useEffect(() => subscribeWaitingAudioSignal((next) => { signal.current = next; }), []);

  return (
    <main className="music-screen" aria-label="Fraudes — Radio nocturne">
      <Image className="music-screen__backdrop" src="/images/music-night-stage.png" alt="" fill priority unoptimized sizes="100vw" aria-hidden="true" />
      <div className="music-screen__veil" aria-hidden="true" />
      <div className="music-screen__scene" aria-hidden="true">
        <Canvas dpr={[1, 1.35]} camera={{ position: [0, 3.1, 13], fov: 40 }} gl={{ alpha: true, antialias: true, powerPreference: "low-power" }} onCreated={({ camera }) => camera.lookAt(0, 2.2, -0.7)}>
          <MusicScene signal={signal} />
        </Canvas>
      </div>
      <header className="music-screen__topline">
        <Image className="music-screen__logo" src={logoSrc ?? "/images/fraudes-logo.png"} alt="Fraudes" width={150} height={150} />
        <div className="music-screen__timer">

          <WaitingChronometer remainingSeconds={remainingSeconds} />
        </div>
      </header>
      <div className="music-screen__notes" aria-hidden="true">
        <span className="music-note music-note--one">♪</span>
        <span className="music-note music-note--two">♫</span>
        <span className="music-note music-note--three">♬</span>
      </div>
      <footer className="music-screen__footer">
        <h1>THE NIGHT HAS A FREQUENCY</h1>
      </footer>
    </main>
  );
}
