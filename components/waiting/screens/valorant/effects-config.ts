export const VALORANT_EFFECTS = {
  // Master switch also provides a direct wallpaper-only visual check.
  enabled: true,
  quality: {
    pixelRatio: [1, 1.35] as [number, number],
    dustCount: 220,
    parallax: true,
  },
  // Visual tuning for the transparent overlay. The wallpaper is always the
  // untouched base; these values only control light added above its masks.
  intensity: {
    overlayOpacity: 1,
    baseGold: 0.26,
    sweepHalo: 2.2,
    sweepCore: 3.2,
    sweepEdge: 2.0,
    pulse: 1.65,
    pulseCore: 0.48,
    pulseEdge: 1.5,
    awakening: 1.9,
    awakeningCore: 2.35,
    ignition: 0.95,
    floor: 1.2,
    floorReflection: 0.5,
    beamHalo: 0.68,
    beamCore: 1.2,
    smoke: 0.18,
    smokeAwakening: 0.45,
    twinkle: 0.65,
    dustOpacity: 0.9,
  },
  dust: {
    enabled: true,
    riseSpeed: [0.02, 0.075] as [number, number],
    drift: 0.16,
  },
  smoke: {
    enabled: true,
    driftX: 0.035,
    driftY: 0.025,
    movementSpeed: 1,
  },
  awakening: {
    enabled: true,
    firstDelay: [8, 14] as [number, number],
    duration: [13, 17] as [number, number],
    rest: [50, 78] as [number, number],
    strength: [0.8, 1] as [number, number],
  },
  sweeps: {
    enabled: true,
    firstDelays: [2.8, 10.5] as [number, number],
    duration: [5.5, 8.5] as [number, number],
    rest: [8, 16] as [number, number],
    strength: [0.68, 0.94] as [number, number],
  },
  pulses: {
    enabled: true,
    firstDelay: 5.2,
    rest: [4.5, 8] as [number, number],
  },
  beam: {
    enabled: true,
    firstDelay: 15,
    duration: [9, 13] as [number, number],
    rest: [17, 29] as [number, number],
    strength: [0.42, 0.68] as [number, number],
  },
} as const;
