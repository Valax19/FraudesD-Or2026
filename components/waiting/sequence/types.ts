import type { ComponentType } from "react";

export type WaitingScreenAsset = {
  src: string;
  type: "image" | "audio" | "font";
  family?: string;
};

export type WaitingScreenProps = {
  logoSrc?: string;
  remainingSeconds: number;
  tagline?: string;
};

export type WaitingScreenAudio = {
  src: string;
  volume: number;
};

export type WaitingScreenModule = {
  default: ComponentType<WaitingScreenProps>;
};

export type WaitingScreenDefinition = {
  id: string;
  name: string;
  enabled: boolean;
  transition: {
    fadeOutMs: number;
    blackPauseMs: number;
    fadeInMs: number;
  };
  visual: {
    theme: string;
    logoSrc?: string;
    counterFontFamily?: string;
    tagline?: string;
  };
  music?: WaitingScreenAudio[];
  fallbackDurationMs: number;
  resources: WaitingScreenAsset[];
  /** Eager component for the first screen, so the existing page can render immediately. */
  component?: ComponentType<WaitingScreenProps>;
  /** Dynamic loader used to prepare screens only when they are next in sequence. */
  load?: () => Promise<WaitingScreenModule>;
};
