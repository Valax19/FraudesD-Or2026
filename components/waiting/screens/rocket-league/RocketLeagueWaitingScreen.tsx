"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Suspense } from "react";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  Box3,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Group,
  MathUtils,
  Material,
  Mesh,
  Points,
  PointLight,
  SpotLight,
  Vector3,
} from "three";
import WaitingChronometer from "../../sequence/WaitingChronometer";
import type { WaitingScreenProps } from "../../sequence/types";
import { subscribeWaitingAudioSignal, type WaitingAudioSignal } from "../../sequence/audio-signal";
import FraudesMark from "../../FraudesMark";
import { ROCKET_LEAGUE_MODEL_ASSETS } from "./assets";

const BLUE = "#258aff";
const WHITE = "#edf6ff";

useGLTF.preload(ROCKET_LEAGUE_MODEL_ASSETS.ball.src);
useGLTF.preload(ROCKET_LEAGUE_MODEL_ASSETS.octane.src);
useGLTF.preload(ROCKET_LEAGUE_MODEL_ASSETS.fennec.src);

function StadiumFrame() {
  const grandstands = useMemo(() => Array.from({ length: 10 }, (_, index) => ({
    index,
    height: 0.9 + index * 0.38,
    x: 18.5 + index * 0.66,
    material: index % 2 ? "#182744" : "#24334d",
  })), []);

  return (
    <group>
      <mesh position={[0, -0.56, -10]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[110, 110]} />
        <meshStandardMaterial color="#070b14" roughness={0.96} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side} position={[side * 1, 0, -10]}>
          {grandstands.map((row) => (
            <mesh key={row.index} position={[side * row.x, row.height, 0]}>
              <boxGeometry args={[1.1, 0.42, 66 - row.index * 1.2]} />
              <meshStandardMaterial color={row.material} metalness={0.38} roughness={0.76} emissive="#0b2551" emissiveIntensity={0.62} />
            </mesh>
          ))}
          {[-1, 1].map((sideZ) => (
            <mesh key={sideZ} position={[side * 19.8, 2.8, sideZ * 22]} rotation={[0, 0, side * -0.32]}>
              <boxGeometry args={[0.26, 7.3, 0.34]} />
              <meshStandardMaterial color="#69758d" metalness={0.7} roughness={0.3} emissive={BLUE} emissiveIntensity={0.34} />
            </mesh>
          ))}
          <mesh position={[side * 17.7, 6.7, 0]}>
            <boxGeometry args={[0.25, 0.24, 68]} />
            <meshStandardMaterial color="#26344b" metalness={0.8} roughness={0.24} emissive={BLUE} emissiveIntensity={0.72} />
          </mesh>
        </group>
      ))}
      <mesh position={[0, 8.7, -9]}>
        <boxGeometry args={[37, 0.34, 0.42]} />
        <meshStandardMaterial color="#3d4a62" metalness={0.74} roughness={0.28} emissive="#416b9a" emissiveIntensity={0.38} />
      </mesh>
      {[-15, -5, 5, 15].map((x) => (
        <group key={x} position={[x, 0, -7]}>
          <mesh position={[0, 7.5, 0]} rotation={[0, 0, x < 0 ? -0.18 : 0.18]}>
            <boxGeometry args={[0.18, 8, 0.2]} />
            <meshStandardMaterial color="#77839a" metalness={0.76} roughness={0.34} />
          </mesh>
          <mesh position={[0, 11.5, 0]}>
            <boxGeometry args={[3.2, 0.36, 0.25]} />
            <meshStandardMaterial color="#174ca0" emissive={BLUE} emissiveIntensity={1.45} metalness={0.32} roughness={0.3} />
          </mesh>
          <pointLight position={[0, 11.4, 0.4]} intensity={3.5} distance={17} color="#76baff" />
        </group>
      ))}
    </group>
  );
}

function Pitch() {
  return (
    <group>
      <mesh position={[0, -0.1, -10]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[35, 34]} />
        <meshStandardMaterial color="#102c62" roughness={0.76} metalness={0.08} emissive="#0b1c3b" emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0, -0.095, -10]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[33.5, 33]} />
        <meshBasicMaterial color="#0b2f6d" transparent opacity={0.28} />
      </mesh>
      {/* One blue half: clean white-blue touchlines, a midfield edge, and the blue goal box. */}
      {[
        { x: -16.8, z: -10, w: 0.12, d: 34 }, { x: 16.8, z: -10, w: 0.12, d: 34 },
        { x: 0, z: 6.8, w: 33.6, d: 0.12 }, { x: 0, z: -26.8, w: 33.6, d: 0.12 },
        { x: 0, z: -21.2, w: 13.2, d: 0.12 }, { x: -10.2, z: -23.8, w: 0.12, d: 5.2 },
        { x: 10.2, z: -23.8, w: 0.12, d: 5.2 }, { x: 0, z: 6.8, w: 33.6, d: 0.12 },
      ].map((line, index) => (
        <mesh key={index} position={[line.x, -0.035, line.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[line.w, line.d]} />
          <meshBasicMaterial color={index < 4 ? "#d8eaff" : "#76baff"} transparent opacity={0.78} />
        </mesh>
      ))}
      <mesh position={[0, -0.025, -9]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.45, 4.55, 72]} />
        <meshBasicMaterial color="#b9d8ff" transparent opacity={0.54} />
      </mesh>
      <mesh position={[0, -0.022, -9]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[4.5, 0.025, 6, 72]} />
        <meshBasicMaterial color={BLUE} transparent opacity={0.72} blending={AdditiveBlending} />
      </mesh>
      <RocketGoal />
    </group>
  );
}

function RocketGoal() {
  const arch = useMemo(() => new CatmullRomCurve3([
    new Vector3(-6.5, 0.12, 0), new Vector3(-6.5, 3.4, 0), new Vector3(-6.05, 4.35, 0),
    new Vector3(-5.1, 5.05, 0), new Vector3(-3.9, 5.25, 0), new Vector3(3.9, 5.25, 0),
    new Vector3(5.1, 5.05, 0), new Vector3(6.05, 4.35, 0), new Vector3(6.5, 3.4, 0), new Vector3(6.5, 0.12, 0),
  ], false, "catmullrom", 0.14), []);
  const inset = useMemo(() => new CatmullRomCurve3([
    new Vector3(-5.7, 0.12, 0), new Vector3(-5.7, 3.1, 0), new Vector3(-5.3, 4.0, 0),
    new Vector3(-4.45, 4.65, 0), new Vector3(-3.5, 4.82, 0), new Vector3(3.5, 4.82, 0),
    new Vector3(4.45, 4.65, 0), new Vector3(5.3, 4.0, 0), new Vector3(5.7, 3.1, 0), new Vector3(5.7, 0.12, 0),
  ], false, "catmullrom", 0.14), []);
  return (
    <group position={[0, 0, -26.7]}>
      <mesh position={[0, 2.65, -2.05]}>
        <boxGeometry args={[12.8, 5.35, 0.2]} />
        <meshBasicMaterial color="#020b1a" transparent opacity={0.88} />
      </mesh>
      <mesh position={[0, 0.12, -1.05]}>
        <boxGeometry args={[13, 0.22, 2.1]} />
        <meshStandardMaterial color="#14233a" metalness={0.66} roughness={0.36} emissive={BLUE} emissiveIntensity={0.5} />
      </mesh>
      <mesh position={[-6.3, 2.65, -1.05]}>
        <boxGeometry args={[0.22, 5.2, 2.1]} />
        <meshStandardMaterial color="#17243a" metalness={0.72} roughness={0.34} emissive={BLUE} emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[6.3, 2.65, -1.05]}>
        <boxGeometry args={[0.22, 5.2, 2.1]} />
        <meshStandardMaterial color="#17243a" metalness={0.72} roughness={0.34} emissive={BLUE} emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, 2.6, -2.05]}>
        <boxGeometry args={[11.5, 5, 0.08]} />
        <meshBasicMaterial color="#061735" transparent opacity={0.62} />
      </mesh>
      <mesh>
        <tubeGeometry args={[arch, 80, 0.16, 10, false]} />
        <meshStandardMaterial color="#8bc7ff" emissive={BLUE} emissiveIntensity={2.2} metalness={0.48} roughness={0.22} />
      </mesh>
      <mesh position={[0, 0, 0.08]}>
        <tubeGeometry args={[inset, 80, 0.045, 8, false]} />
        <meshBasicMaterial color="#d5ecff" />
      </mesh>
      {[-5, -2.5, 0, 2.5, 5].map((x) => (
        <mesh key={x} position={[x, 2.5, -1.96]}>
          <boxGeometry args={[0.025, 4.8, 0.025]} />
          <meshBasicMaterial color="#4f99f5" transparent opacity={0.22} />
        </mesh>
      ))}
      {[-4, -2, 0, 2, 4].map((y) => (
        <mesh key={y} position={[0, y + 0.5, -1.96]}>
          <boxGeometry args={[11.2, 0.025, 0.025]} />
          <meshBasicMaterial color="#4f99f5" transparent opacity={0.2} />
        </mesh>
      ))}
      <pointLight position={[0, 3, -0.2]} color="#238aff" intensity={18} distance={18} />
    </group>
  );
}

function RocketVehicle({
  asset,
  position,
  revealRef,
  scale,
  yaw = Math.PI / 2,
}: {
  asset: "octane" | "fennec";
  position: [number, number, number];
  revealRef: React.MutableRefObject<number>;
  scale: number;
  yaw?: number;
}) {
  const car = useRef<Group>(null);
  const { scene } = useGLTF(ROCKET_LEAGUE_MODEL_ASSETS[asset].src);
  const normalizedModel = useMemo(() => {
    const model = scene.clone(true);
    model.updateWorldMatrix(true, true);
    const bounds = new Box3().setFromObject(model);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const longestHorizontalDimension = Math.max(size.x, size.z);
    const normalization = 4.3 / Math.max(longestHorizontalDimension, 0.001);
    const fitGroup = new Group();
    fitGroup.scale.setScalar(normalization);
    const materials: Material[] = [];
    fitGroup.add(model);
    model.position.sub(center);
    model.traverse((node) => {
      if ("isMesh" in node && node.isMesh) {
        node.visible = true;
        node.frustumCulled = false;
        const mesh = node as Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        const sourceMaterials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const visibleMaterials = sourceMaterials.map((source) => {
          const material = source.clone();
          (material as Material & { fog?: boolean }).fog = false;
          materials.push(material);
          return material;
        });
        mesh.material = Array.isArray(mesh.material) ? visibleMaterials : visibleMaterials[0];
      }
    });
    return { model: fitGroup, height: size.y * normalization, materials };
  }, [scene]);
  useEffect(() => () => {
    normalizedModel.materials.forEach((material) => material.dispose());
  }, [normalizedModel]);

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    const reveal = revealRef.current;
    if (!car.current) return;
    const inward = asset === "octane" ? 1 : -1;
    car.current.position.x = position[0] + inward * Math.min(1, reveal) * 0.24;
    car.current.position.y = position[1] + normalizedModel.height / 2 + Math.sin(time * 1.2) * 0.012;
    car.current.rotation.z = Math.sin(time * 0.4 + position[0]) * 0.006;
  });

  return (
    <>
      <group ref={car} position={position} rotation={[0, yaw, 0]} scale={scale}>
        <primitive object={normalizedModel.model} dispose={null} />
      </group>
      <pointLight
        position={[position[0], position[1] + normalizedModel.height * 0.8, position[2] + 0.2]}
        color={asset === "octane" ? "#4d9dff" : "#ff9b5b"}
        intensity={asset === "octane" ? 16 : 11}
        distance={asset === "octane" ? 10 : 8}
        decay={2}
      />
    </>
  );
}
function Ball({ signal }: { signal: React.MutableRefObject<WaitingAudioSignal> }) {
  const ball = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const { scene } = useGLTF(ROCKET_LEAGUE_MODEL_ASSETS.ball.src);
  const model = useMemo(() => {
    const instance = scene.clone(true);
    instance.updateWorldMatrix(true, true);
    const bounds = new Box3().setFromObject(instance);
    instance.position.sub(bounds.getCenter(new Vector3()));
    return instance;
  }, [scene]);
  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    const energy = signal.current.active ? signal.current.energy : 0.2 + 0.08 * Math.sin(time * 1.7);
    if (ball.current) {
      ball.current.rotation.y = time * 0.22;
      ball.current.rotation.x = Math.sin(time * 0.28) * 0.07;
      ball.current.position.y = 1.65 + Math.sin(time * 0.78) * 0.13 + energy * 0.1;
    }
    if (halo.current) {
      halo.current.scale.setScalar(1 + energy * 0.14);
      (halo.current.material as import("three").MeshBasicMaterial).opacity = 0.24 + energy * 0.42;
    }
  });
  return (
    <group ref={ball} position={[0, 1.85, -8]}>
      <primitive object={model} scale={1.78} />
      <mesh ref={halo} position={[0, -1.9, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.78, 0.025, 6, 64]} />
        <meshBasicMaterial color={BLUE} transparent opacity={0.3} depthWrite={false} blending={AdditiveBlending} />
      </mesh>
      <pointLight color="#dcefff" intensity={7} distance={6} />
      <pointLight color={BLUE} intensity={4} distance={5} position={[-1, 0.3, 0]} />
    </group>
  );
}

function StadiumDust() {
  const points = useRef<Points>(null);
  const geometry = useMemo(() => {
    const count = 140;
    const position = new Float32Array(count * 3);
    const colorValues = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const angle = index * 2.399963;
      const radius = 4 + ((index * 29) % 100) / 100 * 17;
      position[index * 3] = Math.cos(angle) * radius;
      position[index * 3 + 1] = 0.3 + ((index * 41) % 100) / 100 * 7;
      position[index * 3 + 2] = -27 + ((index * 53) % 100) / 100 * 45;
      const c = new Color(index % 3 ? BLUE : WHITE);
      colorValues[index * 3] = c.r; colorValues[index * 3 + 1] = c.g; colorValues[index * 3 + 2] = c.b;
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(position, 3));
    geo.setAttribute("color", new BufferAttribute(colorValues, 3));
    geo.computeBoundingSphere();
    return geo;
  }, []);
  useFrame(({ clock }) => {
    if (points.current) {
      points.current.rotation.y = Math.sin(clock.getElapsedTime() * 0.08) * 0.03;
      points.current.position.y = Math.sin(clock.getElapsedTime() * 0.26) * 0.08;
    }
  });
  return <points ref={points} geometry={geometry}><pointsMaterial size={0.042} vertexColors transparent opacity={0.5} depthWrite={false} blending={AdditiveBlending} /></points>;
}

function StadiumScene({ signal, revealRef }: { signal: React.MutableRefObject<WaitingAudioSignal>; revealRef: React.MutableRefObject<number> }) {
  const left = useRef<SpotLight>(null);
  const right = useRef<SpotLight>(null);
  const blueWash = useRef<import("three").PointLight>(null);
  const frontWash = useRef<PointLight>(null);
  const targets = useMemo(() => ({ left: new Group(), right: new Group() }), []);
  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    const intro = MathUtils.smoothstep(time, 0.55, 4.15);
    revealRef.current = intro;
    if (left.current) left.current.intensity = intro * 118;
    if (right.current) right.current.intensity = intro * 118;
    if (frontWash.current) frontWash.current.intensity = intro * 22;
    if (blueWash.current) blueWash.current.intensity = intro * (12 + 1.5 * Math.sin(time * 0.5));
    targets.left.position.set(-1.6, 0.1, -23.8);
    targets.right.position.set(1.6, 0.1, -23.8);
  });
  return (
    <>
      <ambientLight intensity={0.34} color="#a9c5fa" />
      <fog attach="fog" args={["#030a17", 27, 86]} />
      <StadiumFrame />
      <Pitch />
      <primitive object={targets.left} />
      <primitive object={targets.right} />
      <spotLight ref={left} position={[-0.55, 1.8, 3.2]} target={targets.left} angle={0.48} penumbra={0.82} distance={58} decay={1.15} color="#b5ddff" intensity={0} />
      <spotLight ref={right} position={[0.55, 1.8, 3.2]} target={targets.right} angle={0.48} penumbra={0.82} distance={58} decay={1.15} color="#e4f2ff" intensity={0} />
      <pointLight ref={frontWash} position={[0, 3.2, 8]} color="#dcefff" intensity={0} distance={23} decay={1.4} />
      <pointLight ref={blueWash} position={[-12, 4, -2]} color={BLUE} intensity={0} distance={34} />
      <Suspense fallback={null}>
        <RocketVehicle asset="octane" revealRef={revealRef} position={[-4.7, -0.1, -8]} scale={1} yaw={0} />
        <RocketVehicle asset="fennec" revealRef={revealRef} position={[4.7, -0.1, -8]} scale={1} yaw={Math.PI} />
        <Ball signal={signal} />
      </Suspense>
      <StadiumDust />
    </>
  );
}

export default function RocketLeagueWaitingScreen({ logoSrc, remainingSeconds }: WaitingScreenProps) {
  const revealRef = useRef(0);
  const signal = useRef<WaitingAudioSignal>({ active: false, low: 0, mid: 0, high: 0, energy: 0, beat: 0 });
  useEffect(() => subscribeWaitingAudioSignal((next) => { signal.current = next; }), []);

  return (
    <main className="rocket-screen" aria-label="Fraudes Rocket League — arène avant match">
      <div className="rocket-screen__scene" aria-hidden="true">
        <Canvas dpr={[1, 1.3]} camera={{ position: [0, 8.5, 34], fov: 43, near: 0.1, far: 130 }} gl={{ alpha: true, antialias: true, powerPreference: "low-power" }} onCreated={({ camera }) => camera.lookAt(0, 1.8, -9)}>
          <StadiumScene signal={signal} revealRef={revealRef} />
        </Canvas>
      </div>
      <div className="rocket-screen__blackout" aria-hidden="true" />
      <header className="rocket-screen__header rocket-screen__ui">
        <FraudesMark src={logoSrc ?? "/images/fraudes-logo.png"} variant="rocket" className="rocket-screen__logo" />
        <div className="rocket-screen__timer">

          <WaitingChronometer remainingSeconds={remainingSeconds} />
        </div>
      </header>
      <footer className="rocket-screen__footer rocket-screen__ui">
        <h1>THE PITCH IS YOURS</h1>
      </footer>
    </main>
  );
}
