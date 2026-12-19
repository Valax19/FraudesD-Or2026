"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import { Color, Group, MeshStandardMaterial, PerspectiveCamera, PointLight } from "three";
import gsap from "gsap";
import CoveredTrophy from "./CoveredTrophy";
import SceneLighting from "./SceneLighting";
import Silhouette from "./Silhouette";
import SpotlightRig from "./SpotlightRig";
import { initialSceneState, type SceneState } from "./scene-state";

function CameraAnimation({ state }: { state: SceneState }) {
  const { camera, size, invalidate, pointer } = useThree();

  useEffect(() => {
    if (camera instanceof PerspectiveCamera) {
      camera.fov = size.width < 650 ? 48 : 42;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width]);

  useEffect(() => {
    const timeline = gsap.timeline({
      defaults: { ease: "power2.inOut" },
      onUpdate: invalidate,
    });

    state.lights.forEach((_, index) => {
      timeline.to(state.lights, { [index]: 1, duration: 1.25 }, 0.5 + index * 0.52);
    });
    timeline.to(state.reveal, { value: 1, duration: 8.5, ease: "power2.out" }, 2.15);
    timeline.to(state.camera, { value: 1, duration: 11.4, ease: "power2.inOut" }, 3.1);
    timeline.to(state.title, { value: 1, duration: 2.1, ease: "power2.out" }, 14.6);

    return () => {
      timeline.kill();
    };
  }, [invalidate, state]);

  useFrame(() => {
    const progress = state.camera.value;
    camera.position.set(pointer.x * 0.16, 2.12 + progress * 0.12 + pointer.y * 0.08, 7 + progress * 5.8);
    camera.lookAt(pointer.x * 0.12, 1.75 + pointer.y * 0.04, -1.4);
  });

  return null;
}

function SceneTitle({ state }: { state: SceneState }) {
  const titleRef = useRef<Group>(null);
  const materialRef = useRef<MeshStandardMaterial>(null);
  const glowRef = useRef<PointLight>(null);

  useFrame(() => {
    if (titleRef.current) {
      titleRef.current.visible = state.title.value > 0.001;
      titleRef.current.position.y = 4.12 + Math.sin(state.title.value * Math.PI) * 0.04;
      titleRef.current.scale.setScalar(0.98 + state.title.value * 0.02);
      if (materialRef.current) {
        materialRef.current.opacity = state.title.value;
      }
      if (glowRef.current) glowRef.current.intensity = state.title.value * 2.4;
    }
  });

  return (
    <group ref={titleRef} position={[0, 4.12, -2.35]} visible={false}>
      <pointLight ref={glowRef} color="#d5a849" intensity={0} distance={3.5} decay={2} />
      <Text fontSize={0.43} letterSpacing={0.015} anchorX="center" anchorY="middle">
        Une nouvelle ère approche...
        <meshStandardMaterial
          ref={materialRef}
          color="#c2a052"
          emissive="#38270a"
          emissiveIntensity={0.7}
          metalness={0.8}
          roughness={0.24}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </Text>
    </group>
  );
}

export default function WaitingScene() {
  const stateRef = useRef<SceneState>(initialSceneState());
  const state = stateRef.current;

  return (
    <>
      <fog attach="fog" args={[new Color("#050505"), 13, 29]} />
      <SceneLighting />
      <CameraAnimation state={state} />
      <SpotlightRig state={state} />
      <group position={[0, 0, -2.3]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.08, 0]} receiveShadow>
          <planeGeometry args={[80, 80]} />
          <meshStandardMaterial color="#080808" roughness={0.78} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[2.65, 3.05, 0.22, 64]} />
          <meshStandardMaterial color="#11100d" metalness={0.72} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0.27, 0]}>
          <cylinderGeometry args={[2.44, 2.62, 0.09, 64]} />
          <meshStandardMaterial color="#17130b" metalness={0.8} roughness={0.22} />
        </mesh>
        <CoveredTrophy state={state} />
        <Silhouette state={state} />
      </group>
      <SceneTitle state={state} />
    </>
  );
}
