"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Play, RotateCcw, Square } from "lucide-react";
import { num } from "@/lib/quiz/helpers";
import { cardKeys, cardLabels, variants, type Cards as CardStats } from "@/lib/quiz/model";
import type { Face } from "@/lib/quiz/display";
import { Portrait } from "./Portrait";
import { SetLights, Wordmark, Emblem, delay } from "./Set";
import "./cards.css";

export type CardParticipant = { face: Face; cards: CardStats };
const concepts: CardParticipant[] = [{
  face: { id: "prototype", name: "Nova", portrait: 0, photo: null },
  cards: {
    classique: { general: 88, INT: 94, SAL: 82, MOT: 91, RIG: 85 },
    gaming: { general: 91, AIM: 96, HAB: 88, REF: 93, TAL: 87 },
    soiree: { general: 86, ALC: 76, DRA: 83, MUS: 96, CHA: 89 },
  },
}];

function Foil() {
  return <svg viewBox="0 0 400 580" className="qp-foil" aria-hidden fill="none" stroke="currentColor">
    <path d="M200 12 Q280 53 372 48 L388 71V429Q388 510 200 567Q12 510 12 429V71L28 48Q120 53 200 12Z" strokeWidth="2"/>
    <path d="M200 22 Q280 62 368 57L379 73V427Q378 500 200 557Q22 500 21 427V73L32 57Q120 62 200 22Z" opacity=".8"/>
    {Array.from({ length: 41 }, (_, i) =>
      <path d={`M200 300 L${i * 15 - 100} ${i < 9 || i > 31 ? 419 : -20}`} opacity=".22" key={i}/>)}
    {[0,1].map(s => <g key={s} transform={s ? "translate(400,0) scale(-1,1)" : undefined}>
      <path d="M27 259 59 290 27 321M26 271 45 290 26 309M27 121 46 100V69L28 90ZM95 86 69 61 46 84M27 420Q29 495 186 543L200 526M40 435Q46 477 164 519"/>
      <path d="M28 148V232L39 186ZM89 488 143 513 85 493ZM60 58l5 8-5 8-5-8Z" fill="currentColor"/>
    </g>)}
    <path d="M200 509l7 16 11 5-11 5-7 14-7-14-11-5 11-5ZM200 30l4 14 12 6-12 5-4 14-4-14-12-5 12-6Z" fill="currentColor"/>
  </svg>;
}

type SingleCard = { index: number; face: Face; stats: Record<string, number> };
export function Card({ index, face, stats }: SingleCard) {
  return <div className="qp-reveal">
    <div className="qp-card-aura" />
    <article className="qp-collectible">
      <div className="qp-card-face">
        <Foil/>
        <div className="qp-card-picture"><Portrait face={face}/></div>
        <div className="qp-card-overall"><strong>{stats.general}</strong><small>GÉN</small></div>
        <Emblem/>
        <div className="qp-card-name" data-long={face.name.length > 10}><b>{face.name}</b><span>{variants[index]}</span></div>
        <div className="qp-attributes">
          {cardLabels[index].map(([abbr, full], i) => <div key={abbr} title={full} style={delay(2.42 + i * .16)}>
            <strong>{stats[abbr]}</strong><span>{abbr}</span>
          </div>)}
        </div>
      </div>
      <div className="qp-sheen"/>
    </article>
    <div className="qp-glint"/>
  </div>;
}

export function CardStage({ index, face, stats }: SingleCard) {
  return <section className="qp-card-theater">
    <div className="qp-card-caption">
      <p className="qp-cap">Les cartes Fraudes</p><h1>{variants[index]}</h1>
      <p>Édition {num(index+1)} <span/> 03</p>
    </div>
    <Card index={index} face={face} stats={stats}/>
    <dl className="qp-stat-key">{cardLabels[index].map(([abbr, label], i) =>
      <div key={abbr} style={delay(2.42 + .16*i)}><dt>{abbr}</dt><dd>{label}</dd></div>)}</dl>
  </section>;
}

export default function Cards({ entries }: { entries: CardParticipant[] }) {
  const [index, setIndex] = useState(0);
  const [take, setTake] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [selected, setSelected] = useState("");
  const participant = entries.find(entry => entry.face.id === selected) ?? concepts[0];
  function open(i: number) {
    setIndex((i + variants.length) % variants.length);
    setTake(t => t + 1);
    setPlaying(false);
  }
  useEffect(() => {
    if (!playing) return;
    const timeout = setTimeout(() => {
      if (index === variants.length - 1) setPlaying(false);
      else setIndex(i => i + 1);
    }, 5750);
    return () => clearTimeout(timeout);
  }, [playing, index, take]);
  return <main className="qp-cards" data-variant={index}>
    <SetLights/>
    <header><a href="/profil" aria-label="Retour au profil"><ArrowLeft/><Wordmark/></a>
      {entries.length > 0 ? <label className="qp-card-picker">Candidat
        <select aria-label="Candidat" value={selected} onChange={event => { setSelected(event.target.value); open(0); }}>
          <option value="">Prototype</option>
          {entries.map(({ face }) => <option key={face.id} value={face.id}>{face.name}</option>)}
        </select>
      </label> : <span className="qp-cap">Cartes de démonstration</span>}</header>
    <CardStage key={index + "/" + take} index={index} face={participant.face} stats={participant.cards[cardKeys[index]]}/>
    <footer>
      <button onClick={() => open(index-1)} aria-label="Carte précédente"><ChevronLeft/></button>
      {variants.map((v, i) => <button key={v} onClick={() => open(i)} aria-pressed={i === index}>{v}</button>)}
      <button onClick={() => open(index+1)} aria-label="Carte suivante"><ChevronRight/></button>
      <div/>
      <button onClick={() => open(index)}><RotateCcw/>Rejouer</button>
      <button className="qp-all" onClick={() => {if (!playing) { setIndex(0); setTake(t => t+1); } setPlaying(!playing);}}>
        {playing ? <><Square/>Arrêter</> : <><Play/>Tout lire</>}</button>
    </footer>
  </main>;
}
