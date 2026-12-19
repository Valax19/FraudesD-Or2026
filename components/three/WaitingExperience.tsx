"use client";

import { Canvas } from "@react-three/fiber";
import { Suspense, useMemo } from "react";
import WaitingScene from "./WaitingScene";

export default function WaitingExperience() {
  const dpr = useMemo(() => [1, 1.5] as [number, number], []);

  return (
    <main className="waiting-page" aria-label="Les Fraudes d’Or 2026">
      <Canvas
        frameloop="demand"
        dpr={dpr}
        camera={{ position: [0, 2.1, 7], fov: 42, near: 0.1, far: 80 }}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        fallback={<div className="scene-fallback">Une nouvelle ère approche...</div>}
      >
        <color attach="background" args={["#030303"]} />
        <Suspense fallback={null}>
          <WaitingScene />
        </Suspense>
      </Canvas>
      <p className="sr-only">Une nouvelle ère approche...</p>
    </main>
  );
}
