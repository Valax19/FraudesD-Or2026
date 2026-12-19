"use client";

import Image from "next/image";
import { useState } from "react";
import WaitingChronometer from "../../sequence/WaitingChronometer";
import type { WaitingScreenProps } from "../../sequence/types";
import ValorantGoldSweep from "./ValorantGoldSweep";

export default function ValorantWaitingScreen({
  logoSrc,
  remainingSeconds,
  tagline,
}: WaitingScreenProps) {
  const [wallpaperImage, setWallpaperImage] = useState<HTMLImageElement | null>(null);

  return (
    <main className="valorant-screen" aria-label="Fraudes — cérémonie VALORANT Champions">
      <Image
        className="valorant-wallpaper"
        src="/images/valorant-arena-wallpaper.png"
        alt=""
        fill
        priority
        unoptimized
        sizes="100vw"
        onLoad={(event) => setWallpaperImage(event.currentTarget)}
        aria-hidden="true"
      />
      <ValorantGoldSweep image={wallpaperImage} />

      <section className="valorant-lockup" aria-label="Fraudes VALORANT">
        <Image
          className="valorant-logo"
          src={logoSrc ?? "/images/valorant-fraudes-logo.png"}
          alt="Logo Fraudes"
          width={440}
          height={570}
          priority
          sizes="(max-width: 640px) 68vw, 440px"
        />
        <WaitingChronometer remainingSeconds={remainingSeconds} />
        <div className="valorant-tagline-slot" aria-live="off">
          {tagline ?? null}
        </div>
      </section>
    </main>
  );
}
