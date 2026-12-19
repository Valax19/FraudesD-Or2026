"use client";

import Image from "next/image";
import FraudesLogo from "@/public/images/fraudes-logo.png";
import GoldenParticles from "@/components/three/GoldenParticles";
import CinematicLightStreaks from "./CinematicLightStreaks";
import CityMarquee from "./CityMarquee";
import WaitingChronometer from "./sequence/WaitingChronometer";
import type { WaitingScreenProps } from "./sequence/types";

export default function WaitingScreen({ remainingSeconds }: WaitingScreenProps) {
  return (
    <main className="waiting-screen" aria-label="Fraudes — écran d’attente">
      <header className="waiting-rail waiting-rail--top">
        <CityMarquee direction="left" label="Villes — défilement vers la gauche" />
      </header>

      <section className="waiting-center" aria-labelledby="waiting-title">
        <GoldenParticles />
        <CinematicLightStreaks />
        <div className="waiting-lockup">
          <div className="waiting-emblem">
            <Image
              className="waiting-emblem__logo"
              src={FraudesLogo}
              alt="Fraudes d’Or"
              priority
              sizes="(max-width: 640px) 48vw, 430px"
            />
            <WaitingChronometer remainingSeconds={remainingSeconds} />
          </div>
          <h1 className="waiting-title" id="waiting-title">
            UNE NOUVELLE ÈRE APPROCHE
          </h1>
        </div>
      </section>

      <footer className="waiting-rail waiting-rail--bottom">
        <CityMarquee direction="right" label="Villes — défilement vers la droite" />
      </footer>

    </main>
  );
}
