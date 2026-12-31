"use client";

import { useState } from "react";
import { AudioLines, GalleryVerticalEnd, Play, RotateCcw, Square, Undo2 } from "lucide-react";
import { cardKeys, isBed, soundLane, soundKeys, soundLabels, variants, type Mode } from "@/lib/quiz/model";
import { countryName } from "@/lib/quiz/countries";
import { audioPlan } from "@/lib/quiz/sound";
import { runningClock } from "@/lib/quiz/time";
import { useNow } from "./useShow";
import { PlayerSelect, type PanelProps } from "./Operator";
import { Card } from "./Cards";

const labels = { master: "Général", music: "Musiques", effects: "Effets" };
function Volume({ value, label, apply }: { value: number; label: string; apply: (level: number) => void }) {
  const [level, setLevel] = useState<number | null>(null);
  function commit() {
    if (level !== null && level !== value) apply(level);
    setLevel(null);
  }
  return <label className="qp-fader">{label}<b>{level ?? value} %</b>
    <input type="range" min="0" max="100" aria-label={label} value={level ?? value}
      onChange={e => setLevel(e.target.valueAsNumber)} onPointerUp={commit} onKeyUp={commit}
      onBlur={commit} onPointerCancel={() => setLevel(null)}/>
  </label>;
}

export function SoundDesk({ bank, game, send, offset }: PanelProps) {
  const [open, setOpen] = useState(false);
  const { mix } = game;
  const now = useNow(offset, open && !!(mix.bed || mix.effect || mix.accent));
  const blind = game.round === 3 && game.scene === "play" && !game.paused;
  const timer = audioPlan(bank,game).countdown ? (game.round === 4 ? "streak" : "duel") : null;
  return <div>
    <button className="qp-control" data-selected={open} aria-expanded={open} onClick={() => setOpen(!open)}>
      <AudioLines/>Régie sonore · {mix.master} %</button>
    {open && <section className="qp-slab qp-stack qp-addon">
      <div className="qp-row qp-player-title">
        <h2>Son de la diffusion</h2>
        <button className="qp-control" onClick={() => send({ type:"sound", key:null })}><Square/>Couper l’habillage</button>
      </div>
      <div className="qp-levels">{(["master","music","effects"] as const).map(key =>
        <Volume key={key} label={labels[key]} value={mix[key]}
          apply={value => send({ type:"mix", settings:{ [key]:value } })}/>)}</div>
      <div className="qp-row">
        <label className="qp-check"><input type="checkbox" checked={mix.auto}
          onChange={e => send({ type:"mix", settings:{ auto:e.target.checked } })}/>Déclenchements automatiques</label>
        <label className="qp-check"><input type="checkbox" checked={mix.loop}
          onChange={e => send({ type:"mix", settings:{ loop:e.target.checked } })}/>Boucler les ambiances</label>
      </div>
      <div className="qp-pad-grid">{soundKeys.map(key => {
        const file = bank.sounds[key];
        const event = mix[soundLane(key)];
        const screenTime = game.card && key === "card" ? Infinity : file?.ms ?? 0;
        const active = timer === key || (event?.key === key && ((mix.loop && isBed(key)) || now < event.at + screenTime));
        return <button key={key} className="qp-control" disabled={(!file && !active) || (blind || !!timer || !!game.card) && key !== timer && !(key === "card" && active) && soundLane(key) !== "accent"}
          title={file?.name ?? "À ajouter dans Contenu"} data-selected={active}
          onClick={() => send({ type:"sound", key, stop:active })}>
          {active ? <Square/> : <Play/>}{soundLabels[key]}
        </button>;
      })}</div>
      <p className="qp-hint">{blind ? "Ambiance coupée pour le blind test." : "La musique s’efface pendant les décomptes et les cartes. Les verdicts restent audibles."} Sons grisés à ajouter dans Contenu → Habillage sonore.</p>
    </section>}
  </div>;
}

export function RevealDesk({ bank, game, send }: PanelProps) {
  const [open, setOpen] = useState(false);
  const [id, setId] = useState("");
  const [variant, setVariant] = useState<Mode>(0);
  const active = game.card;
  const who = bank.players.find(p => p.id === (active?.player ?? id)) ?? bank.players.find(p => p.cards) ?? bank.players[0];
  const index = active?.variant ?? variant;
  const stats = who.cards?.[cardKeys[index]];
  const seen = (game.revealed[who.id] ?? []).includes(index);
  const count = Object.values(game.revealed).reduce((sum, list) => sum + list.length, 0);
  const total = bank.players.filter(p => p.cards).length * 3;
  const running = runningClock(game)?.started != null;
  function show() {
    setOpen(true);
    setId(who.id);
    setVariant(index);
    void send({ type:"card", player:who.id, variant:index });
  }
  return <div>
    <button className="qp-control" disabled={!!active} data-selected={open || !!active} aria-expanded={open || !!active}
      onClick={() => setOpen(!open)}><GalleryVerticalEnd/>Cartes · {count}/{total}</button>
    {(open || active) && <section className="qp-slab qp-addon qp-reveal-desk">
      <div className="qp-stack">
        <h2>{active ? "Carte à l’antenne" : "Aperçu privé"}</h2>
        <PlayerSelect bank={bank} includePresenters label="Fraude" value={who.id} disabled={!!active} onChange={setId}/>
        <div className="qp-row">{variants.map((title,i) =>
          <button key={title} className="qp-control" data-selected={i === index} disabled={!!active}
            onClick={() => setVariant(i as Mode)}>{title}{game.revealed[who.id]?.includes(i as Mode) ? " ✓" : ""}</button>)}</div>
        {stats && <p className="qp-hint">{[who.country && countryName(who.country),who.region,who.club].filter(Boolean).join(" · ") ||
          "Sans indices personnels · motifs de la collection"}</p>}
        {stats ? <div className="qp-row">
          <button className="qp-control primary" disabled={running} onClick={show}>
            {seen ? <><RotateCcw/>Rejouer la carte</> : <><Play/>Révéler à l’antenne</>}</button>
          {active && !active.skipped && <button className="qp-control" onClick={() => send({ type:"skipCard" })}>Passer l’animation</button>}
          {active && <button className="qp-control" onClick={async () => {
            if (await send({ type:"returnCard" })) setOpen(false);
          }}><Undo2/>Retour à l’écran précédent</button>}
        </div> : <p className="qp-callout">Ajouter les cartes dans Contenu → Candidats → Cartes.</p>}
        {running && <p className="qp-hint">Suspendre la lecture ou le chrono avant le dévoilement.</p>}
      </div>
      {stats && <div className="qp-cards qp-card-preview" data-variant={index}>
        <Card index={index} face={who} stats={stats}/>
      </div>}
      <div className="qp-card-list">
        <div><b>Révélations</b>{variants.map(v => <small key={v}>{v}</small>)}</div>
        {bank.players.map(person => <div key={person.id}><span>{person.name}</span>
          {variants.map((v,i) => <button key={v} disabled={!person.cards || !!active} aria-label={person.name + " · " + v}
            onClick={() => {setId(person.id); setVariant(i as Mode);}}>
            {!person.cards ? "—" : game.revealed[person.id]?.includes(i as Mode) ? "✓" : "○"}
          </button>)}</div>)}
        <small>✓ Révélée　○ À dévoiler　— Absente</small>
      </div>
    </section>}
  </div>;
}
