"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  MathUtils,
  Mesh,
  Points,
} from "three";

const GOLD = "#d6af3e";
const BLUE = "#287bff";
const PALE_BLUE = "#dcebff";

function Portal() {
  const outer = useRef<Group>(null);
  const middle = useRef<Group>(null);
  const inner = useRef<Group>(null);
  const aura = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    const time = clock.getElapsedTime();
    if (outer.current) outer.current.rotation.z = time * 0.055;
    if (middle.current) middle.current.rotation.z = -time * 0.085;
    if (inner.current) inner.current.rotation.z = time * 0.14;
    middle.current?.children.forEach((mark) => {
      if (mark.userData.runePulse === undefined) return;
      const material = (mark as Mesh).material;
      if (!Array.isArray(material) && "emissiveIntensity" in material) {
        material.emissiveIntensity = 0.2 + 0.38 * (0.5 + 0.5 * Math.sin(time * 0.76 + mark.userData.runePulse));
      }
    });
    if (aura.current) {
      const material = aura.current.material;
      if (!Array.isArray(material) && "opacity" in material) {
        material.opacity = 0.07 + (Math.sin(time * 0.72) + 1) * 0.025;
      }
    }
  });

  const runes = useMemo(() => Array.from({ length: 28 }, (_, index) => {
    const angle = (index / 28) * Math.PI * 2;
    const radius = 2.28;
    return {
      key: index,
      position: [Math.cos(angle) * radius, Math.sin(angle) * radius, 0] as [number, number, number],
      rotation: [0, 0, angle] as [number, number, number],
      length: index % 4 === 0 ? 0.18 : 0.09,
    };
  }), []);

  return (
    <group position={[0, 2.95, -1.65]}>
      <mesh ref={aura}>
        <torusGeometry args={[1.91, 0.32, 12, 96]} />
        <meshBasicMaterial color={BLUE} transparent opacity={0.08} depthWrite={false} blending={AdditiveBlending} />
      </mesh>

      <group ref={outer}>
        <mesh>
          <torusGeometry args={[2.22, 0.075, 12, 96]} />
          <meshStandardMaterial color="#7b6030" metalness={0.88} roughness={0.27} emissive={GOLD} emissiveIntensity={0.28} />
        </mesh>
        <mesh>
          <torusGeometry args={[2.34, 0.018, 6, 96]} />
          <meshBasicMaterial color="#f6d477" />
        </mesh>
      </group>

      <group ref={middle}>
        <mesh>
          <torusGeometry args={[1.88, 0.035, 10, 96]} />
          <meshStandardMaterial color="#24549b" metalness={0.56} roughness={0.24} emissive={BLUE} emissiveIntensity={1.5} />
        </mesh>
        <mesh>
          <torusGeometry args={[1.79, 0.012, 6, 96]} />
          <meshBasicMaterial color={PALE_BLUE} transparent opacity={0.8} />
        </mesh>
      </group>

      <group ref={inner}>
        <mesh>
          <torusGeometry args={[1.55, 0.023, 8, 80]} />
          <meshStandardMaterial color="#94712f" metalness={0.8} roughness={0.32} emissive={GOLD} emissiveIntensity={0.55} />
        </mesh>
        {runes.map((rune) => (
          <mesh key={rune.key} userData={{ runePulse: rune.key * 0.53 }} position={rune.position} rotation={rune.rotation}>
            <boxGeometry args={[rune.length, 0.025, 0.018]} />
            <meshStandardMaterial
              color={rune.key % 3 === 0 ? PALE_BLUE : GOLD}
              emissive={rune.key % 3 === 0 ? BLUE : GOLD}
              emissiveIntensity={0.28}
              metalness={0.42}
              roughness={0.35}
            />
          </mesh>
        ))}
      </group>

      <mesh>
        <torusGeometry args={[2.43, 0.022, 6, 96]} />
        <meshStandardMaterial color="#4a4b4a" metalness={0.85} roughness={0.34} />
      </mesh>
    </group>
  );
}

function Pillar({ x, z, height, phase }: { x: number; z: number; height: number; phase: number }) {
  const rune = useRef<Mesh>(null);
  const sectionHeight = (height - 0.3) / 3;

  useFrame(({ clock }) => {
    if (rune.current) {
      const material = rune.current.material;
      if (!Array.isArray(material) && "emissiveIntensity" in material) {
        material.emissiveIntensity = 0.28 + 0.42 * (0.5 + 0.5 * Math.sin(clock.getElapsedTime() * 0.58 + phase));
      }
    }
  });

  return (
    <group position={[x, 0, z]}>
      {/* Broad, stepped plinth with a cut-stone footprint. */}
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.66, 0.72, 0.26, 8]} />
        <meshStandardMaterial color="#242b36" metalness={0.47} roughness={0.78} />
      </mesh>
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.51, 0.66, 0.24, 8]} />
        <meshStandardMaterial color="#333b47" metalness={0.52} roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.57, 0]}>
        <boxGeometry args={[0.9, 0.2, 0.9]} />
        <meshStandardMaterial color="#252d39" metalness={0.5} roughness={0.76} />
      </mesh>

      {/* Three masonry drums create visible joints and a hand-built silhouette. */}
      {Array.from({ length: 3 }, (_, index) => {
        const y = 0.78 + sectionHeight * (index + 0.5);
        const lower = index === 0 ? 0.41 : 0.36;
        const upper = index === 2 ? 0.42 : 0.36;
        return (
          <group key={index}>
            <mesh position={[0, y, 0]}>
              <cylinderGeometry args={[upper, lower, sectionHeight, 8, 1, false]} />
              <meshStandardMaterial color={index === 1 ? "#3d4756" : "#35404f"} metalness={0.42} roughness={0.72} emissive="#111a27" emissiveIntensity={0.22} />
            </mesh>
            <mesh position={[0, 0.78 + sectionHeight * index, 0]}>
              <torusGeometry args={[0.4, index === 0 ? 0.034 : 0.022, 5, 16]} />
              <meshStandardMaterial color={GOLD} metalness={0.78} roughness={0.31} emissive={GOLD} emissiveIntensity={index === 1 ? 0.3 : 0.15} />
            </mesh>
          </group>
        );
      })}

      {/* Angular corner ribs and ancient engraved face. */}
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * 0.275, height * 0.52 + 0.7, 0.19]}>
          <boxGeometry args={[0.075, height * 0.78, 0.12]} />
          <meshStandardMaterial color="#43404a" metalness={0.61} roughness={0.58} emissive="#48381b" emissiveIntensity={0.12} />
        </mesh>
      ))}
      <mesh ref={rune} position={[0, height * 0.57 + 0.7, 0.407]}>
        <boxGeometry args={[0.072, 0.7, 0.025]} />
        <meshStandardMaterial color={BLUE} emissive={BLUE} emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[0, height * 0.57 + 0.7, 0.435]} rotation={[0, 0, Math.PI / 4]}>
        <octahedronGeometry args={[0.09, 0]} />
        <meshStandardMaterial color="#c5a95b" metalness={0.74} roughness={0.28} emissive="#503f18" emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[0.1, height * 0.28 + 0.7, 0.396]} rotation={[0, 0, -0.42]}>
        <boxGeometry args={[0.022, 0.25, 0.018]} />
        <meshStandardMaterial color="#151a22" roughness={0.95} />
      </mesh>
      <mesh position={[-0.09, height * 0.38 + 0.7, 0.396]} rotation={[0, 0, 0.3]}>
        <boxGeometry args={[0.02, 0.19, 0.018]} />
        <meshStandardMaterial color="#151a22" roughness={0.95} />
      </mesh>

      {/* Flared geometric capital, capped with restrained gilded lines. */}
      <mesh position={[0, height + 0.83, 0]}>
        <cylinderGeometry args={[0.59, 0.39, 0.22, 8]} />
        <meshStandardMaterial color="#3a3b43" metalness={0.6} roughness={0.51} />
      </mesh>
      <mesh position={[0, height + 1.01, 0]}>
        <boxGeometry args={[0.98, 0.2, 0.98]} />
        <meshStandardMaterial color="#282f3a" metalness={0.55} roughness={0.64} />
      </mesh>
      <mesh position={[0, height + 1.14, 0]}>
        <cylinderGeometry args={[0.44, 0.54, 0.12, 8]} />
        <meshStandardMaterial color="#46434a" metalness={0.68} roughness={0.44} emissive="#362c17" emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[0, height + 0.73, 0]}>
        <torusGeometry args={[0.49, 0.025, 5, 20]} />
        <meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.26} emissive={GOLD} emissiveIntensity={0.42} />
      </mesh>
    </group>
  );
}

function Architecture() {
  const pillars = [
    { x: -3.55, z: -0.5, height: 3.8, phase: 0.1 },
    { x: -5.2, z: -1.8, height: 4.7, phase: 1.8 },
    { x: -6.75, z: -3.1, height: 3.5, phase: 3.2 },
    { x: 3.55, z: -0.5, height: 3.8, phase: 0.1 },
    { x: 5.2, z: -1.8, height: 4.7, phase: 1.8 },
    { x: 6.75, z: -3.1, height: 3.5, phase: 3.2 },
  ];
  return <>{pillars.map((pillar, index) => <Pillar key={index} {...pillar} />)}</>;
}

function RitualPlatform() {
  const glyphs = useMemo(() => Array.from({ length: 40 }, (_, index) => {
    const angle = (index / 40) * Math.PI * 2;
    const radius = 3.2;
    return {
      key: index,
      position: [Math.cos(angle) * radius, 0.035, Math.sin(angle) * radius] as [number, number, number],
      rotation: [0, -angle, 0] as [number, number, number],
      width: index % 5 === 0 ? 0.26 : 0.1,
      color: index % 4 === 0 ? BLUE : GOLD,
    };
  }), []);

  return (
    <group>
      <mesh position={[0, -0.28, 0]}>
        <cylinderGeometry args={[5.6, 5.85, 0.48, 64]} />
        <meshStandardMaterial color="#242b36" metalness={0.5} roughness={0.82} />
      </mesh>
      <mesh position={[0, -0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[5.55, 64]} />
        <meshStandardMaterial color="#202a38" metalness={0.36} roughness={0.88} />
      </mesh>
      {[2.25, 2.72, 3.62, 4.45].map((radius, index) => (
        <mesh key={radius} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012 + index * 0.004, 0]}>
          <torusGeometry args={[radius, index === 1 ? 0.025 : 0.012, 6, 96]} />
          <meshStandardMaterial
            color={index === 1 ? BLUE : GOLD}
            metalness={0.6}
            roughness={0.35}
            emissive={index === 1 ? BLUE : GOLD}
            emissiveIntensity={index === 1 ? 0.38 : 0.2}
          />
        </mesh>
      ))}
      {glyphs.map((glyph) => (
        <mesh key={glyph.key} position={glyph.position} rotation={glyph.rotation}>
          <boxGeometry args={[glyph.width, 0.018, 0.035]} />
          <meshBasicMaterial color={glyph.color} transparent opacity={glyph.key % 5 === 0 ? 0.84 : 0.46} />
        </mesh>
      ))}
    </group>
  );
}

function Mist() {
  const clouds = useRef<Group>(null);

  useFrame(({ clock }) => {
    if (!clouds.current) return;
    const time = clock.getElapsedTime();
    clouds.current.children.forEach((cloud, index) => {
      cloud.position.x = (index - 3) * 1.8 + Math.sin(time * 0.16 + index * 2) * 0.18;
      cloud.position.y = 0.5 + Math.sin(time * 0.22 + index * 1.7) * 0.11;
    });
  });

  return (
    <group ref={clouds}>
      {Array.from({ length: 7 }, (_, index) => (
        <mesh key={index} position={[(index - 3) * 1.8, 0.5, -0.5 - (index % 3) * 0.65]} scale={[1.5 + (index % 2) * 0.5, 0.3 + (index % 3) * 0.08, 0.32]}>
          <sphereGeometry args={[1, 16, 10]} />
          <meshBasicMaterial color={index % 2 ? "#214c7b" : "#51617b"} transparent opacity={0.075} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function ArcaneDust() {
  const pointsRef = useRef<Points>(null);
  const geometry = useMemo(() => {
    const count = 96;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const seed = index + 1;
      const angle = seed * 2.399963;
      const radius = 1.7 + ((seed * 37) % 100) / 100 * 5.8;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = -0.2 + ((seed * 61) % 100) / 100 * 5.2;
      positions[index * 3 + 2] = -4.5 + ((seed * 23) % 100) / 100 * 7;
      const color = new Color(index % 3 === 0 ? BLUE : GOLD);
      colors[index * 3] = color.r;
      colors[index * 3 + 1] = color.g;
      colors[index * 3 + 2] = color.b;
    }
    const next = new BufferGeometry();
    next.setAttribute("position", new BufferAttribute(positions, 3));
    next.setAttribute("color", new BufferAttribute(colors, 3));
    next.computeBoundingSphere();
    return next;
  }, []);

  useFrame(({ clock }) => {
    const positions = geometry.getAttribute("position");
    const time = clock.getElapsedTime();
    for (let index = 0; index < positions.count; index += 1) {
      const base = -0.2 + ((index * 61 + 61) % 100) / 100 * 5.2;
      positions.setY(index, MathUtils.euclideanModulo(base + time * (0.06 + (index % 7) * 0.012), 5.2) - 0.2);
    }
    positions.needsUpdate = true;
    if (pointsRef.current) pointsRef.current.rotation.y = Math.sin(time * 0.04) * 0.05;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial size={0.045} vertexColors transparent opacity={0.75} sizeAttenuation depthWrite={false} blending={AdditiveBlending} />
    </points>
  );
}

function SanctuaryScene() {
  const portalLight = useRef<import("three").PointLight>(null);
  useFrame(({ clock }) => {
    if (portalLight.current) portalLight.current.intensity = 18 + Math.sin(clock.getElapsedTime() * 0.7) * 2.2;
  });

  return (
    <>
      <fog attach="fog" args={["#07182e", 10, 23]} />
      <ambientLight intensity={1.05} color="#9eb4d4" />
      <directionalLight position={[0, 8, 4]} intensity={1.8} color="#dce7ff" />
      <directionalLight position={[0, 5, 10]} intensity={1.1} color="#83a9da" />
      <pointLight position={[-4, 4, 0]} intensity={42} distance={13} color={GOLD} />
      <pointLight position={[4, 3, -1]} intensity={34} distance={12} color={BLUE} />
      <pointLight ref={portalLight} position={[0, 2.5, -1.4]} intensity={18} distance={7} color="#72aaff" />
      <RitualPlatform />
      <Architecture />
      <Portal />
      <Mist />
      <ArcaneDust />
    </>
  );
}

export default function RuneterraSanctuary({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <div className="runeterra-scene" aria-hidden="true">
      <Canvas
        frameloop={reduceMotion ? "demand" : "always"}
        dpr={[1, 1.35]}
        camera={{ position: [0, 4.2, 14.8], fov: 38, near: 0.1, far: 48 }}
        gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
        onCreated={({ camera }) => camera.lookAt(0, 2.25, -1.6)}
        fallback={null}
      >
        <SanctuaryScene />
      </Canvas>
    </div>
  );
}
