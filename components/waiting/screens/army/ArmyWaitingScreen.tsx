"use client";

import Image from "next/image";
import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, Color, Points } from "three";
import FraudesMark from "../../FraudesMark";
import WaitingChronometer from "../../sequence/WaitingChronometer";
import type { WaitingScreenProps } from "../../sequence/types";

const AMBER = new Color("#d69a58");
const ASH = new Color("#9b9b8a");

function TrenchDust() {
  const pointsRef = useRef<Points>(null);
  const geometry = useMemo(() => {
    const count = 180;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let index = 0; index < count; index += 1) {
      const seed = index + 1;
      const angle = seed * 2.399963;
      const radius = 2 + ((seed * 43) % 100) / 100 * 16.5;
      positions[index * 3] = Math.cos(angle) * radius;
      positions[index * 3 + 1] = -9 + ((seed * 61) % 100) / 100 * 18;
      positions[index * 3 + 2] = -8 + ((seed * 29) % 100) / 100 * 16;
      const color = index % 5 === 0 ? AMBER : ASH;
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
      const seed = index + 1;
      const base = -9 + ((seed * 61) % 100) / 100 * 18;
      const angle = seed * 2.399963;
      const radius = 2 + ((seed * 43) % 100) / 100 * 16.5;
      positions.setY(index, ((base + Math.sin(time * 0.18 + seed) * 0.48 + 9) % 18 + 18) % 18 - 9);
      positions.setX(index, Math.cos(angle) * radius + Math.sin(time * 0.11 + seed * 0.7) * 0.45);
    }
    positions.needsUpdate = true;
    if (pointsRef.current) pointsRef.current.rotation.z = Math.sin(time * 0.035) * 0.012;
  });

  return (
    <points ref={pointsRef} geometry={geometry}>
      <pointsMaterial size={0.038} vertexColors transparent opacity={0.54} sizeAttenuation depthWrite={false} />
    </points>
  );
}

function ArmyAtmosphere() {
  return (
    <div className="army-screen__atmosphere" aria-hidden="true">
      <div className="army-screen__scene">
        <Canvas dpr={[1, 1.25]} camera={{ position: [0, 0, 26], fov: 48, near: 0.1, far: 70 }} gl={{ alpha: true, antialias: false, powerPreference: "low-power" }}>
          <TrenchDust />
        </Canvas>
      </div>
      <div className="army-screen__fog">
        <span />
        <span />
        <span />
      </div>
      <div className="army-screen__beams">
        <span className="army-screen__beam army-screen__beam--left" />
        <span className="army-screen__beam army-screen__beam--right" />
      </div>
    </div>
  );
}

export default function ArmyWaitingScreen({ logoSrc, remainingSeconds }: WaitingScreenProps) {
  return (
    <main className="army-screen" aria-label="Fraudes — front militaire">
      <Image
        className="army-screen__backdrop"
        src="/images/army-ops-trench-background.png"
        alt=""
        fill
        priority
        unoptimized
        sizes="100vw"
        aria-hidden="true"
      />
      <ArmyAtmosphere />
      <div className="army-screen__grade" aria-hidden="true" />

      <header className="army-screen__topline" aria-hidden="true">
        <span>FRAUDES / FIELD ARCHIVE</span>
        <span>FRONT 02&nbsp; · &nbsp;SIGNAL LOW</span>
      </header>

      <section className="army-screen__lockup" aria-label="Fraudes — Opération Frontline">
        <FraudesMark src={logoSrc ?? "/images/fraudes-logo.png"} variant="army" className="army-screen__logo" />
        <p className="army-screen__designation">EASTERN FRONT&nbsp; / &nbsp;FIELD TRANSMISSION</p>
        <div className="army-screen__timer">
          <span>TIME TO DEPLOYMENT</span>
          <WaitingChronometer remainingSeconds={remainingSeconds} />
        </div>
        <h1>HOLD THE LINE</h1>
      </section>

      <footer className="army-screen__footer" aria-hidden="true">
        <span>NO SIGNAL&nbsp; · &nbsp;NO RETREAT</span>
        <span>FRAUDES TACTICAL DIVISION</span>
      </footer>
    </main>
  );
}
