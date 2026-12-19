"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Group, MeshStandardMaterial } from "three";
import type { SceneState } from "./scene-state";

export default function Silhouette({ state }: { state: SceneState }) {
  const personRef = useRef<Group>(null);
  const materialRef = useRef<MeshStandardMaterial>(null);

  useFrame(({ clock }) => {
    const reveal = state.reveal.value;
    if (materialRef.current) materialRef.current.emissiveIntensity = 0.025 + reveal * 0.025;
    if (personRef.current) {
      personRef.current.visible = reveal > 0.001;
      personRef.current.position.y = Math.sin(clock.elapsedTime * 0.55) * 0.012;
    }
  });

  return (
    <group ref={personRef} position={[1.3, 0, 0.95]} rotation={[0, -0.22, 0]}>
      <mesh position={[0, 1.52, 0]}>
        <sphereGeometry args={[0.24, 24, 24]} />
        <meshStandardMaterial ref={materialRef} color="#090909" roughness={0.92} emissive="#57400e" />
      </mesh>
      <mesh position={[0, 0.98, 0]}>
        <capsuleGeometry args={[0.34, 0.75, 6, 12]} />
        <meshStandardMaterial color="#070707" roughness={0.9} />
      </mesh>
      <mesh position={[-0.38, 0.98, 0]} rotation={[0, 0, -0.12]}>
        <capsuleGeometry args={[0.1, 0.62, 5, 8]} />
        <meshStandardMaterial color="#080808" roughness={0.94} />
      </mesh>
      <mesh position={[0.38, 0.98, 0]} rotation={[0, 0, 0.12]}>
        <capsuleGeometry args={[0.1, 0.62, 5, 8]} />
        <meshStandardMaterial color="#080808" roughness={0.94} />
      </mesh>
      <mesh position={[-0.17, 0.28, 0]} rotation={[0.02, 0, -0.025]}>
        <capsuleGeometry args={[0.13, 0.58, 5, 8]} />
        <meshStandardMaterial color="#060606" roughness={0.95} />
      </mesh>
      <mesh position={[0.17, 0.28, 0]} rotation={[-0.02, 0, 0.025]}>
        <capsuleGeometry args={[0.13, 0.58, 5, 8]} />
        <meshStandardMaterial color="#060606" roughness={0.95} />
      </mesh>
    </group>
  );
}
