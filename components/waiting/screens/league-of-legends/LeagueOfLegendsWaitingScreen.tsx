"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import WaitingChronometer from "../../sequence/WaitingChronometer";
import type { WaitingScreenProps } from "../../sequence/types";
import RuneterraSanctuary from "./RuneterraSanctuary";

export default function LeagueOfLegendsWaitingScreen({
  logoSrc,
  remainingSeconds,
  tagline,
}: WaitingScreenProps) {
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduceMotion(preference.matches);
    update();
    preference.addEventListener("change", update);
    return () => preference.removeEventListener("change", update);
  }, []);

  return (
    <main className="runeterra-screen" aria-label="Fraudes — sanctuaire magique de Runeterra">
      <Image
        className="runeterra-backdrop"
        src="/images/runeterra-sanctuary-background.png"
        alt=""
        fill
        priority
        unoptimized
        sizes="100vw"
        aria-hidden="true"
      />
      <RuneterraSanctuary reduceMotion={reduceMotion} />
      <div className="runeterra-screen__vignette" aria-hidden="true" />

      <section className="runeterra-lockup" aria-label="Fraudes League of Legends">
        <div className="runeterra-lockup__halo" aria-hidden="true" />
        <Image
          className="runeterra-logo"
          src={logoSrc ?? "/images/fraudes-logo.png"}
          alt="Logo Fraudes"
          width={440}
          height={440}
          priority
          sizes="(max-width: 640px) 68vw, 390px"
        />
        <div className="runeterra-lockup__copy">
          <WaitingChronometer remainingSeconds={remainingSeconds} />
          <h1 className="runeterra-tagline">{tagline ?? "THE RIFT AWAITS"}</h1>
        </div>
      </section>
    </main>
  );
}
