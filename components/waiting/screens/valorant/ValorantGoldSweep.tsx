"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  CanvasTexture,
  LinearFilter,
  NoColorSpace,
  Vector2,
  Vector3,
  Vector4,
} from "three";
import { VALORANT_EFFECTS } from "./effects-config";

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = `
  uniform sampler2D uGoldMask;
  uniform vec2 uResolution;
  uniform vec2 uTextureSize;
  uniform float uTime;
  uniform vec4 uSweeps[2];
  uniform vec3 uPulses[3];
  uniform vec4 uBeam;
  uniform vec4 uAwakening;
  varying vec2 vUv;

  vec2 coverUv(vec2 uv) {
    float screenAspect = uResolution.x / max(uResolution.y, 1.0);
    float imageAspect = uTextureSize.x / max(uTextureSize.y, 1.0);
    if (screenAspect > imageAspect) {
      uv.y = (uv.y - 0.5) * (imageAspect / screenAspect) + 0.5;
    } else {
      uv.x = (uv.x - 0.5) * (screenAspect / imageAspect) + 0.5;
    }
    return uv;
  }

  vec2 pathAt(float progress, float path) {
    if (path < 0.5) return vec2(0.10 + 0.42 * progress, 0.02 + 0.74 * progress);
    if (path < 1.5) return vec2(0.90 - 0.42 * progress, 0.02 + 0.74 * progress);
    if (path < 2.5) return vec2(0.01 + 0.30 * progress, 0.80 - 0.20 * sin(3.14159 * progress));
    if (path < 3.5) return vec2(0.99 - 0.30 * progress, 0.80 - 0.20 * sin(3.14159 * progress));
    if (path < 4.5) return vec2(0.10 + 0.015 * sin(progress * 6.28318), 0.12 + 0.42 * progress);
    return vec2(0.90 - 0.015 * sin(progress * 6.28318), 0.12 + 0.42 * progress);
  }

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(cell);
    float b = hash(cell + vec2(1.0, 0.0));
    float c = hash(cell + vec2(0.0, 1.0));
    float d = hash(cell + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float crystalFlow(vec2 uv, vec2 start, vec2 end, float progress, float width, float aspect) {
    vec2 axis = end - start;
    float along = dot(uv - start, axis) / max(dot(axis, axis), 0.0001);
    float across = length((uv - (start + axis * clamp(along, 0.0, 1.0))) * vec2(aspect, 1.0));
    float front = exp(-pow((along - progress) / 0.055, 2.0));
    float wake = smoothstep(progress - 0.18, progress - 0.02, along)
      * (1.0 - smoothstep(progress + 0.015, progress + 0.10, along));
    float shape = exp(-pow(across / width, 2.0));
    return (front + wake * 0.42) * shape * step(0.0, along) * step(along, 1.0);
  }

  void main() {
    vec2 sampleUv = coverUv(vUv);
    vec2 screenUv = vec2(vUv.x, 1.0 - vUv.y);
    vec4 masks = texture2D(uGoldMask, sampleUv);
    float goldMask = masks.r;
    float floorMask = masks.g;
    float smokeMask = masks.b;
    vec2 texel = 1.0 / uTextureSize;
    float maskLeft = texture2D(uGoldMask, sampleUv - vec2(texel.x, 0.0)).r;
    float maskRight = texture2D(uGoldMask, sampleUv + vec2(texel.x, 0.0)).r;
    float maskDown = texture2D(uGoldMask, sampleUv - vec2(0.0, texel.y)).r;
    float maskUp = texture2D(uGoldMask, sampleUv + vec2(0.0, texel.y)).r;
    float goldEdge = smoothstep(0.045, 0.36, length(vec2(maskRight - maskLeft, maskUp - maskDown)));
    float aspect = uResolution.x / max(uResolution.y, 1.0);

    float breathing = 0.95 + 0.05 * sin(uTime * 0.28 + screenUv.x * 4.2 + screenUv.y * 2.4);
    // Add a visible but localized gold response; the wallpaper remains a
    // separate, untouched CSS image beneath this screen-composited canvas.
    vec3 glow = vec3(1.0, 0.58, 0.18) * goldMask * breathing * ${VALORANT_EFFECTS.intensity.baseGold.toFixed(2)};

    for (int i = 0; i < 2; i++) {
      vec4 sweepState = uSweeps[i];
      float progress = sweepState.x;
      vec2 point = pathAt(progress, sweepState.y);
      vec2 nextPoint = pathAt(min(progress + 0.006, 1.0), sweepState.y);
      vec2 direction = normalize((nextPoint - point) * vec2(aspect, 1.0) + vec2(0.0001));
      vec2 normal = vec2(-direction.y, direction.x);
      vec2 delta = (screenUv - point) * vec2(aspect, 1.0);
      float along = dot(delta, direction);
      float across = dot(delta, normal);
      float capsule = exp(-pow(along / 0.15, 2.0) - pow(across / 0.012, 2.0));
      float halo = exp(-pow(along / 0.24, 2.0) - pow(across / 0.043, 2.0));
      float envelope = sin(progress * 3.14159) * sweepState.w;
      float movingLight = envelope * sweepState.z;
      float surface = goldMask * 0.48 + goldEdge * 0.9;
      glow += vec3(1.0, 0.53, 0.13) * halo * surface * movingLight * ${VALORANT_EFFECTS.intensity.sweepHalo.toFixed(2)};
      glow += vec3(1.0, 0.88, 0.58) * capsule * surface * movingLight * ${VALORANT_EFFECTS.intensity.sweepCore.toFixed(2)};
      glow += vec3(1.0, 0.78, 0.38) * goldEdge * capsule * movingLight * ${VALORANT_EFFECTS.intensity.sweepEdge.toFixed(2)};
    }

    for (int i = 0; i < 3; i++) {
      vec3 pulseState = uPulses[i];
      float pulseAge = uTime - pulseState.z;
      float pulseActive = step(0.0, pulseAge) * step(pulseAge, 3.2);
      vec2 pulseDelta = (screenUv - pulseState.xy) * vec2(aspect, 1.0);
      float pulseDistance = length(pulseDelta);
      float pulseRadius = 0.018 + pulseAge * 0.14;
      float wave = exp(-pow((pulseDistance - pulseRadius) / 0.014, 2.0)) * exp(-pulseAge * 0.72);
      float core = exp(-pow(pulseDistance / 0.021, 2.0)) * exp(-pulseAge * 1.25);
      float pulseSurface = goldMask * 0.48 + goldEdge * 0.9;
      glow += vec3(1.0, 0.58, 0.19) * (wave * ${VALORANT_EFFECTS.intensity.pulse.toFixed(2)} + core * ${VALORANT_EFFECTS.intensity.pulseCore.toFixed(2)}) * pulseSurface * pulseActive;
      glow += vec3(1.0, 0.91, 0.65) * wave * goldEdge * pulseActive * ${VALORANT_EFFECTS.intensity.pulseEdge.toFixed(2)};
    }

    float awakeningProgress = (uTime - uAwakening.x) / max(uAwakening.y, 0.001);
    float awakeningActive = step(0.0, awakeningProgress) * step(awakeningProgress, 1.0);
    float awakeningEnvelope = smoothstep(0.0, 0.12, awakeningProgress)
      * (1.0 - smoothstep(0.82, 1.0, awakeningProgress))
      * awakeningActive * uAwakening.z;
    float crystalStart = mix(0.045, 0.085, uAwakening.w);
    float crystalProgress = clamp((awakeningProgress - crystalStart) / 0.44, 0.0, 1.0);
    float leftCrystal = crystalFlow(screenUv, vec2(0.14, 0.02), vec2(0.50, 0.74), crystalProgress, 0.024, aspect);
    float rightCrystal = crystalFlow(screenUv, vec2(0.86, 0.02), vec2(0.50, 0.74), crystalProgress, 0.024, aspect);
    float crystalWake = max(leftCrystal, rightCrystal);

    float sideStart = mix(0.38, 0.46, uAwakening.w);
    float sideProgress = clamp((awakeningProgress - sideStart) / 0.28, 0.0, 1.0);
    float sideLeft = crystalFlow(screenUv, vec2(0.075, 0.54), vec2(0.09, 0.18), sideProgress, 0.018, aspect);
    float sideRight = crystalFlow(screenUv, vec2(0.925, 0.54), vec2(0.91, 0.18), sideProgress, 0.018, aspect);
    float sideWake = max(sideLeft, sideRight) * step(sideStart, awakeningProgress);

    float floorStart = mix(0.60, 0.68, uAwakening.w);
    float floorProgress = clamp((awakeningProgress - floorStart) / 0.32, 0.0, 1.0);
    float floorFront = exp(-pow((screenUv.y - (0.79 + floorProgress * 0.19)) / 0.018, 2.0));
    float floorLanes = 0.55 + 0.45 * smoothstep(0.12, 0.9, abs(screenUv.x - 0.5));
    float floorWake = floorFront * floorLanes * floorMask * step(floorStart, awakeningProgress);

    float ignition = exp(-pow((screenUv.x - 0.5) / 0.09, 2.0) - pow((screenUv.y - 0.73) / 0.045, 2.0));
    float activation = crystalWake * (goldMask * 0.32 + goldEdge * 0.95)
      + sideWake * (goldMask * 0.36 + goldEdge * 0.82);
    glow += vec3(1.0, 0.50, 0.10) * activation * awakeningEnvelope * ${VALORANT_EFFECTS.intensity.awakening.toFixed(2)};
    glow += vec3(1.0, 0.88, 0.58) * crystalWake * (goldMask * 0.42 + goldEdge * 1.1) * awakeningEnvelope * ${VALORANT_EFFECTS.intensity.awakeningCore.toFixed(2)};
    // The central ignition is also clipped to the wallpaper's gold details;
    // it can no longer lay a bright patch over unrelated architecture.
    glow += vec3(1.0, 0.66, 0.24) * ignition * (goldMask * 0.7 + goldEdge * 0.3) * awakeningEnvelope * ${VALORANT_EFFECTS.intensity.ignition.toFixed(2)};
    glow += vec3(1.0, 0.54, 0.16) * floorWake * awakeningEnvelope * ${VALORANT_EFFECTS.intensity.floor.toFixed(2)};

    float awakeningPeak = exp(-pow((awakeningProgress - 0.72) / 0.12, 2.0)) * awakeningActive * uAwakening.z;
    float floorReflection = exp(-pow((screenUv.y - 0.86) / 0.11, 2.0)) * floorMask;
    glow += vec3(1.0, 0.48, 0.11) * floorReflection * awakeningPeak * ${VALORANT_EFFECTS.intensity.floorReflection.toFixed(2)};

    float beamProgress = (uTime - uBeam.x) / max(uBeam.y, 0.001);
    float beamActive = step(0.0, beamProgress) * step(beamProgress, 1.0);
    float beamDirection = step(0.5, uBeam.z);
    float beamXForward = mix(-0.2, 1.2, beamProgress);
    float beamXReverse = mix(1.2, -0.2, beamProgress);
    float beamX = mix(beamXForward, beamXReverse, beamDirection);
    float beamY = 0.66 + 0.14 * beamProgress + 0.018 * sin(beamProgress * 3.14159);
    float beamSlope = mix(0.12, -0.12, beamDirection);
    float beamDistance = screenUv.y - beamY - beamSlope * (screenUv.x - 0.5);
    float beamCore = exp(-pow(beamDistance / 0.013, 2.0));
    float beamHalo = exp(-pow(beamDistance / 0.052, 2.0));
    float beamFocus = exp(-pow((screenUv.x - beamX) / 0.72, 4.0));
    float beamEnvelope = sin(beamProgress * 3.14159) * beamActive * uBeam.w;
    float beamSurface = max(max(goldMask * 0.24 + goldEdge * 0.36, smokeMask * 0.12), floorMask * 0.08);
    glow += vec3(1.0, 0.57, 0.24) * beamHalo * (0.24 + 0.76 * beamFocus) * beamEnvelope * beamSurface * ${VALORANT_EFFECTS.intensity.beamHalo.toFixed(2)};
    glow += vec3(1.0, 0.91, 0.65) * beamCore * beamFocus * beamEnvelope * beamSurface * ${VALORANT_EFFECTS.intensity.beamCore.toFixed(2)};

    float smokeTime = uTime * ${VALORANT_EFFECTS.smoke.movementSpeed.toFixed(2)};
    vec2 smokeFlow = screenUv * vec2(4.0, 7.0) + vec2(smokeTime * ${VALORANT_EFFECTS.smoke.driftX.toFixed(2)}, -smokeTime * ${VALORANT_EFFECTS.smoke.driftY.toFixed(2)});
    float smokeNoise = mix(noise(smokeFlow), noise(smokeFlow * 1.9 - vec2(smokeTime * 0.018, smokeTime * 0.012)), 0.32);
    float sideClouds = exp(-pow((abs(screenUv.x - 0.5) - 0.34) / 0.22, 2.0));
    float baseClouds = exp(-pow((screenUv.y - 0.73) / 0.17, 2.0));
    float smoke = sideClouds * baseClouds * smoothstep(0.32, 0.78, smokeNoise) * smokeMask;
    smoke += exp(-pow((screenUv.y - 0.88) / 0.12, 2.0)) * smokeNoise * smokeMask * 0.08;
    glow += vec3(1.0, 0.47, 0.16) * smoke * (${VALORANT_EFFECTS.intensity.smoke.toFixed(2)} + awakeningPeak * ${VALORANT_EFFECTS.intensity.smokeAwakening.toFixed(2)})
      * ${VALORANT_EFFECTS.smoke.enabled ? "1.0" : "0.0"};

    vec2 cell = floor(screenUv * vec2(250.0, 145.0));
    float seed = hash(cell);
    float twinkle = step(0.994, seed)
      * pow(max(0.0, sin(uTime * (0.46 + seed * 0.5) + seed * 43.0)), 18.0)
      * goldMask;
    glow += vec3(0.22, 0.12, 0.035) * twinkle * ${VALORANT_EFFECTS.intensity.twinkle.toFixed(2)};
    glow *= ${VALORANT_EFFECTS.intensity.overlayOpacity.toFixed(2)};

    // This canvas is alpha-enabled and CSS screen-composited over the original
    // wallpaper, so its black pixels are neutral and no background pixels are replaced.
    gl_FragColor = vec4(glow, 1.0);
    #include <colorspace_fragment>
  }
`;

type SweepClock = {
  active: boolean;
  startedAt: number;
  duration: number;
  nextAt: number;
  path: number;
  lastPath: number;
  strength: number;
};

type AwakeningClock = {
  active: boolean;
  startedAt: number;
  duration: number;
  nextAt: number;
  strength: number;
  variant: number;
};

const PULSE_ZONES = [
  [0.11, 0.13], [0.2, 0.25], [0.24, 0.42], [0.13, 0.56], [0.18, 0.71],
  [0.89, 0.13], [0.8, 0.25], [0.76, 0.42], [0.87, 0.56], [0.82, 0.71],
  [0.33, 0.82], [0.67, 0.82], [0.16, 0.91], [0.84, 0.91],
] as const;

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

const dustVertexShader = `
  uniform float uTime;
  uniform vec2 uPointer;
  uniform vec4 uAwakening;
  attribute float aSize;
  attribute float aAlpha;
  attribute float aPhase;
  attribute float aDepth;
  attribute float aSpeed;
  varying float vAlpha;
  void main() {
    float y = mod(position.y + 1.0 + uTime * aSpeed, 2.0) - 1.0;
    float drift = sin(uTime * ${VALORANT_EFFECTS.dust.drift.toFixed(2)} + aPhase) * 0.012;
    vec2 point = vec2(position.x + drift, y);
    point += uPointer * (0.004 + aDepth * 0.009);
    float pulse = 0.76 + 0.24 * sin(uTime * (0.34 + aDepth * 0.24) + aPhase);
    float eventProgress = (uTime - uAwakening.x) / max(uAwakening.y, 0.001);
    float event = step(0.0, eventProgress) * step(eventProgress, 1.0)
      * sin(eventProgress * 3.14159) * uAwakening.z;
    gl_Position = vec4(point, 0.0, 1.0);
    gl_PointSize = aSize * (0.72 + aDepth * 0.36) * pulse;
    vAlpha = aAlpha * pulse * (1.0 + event * 0.22) * ${VALORANT_EFFECTS.intensity.dustOpacity.toFixed(2)};
  }
`;

const dustFragmentShader = `
  varying float vAlpha;
  void main() {
    float radius = length(gl_PointCoord - vec2(0.5));
    float softDot = 1.0 - smoothstep(0.12, 0.5, radius);
    float core = 1.0 - smoothstep(0.0, 0.16, radius);
    vec3 gold = mix(vec3(0.72, 0.39, 0.10), vec3(1.0, 0.84, 0.49), core);
    float alpha = softDot * vAlpha;
    gl_FragColor = vec4(gold, alpha);
    #include <colorspace_fragment>
  }
`;

type AtmosphereRefs = {
  pointer: { current: Vector2 };
  time: { value: number };
  awakening: { value: Vector4 };
};

function AtmosphereField({ pointer, time, awakening }: AtmosphereRefs) {
  const pointCount = VALORANT_EFFECTS.quality.dustCount;
  const offset = useMemo(() => ({ value: new Vector2() }), []);
  const dustGeometry = useMemo(() => {
    const geometry = new BufferGeometry();
    const positions = new Float32Array(pointCount * 3);
    const sizes = new Float32Array(pointCount);
    const alphas = new Float32Array(pointCount);
    const phases = new Float32Array(pointCount);
    const depths = new Float32Array(pointCount);
    const speeds = new Float32Array(pointCount);

    for (let index = 0; index < pointCount; index += 1) {
      positions[index * 3] = randomBetween(-1.04, 1.04);
      positions[index * 3 + 1] = randomBetween(-1, 1);
      positions[index * 3 + 2] = 0;
      sizes[index] = randomBetween(1.5, 3.6);
      alphas[index] = randomBetween(0.24, 0.52);
      phases[index] = randomBetween(0, Math.PI * 2);
      depths[index] = randomBetween(0.08, 1);
      speeds[index] = randomBetween(...VALORANT_EFFECTS.dust.riseSpeed);
    }

    geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
    geometry.setAttribute("aSize", new Float32BufferAttribute(sizes, 1));
    geometry.setAttribute("aAlpha", new Float32BufferAttribute(alphas, 1));
    geometry.setAttribute("aPhase", new Float32BufferAttribute(phases, 1));
    geometry.setAttribute("aDepth", new Float32BufferAttribute(depths, 1));
    geometry.setAttribute("aSpeed", new Float32BufferAttribute(speeds, 1));
    return geometry;
  }, []);

  const dustUniforms = useMemo(() => ({
    uTime: time,
    uPointer: offset,
    uAwakening: awakening,
  }), [awakening, offset, time]);

  useFrame((_, delta) => {
    offset.value.lerp(pointer.current, 1 - Math.exp(-delta * 2.2));
  });

  return (
    <>
      {VALORANT_EFFECTS.dust.enabled && <points geometry={dustGeometry} frustumCulled={false} renderOrder={2}>
        <shaderMaterial
          vertexShader={dustVertexShader}
          fragmentShader={dustFragmentShader}
          uniforms={dustUniforms}
          transparent
          blending={AdditiveBlending}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </points>}
    </>
  );
}

function makeGoldMaskTexture(image: HTMLImageElement) {
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = image.naturalWidth;
  maskCanvas.height = image.naturalHeight;
  const context = maskCanvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;

  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
  const pixels = imageData.data;
  for (let index = 0; index < pixels.length; index += 4) {
    const red = pixels[index];
    const green = pixels[index + 1];
    const blue = pixels[index + 2];
    const pixelIndex = index / 4;
    const x = (pixelIndex % maskCanvas.width) / maskCanvas.width;
    const y = Math.floor(pixelIndex / maskCanvas.width) / maskCanvas.height;
    const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
    const warmColor = Math.max(0, Math.min(1, (red - blue - 12) / 82));
    const goldHue = Math.max(0, Math.min(1, (red - green + 4) / 58));
    const brightness = Math.max(0, Math.min(1, (luminance - 20) / 110));
    const brightGold = luminance > 175 && red - blue > 22 && red >= green - 7 && green >= blue - 18 ? 0.32 : 0;
    const mask = Math.max(warmColor * goldHue * brightness, brightGold);
    const floorBand = Math.max(0, Math.min(1, (y - 0.785) / 0.035))
      * Math.max(0, Math.min(1, (0.985 - y) / 0.055));
    const metallicFloor = Math.max(0, Math.min(1, (luminance - 38) / 170));
    const leftSmoke = Math.max(0, 1 - Math.abs(x - 0.17) / 0.24);
    const rightSmoke = Math.max(0, 1 - Math.abs(x - 0.83) / 0.24);
    const smokeBand = Math.max(0, Math.min(1, (y - 0.50) / 0.13))
      * Math.max(0, Math.min(1, (0.89 - y) / 0.16));
    pixels[index] = Math.round(Math.max(0, Math.min(0.86, mask)) * 255);
    pixels[index + 1] = Math.round(floorBand * metallicFloor * (0.12 + mask * 0.88) * 255);
    pixels[index + 2] = Math.round(Math.max(leftSmoke, rightSmoke) * smokeBand * metallicFloor * 255);
    pixels[index + 3] = 255;
  }
  context.putImageData(imageData, 0, 0);

  const texture = new CanvasTexture(maskCanvas);
  texture.colorSpace = NoColorSpace;
  texture.minFilter = LinearFilter;
  texture.magFilter = LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

function GoldSweepShader({ image }: { image: HTMLImageElement }) {
  const { size, gl } = useThree();
  const [mask, setMask] = useState<CanvasTexture | null>(null);
  const reducedMotion = useRef(false);
  const elapsed = useRef(0);
  const pointer = useRef(new Vector2());
  const awakening = useRef<AwakeningClock>({
    active: false,
    startedAt: 0,
    duration: 15,
    nextAt: randomBetween(...VALORANT_EFFECTS.awakening.firstDelay),
    strength: 0.9,
    variant: Math.random(),
  });
  const sweeps = useRef<SweepClock[]>([
    { active: false, startedAt: 0, duration: 6.5, nextAt: VALORANT_EFFECTS.sweeps.firstDelays[0], path: 0, lastPath: -1, strength: 0.88 },
    { active: false, startedAt: 0, duration: 7.5, nextAt: VALORANT_EFFECTS.sweeps.firstDelays[1], path: 3, lastPath: -1, strength: 0.72 },
  ]);
  const pulseClock = useRef<{ nextAt: number; slot: number }>({ nextAt: VALORANT_EFFECTS.pulses.firstDelay, slot: 0 });
  const beamClock = useRef<{
    active: boolean;
    startedAt: number;
    duration: number;
    nextAt: number;
    direction: number;
    strength: number;
  }>({ active: false, startedAt: 0, duration: 12, nextAt: VALORANT_EFFECTS.beam.firstDelay, direction: 0, strength: 0.5 });

  const uniforms = useMemo(() => ({
    uGoldMask: { value: mask },
    uResolution: { value: new Vector2(size.width, size.height) },
    uTextureSize: { value: new Vector2(image.naturalWidth, image.naturalHeight) },
    uTime: { value: 0 },
    uSweeps: { value: [new Vector4(), new Vector4()] },
    uPulses: { value: [new Vector3(0, 0, -100), new Vector3(0, 0, -100), new Vector3(0, 0, -100)] },
    uBeam: { value: new Vector4(-100, 12, 0, 0) },
    uAwakening: { value: new Vector4(-100, 15, 0, 0) },
  }), [image.naturalHeight, image.naturalWidth, mask, size.height, size.width]);

  useEffect(() => {
    const texture = makeGoldMaskTexture(image);
    setMask(texture);
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotion.current = media.matches;
    const updatePreference = (event: MediaQueryListEvent) => {
      reducedMotion.current = event.matches;
      if (event.matches) pointer.current.set(0, 0);
    };
    const updatePointer = (event: PointerEvent) => {
      if (!VALORANT_EFFECTS.quality.parallax || reducedMotion.current || event.pointerType !== "mouse") return;
      pointer.current.set(
        Math.max(-1, Math.min(1, (event.clientX / window.innerWidth) * 2 - 1)),
        Math.max(-1, Math.min(1, 1 - (event.clientY / window.innerHeight) * 2)),
      );
    };
    const resetPointer = (event: PointerEvent) => {
      if (event.relatedTarget === null) pointer.current.set(0, 0);
    };
    media.addEventListener("change", updatePreference);
    window.addEventListener("pointermove", updatePointer, { passive: true });
    window.addEventListener("pointerout", resetPointer, { passive: true });
    return () => {
      media.removeEventListener("change", updatePreference);
      window.removeEventListener("pointermove", updatePointer);
      window.removeEventListener("pointerout", resetPointer);
      texture?.dispose();
    };
  }, [image]);

  useFrame((_, delta) => {
    uniforms.uResolution.value.set(size.width * gl.getPixelRatio(), size.height * gl.getPixelRatio());
    elapsed.current += delta;
    const now = elapsed.current;
    uniforms.uTime.value = reducedMotion.current ? 0 : now;
    if (reducedMotion.current || !mask) {
      uniforms.uSweeps.value.forEach((sweep) => { sweep.w = 0; });
      uniforms.uBeam.value.w = 0;
      uniforms.uAwakening.value.z = 0;
      return;
    }

    const awakeningState = awakening.current;
    if (VALORANT_EFFECTS.awakening.enabled && !awakeningState.active && now >= awakeningState.nextAt) {
      awakeningState.active = true;
      awakeningState.startedAt = now;
      awakeningState.duration = randomBetween(...VALORANT_EFFECTS.awakening.duration);
      awakeningState.strength = randomBetween(...VALORANT_EFFECTS.awakening.strength);
      awakeningState.variant = Math.random();
    }
    if (awakeningState.active) {
      const progress = (now - awakeningState.startedAt) / awakeningState.duration;
      uniforms.uAwakening.value.set(
        awakeningState.startedAt,
        awakeningState.duration,
        awakeningState.strength,
        awakeningState.variant,
      );
      if (progress >= 1) {
        awakeningState.active = false;
        awakeningState.nextAt = now + randomBetween(...VALORANT_EFFECTS.awakening.rest);
      }
    } else {
      uniforms.uAwakening.value.set(-100, awakeningState.duration, 0, awakeningState.variant);
    }

    sweeps.current.forEach((state, index) => {
      if (!VALORANT_EFFECTS.sweeps.enabled) {
        state.active = false;
        uniforms.uSweeps.value[index].set(0, state.path, 0, 0);
        return;
      }
      if (!state.active && now >= state.nextAt) {
        let nextPath = Math.floor(Math.random() * 6);
        while (nextPath === state.lastPath) nextPath = Math.floor(Math.random() * 6);
        state.path = state.lastPath = nextPath;
        state.startedAt = now;
        state.duration = randomBetween(...VALORANT_EFFECTS.sweeps.duration);
        state.strength = randomBetween(...VALORANT_EFFECTS.sweeps.strength);
        state.active = true;
      }

      const uniform = uniforms.uSweeps.value[index];
      if (state.active) {
        const progress = Math.min(1, (now - state.startedAt) / state.duration);
        uniform.set(progress, state.path, state.strength, 1);
        if (progress >= 1) {
          state.active = false;
          state.nextAt = now + randomBetween(...VALORANT_EFFECTS.sweeps.rest);
        }
      } else {
        uniform.set(0, state.path, 0, 0);
      }
    });

    if (VALORANT_EFFECTS.pulses.enabled && now >= pulseClock.current.nextAt) {
      const zone = PULSE_ZONES[Math.floor(Math.random() * PULSE_ZONES.length)];
      uniforms.uPulses.value[pulseClock.current.slot].set(zone[0], zone[1], now);
      pulseClock.current.slot = (pulseClock.current.slot + 1) % uniforms.uPulses.value.length;
      pulseClock.current.nextAt = now + randomBetween(...VALORANT_EFFECTS.pulses.rest);
    }

    const beam = beamClock.current;
    if (VALORANT_EFFECTS.beam.enabled && !beam.active && now >= beam.nextAt) {
      beam.active = true;
      beam.startedAt = now;
      beam.duration = randomBetween(...VALORANT_EFFECTS.beam.duration);
      beam.direction = Math.round(Math.random());
      beam.strength = randomBetween(...VALORANT_EFFECTS.beam.strength);
    }
    if (beam.active) {
      const progress = (now - beam.startedAt) / beam.duration;
      uniforms.uBeam.value.set(beam.startedAt, beam.duration, beam.direction, beam.strength);
      if (progress >= 1) {
        beam.active = false;
        beam.nextAt = now + randomBetween(...VALORANT_EFFECTS.beam.rest);
      }
    } else {
      uniforms.uBeam.value.set(-100, beam.duration, beam.direction, 0);
    }
  });

  if (!mask) return null;

  return (
    <>
      <mesh frustumCulled={false} renderOrder={1}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={uniforms}
          transparent
          blending={AdditiveBlending}
          depthTest={false}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
      <AtmosphereField
        pointer={pointer}
        time={uniforms.uTime}
        awakening={uniforms.uAwakening}
      />
    </>
  );
}

export default function ValorantGoldSweep({ image }: { image: HTMLImageElement | null }) {
  if (!image || !VALORANT_EFFECTS.enabled) return null;

  return (
    <Canvas
      className="valorant-sweep-canvas"
      dpr={VALORANT_EFFECTS.quality.pixelRatio}
      gl={{ alpha: true, antialias: false, powerPreference: "low-power", premultipliedAlpha: false }}
      frameloop="always"
    >
      <GoldSweepShader image={image} />
    </Canvas>
  );
}
