import WaitingScreen from "../WaitingScreen";
import type { WaitingScreenDefinition } from "./types";

const GTA_VI_LOGOS = {
  fraunida: "/images/gta-vi-fraudes-logo.png",
  gtaTitle: "/images/gta-vi-title.svg",
} as const;

const TRANSITION = {
  fadeOutMs: 1_200,
  blackPauseMs: 1_500,
  fadeInMs: 1_200,
} as const;

/** Sequence order is the array order. Enable, reorder, and time screens here. */
export const WAITING_SEQUENCE: readonly WaitingScreenDefinition[] = [
  {
    id: "fraudes",
    name: "Fraudes — Waiting Screen",
    enabled: true,
    transition: TRANSITION,
    visual: {
      theme: "fraudes-gold",
      counterFontFamily: "var(--font-manrope)",
    },
    fallbackDurationMs: 60_000,
    music: [{ src: "/api/audio/7f2a9c", volume: 0.35 }],
    resources: [{ src: "/api/audio/7f2a9c", type: "audio" }],
    component: WaitingScreen,
    load: () => import("../WaitingScreen"),
  },
  {
    id: "gta-vi-collection",
    name: "GTA VI Collection — FRAUNIDA",
    enabled: true,
    transition: TRANSITION,
    visual: {
      theme: "fraunida-neon",
      counterFontFamily: "FraudesPricedown",
      // Swap to GTA_VI_LOGOS.gtaTitle to use the alternate supplied title mark.
      logoSrc: GTA_VI_LOGOS.fraunida,
    },
    fallbackDurationMs: 60_000,
    music: [
      { src: "/api/audio/0a51e6", volume: 0.35 },
      { src: "/api/audio/31bd8f", volume: 0.35 },
    ],
    resources: [{ src: "/fonts/pricedown-bl.otf", type: "font", family: "FraudesPricedown" }],
    load: () => import("../screens/gta-vi/GtaViWaitingScreen"),
  },
  {
    id: "league-of-legends",
    name: "League of Legends — Sanctuaire de Runeterra",
    enabled: true,
    transition: TRANSITION,
    visual: {
      theme: "runeterra-sanctuary",
      logoSrc: "/images/lol-fraudes-logo.png",
      counterFontFamily: "RiotGames",
      tagline: "THE RIFT AWAITS",
    },
    fallbackDurationMs: 40_050,
    resources: [
      { src: "/images/runeterra-sanctuary-background.png", type: "image" },
      { src: "/fonts/riot-games.woff2", type: "font", family: "RiotGames" },
    ],
    music: [
      { src: "/api/audio/e2d11c", volume: 0.35 },
      { src: "/api/audio/93b57a", volume: 0.35 },
    ],
    load: () => import("../screens/league-of-legends/LeagueOfLegendsWaitingScreen"),
  },
  {
    id: "valorant-champions",
    name: "VALORANT Champions — Fraudes",
    enabled: true,
    transition: TRANSITION,
    visual: {
      theme: "valorant-champions",
      logoSrc: "/images/valorant-fraudes-logo.png",
      counterFontFamily: "RiotGames",
      tagline: "Prepare for the next round",
    },
    fallbackDurationMs: 40_050,
    music: [
      { src: "/api/audio/56ce20", volume: 0.35 },
      { src: "/api/audio/8814a3", volume: 0.35 },
    ],
    resources: [
      { src: "/images/valorant-arena-wallpaper.png", type: "image" },
      { src: "/fonts/riot-games.woff2", type: "font", family: "RiotGames" },
    ],
    load: () => import("../screens/valorant/ValorantWaitingScreen"),
  },
  {
    id: "army-black-ops-ii",
    name: "Armée — Black Ops II",
    enabled: true,
    transition: TRANSITION,
    visual: {
      theme: "black-ops-ii",
      counterFontFamily: "var(--font-manrope)",
      logoSrc: "/images/fraudes-logo.png",
      tagline: "HOLD THE LINE",
    },
    fallbackDurationMs: 40_050,
    music: [
      { src: "/api/audio/3f2a6d", volume: 0.35 },
      { src: "/api/audio/c0925e", volume: 0.35 },
    ],
    resources: [{ src: "/images/army-ops-trench-background.png", type: "image" }],
    load: () => import("../screens/army/ArmyWaitingScreen"),
  },
  {
    id: "music",
    name: "Fraudes After Hours — Music",
    enabled: true,
    transition: TRANSITION,
    visual: {
      theme: "music-after-hours",
      logoSrc: "/images/fraudes-logo.png",
      counterFontFamily: "var(--font-manrope)",
      tagline: "THE NIGHT HAS A FREQUENCY",
    },
    music: [
      { src: "/api/audio/4d183b", volume: 0.35 },
      { src: "/api/audio/ad61f2", volume: 0.35 },
      { src: "/api/audio/c7e402", volume: 0.35 },
      { src: "/api/audio/8b03dd", volume: 0.35 },
    ],
    fallbackDurationMs: 40_000,
    resources: [{ src: "/images/music-night-stage.png", type: "image" }],
    load: () => import("../screens/music/MusicWaitingScreen"),
  },
  {
    id: "rocket-league",
    name: "Fraudes Rocket League — Night Match",
    enabled: true,
    transition: TRANSITION,
    visual: {
      theme: "rocket-league-night",
      logoSrc: "/images/fraudes-logo.png",
      counterFontFamily: "var(--font-manrope)",
      tagline: "THE PITCH IS YOURS",
    },
    // Audio will be added when the Rocket League mix is supplied.
    music: [
      { src: "/api/audio/d4901a", volume: 0.35 },
      { src: "/api/audio/6fbb28", volume: 0.35 },
    ],
    fallbackDurationMs: 40_000,
    resources: [],
    load: () => import("../screens/rocket-league/RocketLeagueWaitingScreen"),
  },
];
