"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

type LightStreak = {
  id: number;
  length: number;
  top: number;
  angle: number;
  direction: 1 | -1;
  intensity: number;
  duration: number;
  thickness: number;
};

function randomBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export default function CinematicLightStreaks() {
  const [enabled, setEnabled] = useState(false);
  const [streaks, setStreaks] = useState<LightStreak[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateAvailability = () => {
      const cores = navigator.hardwareConcurrency || 8;
      const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;
      const compactScreen = window.matchMedia("(max-width: 640px)").matches;
      setEnabled(!reducedMotion.matches && cores > 4 && memory > 4 && !compactScreen);
    };

    updateAvailability();
    reducedMotion.addEventListener("change", updateAvailability);
    window.addEventListener("resize", updateAvailability);
    return () => {
      reducedMotion.removeEventListener("change", updateAvailability);
      window.removeEventListener("resize", updateAvailability);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let timer: ReturnType<typeof setTimeout>;
    let mounted = true;

    const schedule = () => {
      timer = setTimeout(() => {
        if (!mounted) return;

        if (document.visibilityState === "visible") {
          const direction: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
          const length = randomBetween(28, 68);
          const nearlyHorizontal = Math.random() < 0.42;
          const streak: LightStreak = {
            id: nextId.current++,
            length,
            top: randomBetween(12, 88),
            angle: nearlyHorizontal ? randomBetween(-3, 3) : randomBetween(-17, 17),
            direction,
            intensity: randomBetween(0.2, 0.42),
            duration: randomBetween(1.25, 2.7),
            thickness: Math.random() < 0.7 ? 1 : 1.5,
          };
          setStreaks((current) => [...current, streak]);
        }

        schedule();
      }, randomBetween(8500, 22000));
    };

    schedule();
    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [enabled]);

  const removeStreak = (id: number) => {
    setStreaks((current) => current.filter((streak) => streak.id !== id));
  };

  return (
    <div className="waiting-streaks" aria-hidden="true">
      {streaks.map((streak) => {
        const style = {
          width: `${streak.length}vw`,
          height: `${streak.thickness}px`,
          top: `${streak.top}%`,
          left: streak.direction === 1 ? `-${streak.length}vw` : "100vw",
          "--streak-angle": `${streak.angle}deg`,
          "--streak-travel": streak.direction === 1 ? "130vw" : "-130vw",
          "--streak-intensity": streak.intensity,
          "--streak-duration": `${streak.duration}s`,
        } as CSSProperties;

        return (
          <span
            className="waiting-light-streak"
            key={streak.id}
            style={style}
            onAnimationEnd={() => removeStreak(streak.id)}
          />
        );
      })}
    </div>
  );
}
