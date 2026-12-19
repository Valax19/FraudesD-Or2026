"use client";

import Image from "next/image";
import WaitingChronometer from "../../sequence/WaitingChronometer";
import type { WaitingScreenProps } from "../../sequence/types";

export default function GtaViWaitingScreen({ logoSrc, remainingSeconds }: WaitingScreenProps) {
  return (
    <main className="fraunida-screen" aria-label="FRAUNIDA — territoire de l’univers Fraudes">
      <div className="fraunida-sky" aria-hidden="true">
        <div className="fraunida-sky__haze" />
        <div className="fraunida-sun" />
        <div className="fraunida-city-track fraunida-city-track--far">
          <div className="fraunida-city fraunida-city--far" />
          <div className="fraunida-city fraunida-city--far" />
        </div>
        <div className="fraunida-city-track fraunida-city-track--near">
          <div className="fraunida-city fraunida-city--near" />
          <div className="fraunida-city fraunida-city--near" />
        </div>
        <div className="fraunida-water" />
        <div className="fraunida-grid" />
        <div className="fraunida-palm fraunida-palm--left">
          <svg viewBox="0 0 220 310" role="presentation">
            <path d="M98 310C104 225 115 152 125 73" />
            <path d="M126 78C90 40 56 34 15 43c39-19 78-14 112 20C105 30 88 13 72 3c31 14 49 34 57 58 2-29 13-45 26-61-8 22-10 42-9 63 18-21 39-30 65-32-25 9-44 24-62 45 30-10 51-9 71-2-29-2-56 5-78 20 34 1 54 12 78 28-29-11-55-14-86-8 27 9 44 24 61 43-24-17-49-25-77-27Z" />
          </svg>
        </div>
        <div className="fraunida-palm fraunida-palm--right">
          <svg viewBox="0 0 220 310" role="presentation">
            <path d="M120 310C116 225 104 152 94 73" />
            <path d="M94 78c36-38 70-44 111-35-39-19-78-14-112 20 22-33 39-50 55-60-31 14-49 34-57 58-2-29-13-45-26-61 8 22 10 42 9 63-18-21-39-30-65-32 25 9 44 24 62 45-30-10-51-9-71-2 29-2 56 5 78 20-34 1-54 12-78 28 29-11 55-14 86-8-27 9-44 24-61 43 24-17 49-25 77-27Z" />
          </svg>
        </div>
      </div>

      <div className="fraunida-grain" aria-hidden="true" />
      <div className="fraunida-vignette" aria-hidden="true" />

      <div className="fraunida-topline" aria-hidden="true">
        <span>FRAUDES PRESENTS</span>
        <span>LEONIDA · 26°07′N</span>
      </div>

      <section className="fraunida-lockup" aria-labelledby="fraunida-title">
        <div className="fraunida-logo-wrap">
          <Image
            className="fraunida-logo"
            src={logoSrc ?? "/images/fraudes-logo.png"}
            alt="Logo officiel Fraudes"
            priority
            width={440}
            height={440}
            sizes="(max-width: 640px) 68vw, 460px"
          />
        </div>
        <WaitingChronometer remainingSeconds={remainingSeconds} />
        <h1 className="fraunida-title" id="fraunida-title">WELCOME TO FRAUNIDA</h1>
      </section>

      <div className="fraunida-bottomline" aria-hidden="true">
        <span>VICE CITY STATE</span>
        <span>EST. IN THE FRAUDES UNIVERSE</span>
      </div>
    </main>
  );
}
