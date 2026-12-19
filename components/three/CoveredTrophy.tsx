"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial } from "three";
import type { SceneState } from "./scene-state";

/** A lightweight draped-cloth placeholder. Replace this component with a GLTF model when available. */
function createDrapeGeometry() {
  const radialSegments = 64;
  const verticalSegments = 30;
  const positions: number[] = [];
  const indices: number[] = [];
  const profile = [
    [0.04, 1.95], [0.12, 2.0], [0.34, 1.67], [0.55, 1.3],
    [0.85, 1.18], [1.18, 1.5], [1.55, 1.82], [1.88, 1.62],
    [2.22, 1.28], [2.55, 1.44], [2.9, 1.08], [3.25, 0.72], [3.42, 0.08],
  ];
  const radiusAt = (y: number) => {
    const index = profile.findIndex(([py]) => py >= y);
    if (index <= 0) return profile[0][1];
    const [y0, r0] = profile[index - 1];
    const [y1, r1] = profile[index];
    const t = (y - y0) / (y1 - y0);
    const eased = t * t * (3 - 2 * t);
    return r0 + (r1 - r0) * eased;
  };

  for (let row = 0; row <= verticalSegments; row += 1) {
    const v = row / verticalSegments;
    const y = v * 3.42;
    const baseRadius = radiusAt(v * 3.42);
    for (let column = 0; column <= radialSegments; column += 1) {
      const angle = (column / radialSegments) * Math.PI * 2;
      const folds = Math.sin(angle * 11 + v * 2.2) * 0.1 + Math.sin(angle * 7 - v * 4) * 0.055;
      const hemWave = v < 0.08 ? Math.sin(angle * 6) * 0.14 * (1 - v / 0.08) : 0;
      const r = baseRadius + folds * (0.45 + v * 0.55) + hemWave;
      positions.push(Math.cos(angle) * r, y, Math.sin(angle) * r * 0.76);
      if (row < verticalSegments && column < radialSegments) {
        const a = row * (radialSegments + 1) + column;
        const b = a + radialSegments + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(positions), 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export default function CoveredTrophy({ state }: { state: SceneState }) {
  const clothRef = useRef<Mesh>(null);
  const materialRef = useRef<MeshStandardMaterial>(null);
  const geometry = useMemo(createDrapeGeometry, []);

  useFrame(() => {
    const reveal = state.reveal.value;
    if (materialRef.current) materialRef.current.opacity = reveal;
    if (clothRef.current) {
      clothRef.current.visible = reveal > 0.001;
      clothRef.current.position.y = 0.04 - (1 - reveal) * 0.2;
    }
  });

  return (
    <group position={[0, 0.27, -0.45]}>
      <mesh ref={clothRef} geometry={geometry}>
        <meshStandardMaterial
          ref={materialRef}
          color="#302a1d"
          metalness={0.32}
          roughness={0.44}
          side={2}
          transparent
          opacity={0}
        />
      </mesh>
    </group>
  );
}
