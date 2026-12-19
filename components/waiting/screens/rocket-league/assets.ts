/** Local GLB assets normalized to the scene's world scale at load time. */
export const ROCKET_LEAGUE_MODEL_ASSETS = {
  ball: {
    src: "/models/rocket-league/ball.glb",
    role: "Center ball",
  },
  octane: {
    src: "/models/rocket-league/octane.glb",
    role: "Primary player car",
  },
  fennec: {
    src: "/models/rocket-league/fennec.glb",
    role: "Secondary player car",
  },
} as const;

export type RocketLeagueModelAsset = keyof typeof ROCKET_LEAGUE_MODEL_ASSETS;
