"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MeshBasicMaterial, Object3D, SpotLight as ThreeSpotLight, Vector3 } from "three";
import type { SceneState } from "./scene-state";

type Fixture = {
  position: [number, number, number];
  color: string;
  index: number;
  targetPosition: [number, number, number];
};

const fixtures: Fixture[] = [
  { position: [-4.35, 5.4, -3.5], color: "#e4e9f0", index: 0, targetPosition: [-0.65, 1.55, -2.4] },
  { position: [-2.75, 4.5, -1.15], color: "#d6a747", index: 1, targetPosition: [-0.55, 1.5, -2.15] },
  { position: [4.35, 5.4, -3.5], color: "#e4e9f0", index: 2, targetPosition: [0.65, 1.55, -2.4] },
  { position: [2.75, 4.5, -1.15], color: "#d6a747", index: 3, targetPosition: [0.55, 1.5, -2.15] },
  { position: [-5.1, 2.65, -2.8], color: "#d8b15b", index: 4, targetPosition: [-0.7, 1.7, -2.5] },
  { position: [5.1, 2.65, -2.8], color: "#e4e9f0", index: 5, targetPosition: [0.7, 1.7, -2.5] },
];

function StudioSpotlight({
  position,
  targetPosition,
  color,
  index,
  state,
}: Fixture & { state: SceneState }) {
  const lightRef = useRef<ThreeSpotLight>(null);
  const targetRef = useRef<Object3D>(null);
  const fixtureRef = useRef<Group>(null);
  const beamRef = useRef<Group>(null);
  const beamMaterialRef = useRef<MeshBasicMaterial>(null);
  const lampMaterialRef = useRef<MeshBasicMaterial>(null);
  const origin = new Vector3(...position);
  const destination = new Vector3(...targetPosition);
  const axis = new Vector3(0, 1, 0);

  useFrame(() => {
    const intensity = state.lights[index];
    if (lightRef.current) {
      lightRef.current.intensity = intensity * 125;
      if (targetRef.current) lightRef.current.target = targetRef.current;
    }
    if (targetRef.current) targetRef.current.position.set(...targetPosition);
    if (fixtureRef.current) fixtureRef.current.lookAt(...targetPosition);
    if (beamRef.current) {
      const direction = origin.clone().sub(destination).normalize();
      beamRef.current.position.copy(origin).add(destination).multiplyScalar(0.5);
      beamRef.current.quaternion.setFromUnitVectors(axis, direction);
      beamRef.current.scale.setScalar(0.84 + intensity * 0.16);
    }
    if (beamMaterialRef.current) beamMaterialRef.current.opacity = intensity * 0.12;
    if (lampMaterialRef.current) lampMaterialRef.current.opacity = intensity;
  });

  const distance = origin.distanceTo(destination);
  return (
    <group>
      <group ref={fixtureRef} position={position}>
        <mesh>
          <cylinderGeometry args={[0.2, 0.25, 0.46, 20]} />
          <meshStandardMaterial color="#171615" metalness={0.75} roughness={0.34} />
        </mesh>
        <mesh position={[0, -0.24, 0]}>
          <circleGeometry args={[0.17, 24]} />
          <meshBasicMaterial
            ref={lampMaterialRef}
            color={color}
            transparent
            opacity={0}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0.25, 0.26, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.035, 0.035, 0.46, 10]} />
          <meshStandardMaterial color="#24211b" metalness={0.8} roughness={0.4} />
        </mesh>
      </group>
      <spotLight
        ref={lightRef}
        position={position}
        color={color}
        intensity={0}
        distance={9.5}
        angle={0.34}
        penumbra={0.9}
        decay={2}
      />
      <object3D ref={targetRef} position={targetPosition} />
      <group ref={beamRef} position={position}>
        <mesh>
          <coneGeometry args={[Math.tan(0.22) * distance, distance, 24, 1, true]} />
          <meshBasicMaterial
            ref={beamMaterialRef}
            color={color}
            transparent
            opacity={0}
            side={2}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );
}

export default function SpotlightRig({ state }: { state: SceneState }) {
  return (
    <group>
      {fixtures.map((fixture) => (
        <StudioSpotlight key={fixture.index} {...fixture} state={state} />
      ))}
    </group>
  );
}
