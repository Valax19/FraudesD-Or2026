"use client";

import { memo, useCallback, useEffect, useRef, useState, type ComponentType, type CSSProperties } from "react";
import WaitingAmbience from "../WaitingAmbience";
import { WAITING_SEQUENCE } from "./config";
import type { WaitingScreenAsset, WaitingScreenAudio, WaitingScreenDefinition, WaitingScreenProps } from "./types";

type MountedScreen = {
  definition: WaitingScreenDefinition;
  Component: ComponentType<WaitingScreenProps>;
};

type SequencePhase = "playing" | "fade-out" | "black" | "fade-in";

const SceneLayer = memo(function SceneLayer({
  screen,
  entering,
  remainingSeconds,
}: {
  screen: MountedScreen;
  entering: boolean;
  remainingSeconds: number;
}) {
  const Component = screen.Component;
  return (
    <div
      className={`waiting-sequence__layer${entering ? " waiting-sequence__layer--entering" : ""}`}
      data-screen-id={screen.definition.id}
      data-theme={screen.definition.visual.theme}
      style={{ "--waiting-counter-font": screen.definition.visual.counterFontFamily ?? "var(--font-manrope)" } as CSSProperties}
    >
      <Component
        logoSrc={screen.definition.visual.logoSrc}
        remainingSeconds={remainingSeconds}
        tagline={screen.definition.visual.tagline}
      />
    </div>
  );
});

const enabledScreens = WAITING_SEQUENCE.filter((screen) => screen.enabled);
const firstDefinition = enabledScreens[0];
const initialScreen: MountedScreen | null = firstDefinition?.component
  ? { definition: firstDefinition, Component: firstDefinition.component }
  : null;
const componentPromises = new Map<string, Promise<ComponentType<WaitingScreenProps>>>();
const resourcePromises = new Map<string, Promise<void>>();
const PARIS_DEADLINE = new Date("2026-12-28T00:00:00+01:00").getTime();

function preloadResource(resource: WaitingScreenAsset): Promise<void> {
  const key = `${resource.type}:${resource.src}`;
  const cached = resourcePromises.get(key);
  if (cached) return cached;

  const loading = new Promise<void>((resolve) => {
    if (resource.type === "font") {
      const family = resource.family;
      if (!family || !document.fonts) {
        resolve();
        return;
      }
      void document.fonts.load(`16px "${family}"`).then(() => resolve(), () => resolve());
      return;
    }

    let finished = false;
    let timeout: ReturnType<typeof setTimeout>;
    let cleanup = () => {};
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timeout);
      cleanup();
      resolve();
    };

    if (resource.type === "image") {
      const image = new Image();
      image.onload = finish;
      image.onerror = finish;
      cleanup = () => {
        image.onload = null;
        image.onerror = null;
      };
      timeout = setTimeout(finish, 4_000);
      image.src = resource.src;
      if (image.complete) finish();
      return;
    }

    const audio = new Audio();
    audio.preload = "auto";
    audio.addEventListener("canplaythrough", finish, { once: true });
    audio.addEventListener("error", finish, { once: true });
    cleanup = () => {
      audio.removeEventListener("canplaythrough", finish);
      audio.removeEventListener("error", finish);
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };
    timeout = setTimeout(finish, 4_000);
    audio.src = resource.src;
    audio.load();
  });

  resourcePromises.set(key, loading);
  return loading;
}

async function loadScreen(definition: WaitingScreenDefinition): Promise<MountedScreen> {
  let component = definition.component;
  if (!component) {
    let loading = componentPromises.get(definition.id);
    if (!loading) {
      if (!definition.load) {
        throw new Error(`Waiting Screen "${definition.id}" has no component loader.`);
      }
      loading = definition.load().then((module) => module.default);
      componentPromises.set(definition.id, loading);
      void loading.catch(() => componentPromises.delete(definition.id));
    }
    component = await loading;
  }

  const musicResources: WaitingScreenAsset[] = (definition.music ?? []).map(({ src }) => ({
    src,
    type: "audio",
  }));
  const visualResources: WaitingScreenAsset[] = definition.visual.logoSrc
    ? [{ src: definition.visual.logoSrc, type: "image" }]
    : [];
  await Promise.all([...definition.resources, ...musicResources, ...visualResources].map(preloadResource));
  return { definition, Component: component };
}

function chooseMusic(
  definition: WaitingScreenDefinition,
  previousTrackByScreen: Map<string, string>,
): WaitingScreenAudio | null {
  const tracks = definition.music ?? [];
  if (tracks.length === 0) return null;

  const previousSrc = previousTrackByScreen.get(definition.id);
  const alternatives = tracks.length > 1
    ? tracks.filter((track) => track.src !== previousSrc)
    : tracks;
  const choices = alternatives.length > 0 ? alternatives : tracks;
  const selected = choices[Math.floor(Math.random() * choices.length)];
  if (!selected) return null;
  previousTrackByScreen.set(definition.id, selected.src);
  return selected;
}

export default function WaitingSequence() {
  const [activeScreen, setActiveScreen] = useState<MountedScreen | null>(() => initialScreen);
  const [activeTrack, setActiveTrack] = useState<WaitingScreenAudio | null>(null);
  const [phase, setPhase] = useState<SequencePhase>("playing");
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const lastTrackByScreen = useRef(new Map<string, string>());
  const endedHandler = useRef<() => void>(() => {});
  const failureHandler = useRef<() => void>(() => {});
  const playingHandler = useRef<() => void>(() => {});

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      const remainingMs = Math.max(0, PARIS_DEADLINE - Date.now());
      setRemainingSeconds(Math.ceil(remainingMs / 1_000));
      if (remainingMs > 0) {
        timer = setTimeout(tick, Math.min(1_000, remainingMs % 1_000 || 1_000));
      }
    };

    tick();
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!firstDefinition || !initialScreen) return;

    let cancelled = false;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const waiters = new Set<() => void>();
    let playbackFallback: ReturnType<typeof setTimeout> | null = null;
    let cancelPlaybackWait = () => {};

    const wait = (durationMs: number) => new Promise<void>((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        timers.delete(timer);
        waiters.delete(finish);
        resolve();
      };
      const timer: ReturnType<typeof setTimeout> = setTimeout(finish, Math.max(0, durationMs));
      timers.add(timer);
      waiters.add(finish);
    });

    const playScreenAndWait = (definition: WaitingScreenDefinition, track: WaitingScreenAudio | null) =>
      new Promise<void>((resolve) => {
        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          if (playbackFallback) clearTimeout(playbackFallback);
          playbackFallback = null;
          endedHandler.current = () => {};
          failureHandler.current = () => {};
          playingHandler.current = () => {};
          cancelPlaybackWait = () => {};
          resolve();
        };
        const startFallback = () => {
          if (finished || playbackFallback) return;
          playbackFallback = setTimeout(finish, Math.max(0, definition.fallbackDurationMs));
        };

        endedHandler.current = finish;
        failureHandler.current = startFallback;
        playingHandler.current = () => {
          if (playbackFallback) clearTimeout(playbackFallback);
          playbackFallback = null;
        };
        cancelPlaybackWait = finish;
        startFallback();
        setActiveTrack(track);
      });

    const runSequence = async () => {
      let index = 0;
      let current = initialScreen;

      while (!cancelled) {
        const definition = current.definition;
        const track = chooseMusic(definition, lastTrackByScreen.current);
        const nextIndex = (index + 1) % enabledScreens.length;
        const nextDefinition = enabledScreens[nextIndex];
        let nextScreenPromise = loadScreen(nextDefinition);
        void nextScreenPromise.catch(() => undefined);

        await playScreenAndWait(definition, track);
        if (cancelled) break;

        setActiveTrack(null);
        setPhase("fade-out");
        await wait(definition.transition.fadeOutMs);
        if (cancelled) break;

        setActiveScreen(null);
        setPhase("black");
        await wait(definition.transition.blackPauseMs);
        if (cancelled) break;

        let nextScreen: MountedScreen | null = null;
        while (!cancelled && !nextScreen) {
          try {
            nextScreen = await nextScreenPromise;
          } catch {
            await wait(5_000);
            if (!cancelled) {
              nextScreenPromise = loadScreen(nextDefinition);
              void nextScreenPromise.catch(() => undefined);
            }
          }
        }
        if (cancelled || !nextScreen) break;

        index = nextIndex;
        current = nextScreen;
        setActiveScreen(nextScreen);
        setPhase("fade-in");
        await wait(nextDefinition.transition.fadeInMs);
        if (cancelled) break;
        setPhase("playing");
      }
    };

    void runSequence();
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      waiters.forEach((finish) => finish());
      if (playbackFallback) clearTimeout(playbackFallback);
      cancelPlaybackWait();
      endedHandler.current = () => {};
      failureHandler.current = () => {};
      playingHandler.current = () => {};
    };
  }, []);

  const onEnded = useCallback(() => endedHandler.current(), []);
  const onFailure = useCallback(() => failureHandler.current(), []);
  const onPlaying = useCallback(() => playingHandler.current(), []);
  const transitionStyle = (definition: WaitingScreenDefinition) => ({
    "--waiting-fade-out": `${definition.transition.fadeOutMs}ms`,
    "--waiting-fade-in": `${definition.transition.fadeInMs}ms`,
  }) as CSSProperties;
  const ActiveComponent = activeScreen?.Component;

  return (
    <div
      className="waiting-sequence"
      data-phase={phase}
      aria-live="off"
      style={activeScreen ? transitionStyle(activeScreen.definition) : undefined}
    >
      {activeScreen && ActiveComponent && (
        <SceneLayer screen={activeScreen} entering={phase === "fade-in"} remainingSeconds={remainingSeconds} />
      )}

      {activeScreen && activeTrack && phase !== "black" && (
        <WaitingAmbience
          key={`${activeScreen.definition.id}:${activeTrack.src}`}
          src={activeTrack.src}
          volume={activeTrack.volume}
          onEnded={onEnded}
          onFailure={onFailure}
          onPlaying={onPlaying}
        />
      )}

      <div className="waiting-sequence__curtain" aria-hidden="true" />
    </div>
  );
}
