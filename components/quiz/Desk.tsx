"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, BarChart3, CircleHelp, Clapperboard, Film, Keyboard, ListRestart, Minus, Pause, Pencil, Play, Plus, Radio, RotateCcw, Trophy, Undo2, X } from "lucide-react";
import { rounds, type Command, type Control, type Round } from "@/lib/quiz/model";
import { currentPrompt, num, ranking } from "@/lib/quiz/helpers";
import { runningClock } from "@/lib/quiz/time";
import { useExpiry, useShow } from "./useShow";
import { Empty } from "./Set";
import { SoundDesk, RevealDesk } from "./Interlude";
import { ScreenMonitor } from "./Monitor";
import { Portrait } from "./Portrait";
import { Shell, type PanelProps } from "./Operator";
import { IntroductionsPanel, ThemesPanel } from "./QuestionsPanel";
import { DuelPanel, MusicPanel, StreakPanel } from "./TimedPanels";

const hints = [
  "Présenter un candidat, puis choisir l’une de ses trois questions. Le mode est annoncé oralement.",
  "Choisir un joueur et, s’il y a attribution, un donneur. Les jokers se jouent après le dévoilement.",
  "Activer le son sur la diffusion. Sélectionner un morceau, lancer la lecture et ajouter chaque piste à la main.",
  "Le chrono s’arrête à quatre bonnes réponses consécutives. Les fiches restent en régie.",
  "Choisir les finalistes et démarrer le chrono. Le buzz fige les points. Les scores repartent de zéro.",
];
const names = { intro: "Générique", title: "Transition", ranking: "Classement", play: "Plateau", winner: "Victoire" };

function useKeys({ game: g, send, canUndo }: PanelProps, enabled: boolean) {
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!enabled || e.repeat || e.altKey || e.defaultPrevented || e.isComposing || document.querySelector("dialog[open]")) return;
      if (e.target instanceof HTMLElement && (e.target.matches("input, textarea, select") || e.target.isContentEditable)) return;
      const k = e.key.toLowerCase();
      const p = currentPrompt(g);
      const clock = runningClock(g);
      const ctrl = e.ctrlKey || e.metaKey;
      let c: Command | null = null;
      if (ctrl && k === "z" && canUndo) c = { type: "undo" };
      else if (ctrl) return;
      else if (k === "escape") c = { type: g.paused ? "resume" : "pause" };
      else if (g.paused || g.scene !== "play") return;
      else if (k === " " && clock) c = { type: "timer", action: clock.started === null ? "start" : "pause" };
      else if (k === "r" && clock) c = { type: "timer", action: "reset" };
      else if (k === "j" && g.round === 3) c = { type: "layer" };
      else if (k === "p" && g.round === 4) c = { type: "hit", hit: "pass" };
      else if (k === "n" && g.round === 5) c = { type: "next" };
      else if ((k === "a" || k === "e") && g.round === 5 && g.duel.pair &&
        g.duel.clock.started !== null && g.duel.buzz === null && !g.duel.settled)
        c = { type: "buzz", side: k === "a" ? 0 : 1 };
      else if ((k === "1" || k === "2") && g.round === 5) c = { type: "buzz", side: k === "1" ? 0 : 1 };
      else if (k === "d" && p) c = p.visible ? { type: "choices" } : { type: "reveal" };
      else if (k === "s" && p?.result) c = { type: "solution" };
      else if (k === "v" || k === "x") {
        const correct = k === "v";
        if (p) c = { type: "judge", correct };
        else if (g.round === 4) c = { type: "hit", hit: correct ? "good" : "wrong" };
        else if (g.round === 5) c = { type: "decide", correct };
      }
      if (c) { e.preventDefault(); void send(c); }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [enabled, g, send, canUndo]);
}

function KeyHelp() {
  const ref = useRef<HTMLDialogElement>(null);
  return <>
    <button className="qp-control qp-help" onClick={() => ref.current?.showModal()} aria-label="Raccourcis clavier"><Keyboard/></button>
    <dialog className="qp-dialog" ref={ref}>
      <div className="qp-row qp-player-title"><h2>Raccourcis de régie</h2><button className="qp-control" onClick={() => ref.current?.close()} aria-label="Fermer"><X/></button></div>
      {[["Échap", "Suspendre ou reprendre l’émission"],["Ctrl / ⌘ + Z", "Annuler la dernière action"],["D", "Question puis propositions"],["S","Diffuser la solution après le verdict"],["V / X", "Bonne réponse / erreur"],["Espace","Lecture ou chrono · marche / pause"],["R","Arrêt du son ou remise à zéro du chrono"],["J","Ajouter la piste suivante"],["P","Passer au 4 à la suite"],["A / E","Buzz gauche / droite"],["1 / 2","Buzz gauche / droite · chiffres"],["N","Question suivante de la finale"],["F / Entrée","Sur la diffusion · plein écran / activer le son"]].map(([key, text]) =>
        <div key={key} className="qp-shortcut"><kbd>{key}</kbd><span>{text}</span></div>)}
    </dialog>
  </>;
}

function Scores({ game: g, bank, send, log, canUndo }: PanelProps) {
  const [edit, setEdit] = useState("");
  const [delta, setDelta] = useState(0);
  const isFinal = g.round === 5 && !!g.duel.pair && g.scene !== "ranking";
  const players = isFinal ? g.duel.pair!.map(id => bank.players.find(p => p.id === id)!) : ranking(bank, g);
  return <aside className="qp-sidebar">
    <section className="qp-slab">
      <h2><Trophy/>{isFinal ? "Scores de finale" : "Classement"}</h2>
      <div className="qp-scores">
        {players.map((person, i) => {
          const points = isFinal ? g.duel.scores[i] : g.scores[person.id];
          const change = (delta: number) => send({ type: "score", player: person.id, delta, final: isFinal });
          return <div key={person.id}>
            <div className="qp-score-row">
              <small>{num(i+1)}</small><Portrait face={person}/><strong>{person.name}</strong>
              <button onClick={() => change(-1)} aria-label={"Retirer un point à " + person.name}><Minus/></button>
              <button className="qp-value" onClick={() => {setEdit(edit === person.id ? "" : person.id); setDelta(0);}} aria-label={"Corriger " + person.name}>
                <span key={points}>{points}</span><Pencil/></button>
              <button onClick={() => change(1)} aria-label={"Ajouter un point à " + person.name}><Plus/></button>
            </div>
            {edit === person.id && <form className="qp-adjust" onSubmit={async e => {
              e.preventDefault();
              if (await change(delta)) setEdit("");
            }}>
              <label className="qp-field">Variation (+/−)
                <input type="number" step={1} required min={-999} max={999} value={delta || ""} onChange={e => setDelta(Number(e.target.value))}/>
              </label>
              <button className="qp-control primary" disabled={!delta}>Appliquer · {points + delta}</button>
            </form>}
          </div>;
        })}
      </div>
      <small className="qp-hint">Cliquer sur un score pour le corriger.</small>
    </section>
    <section className="qp-slab qp-log">
      <h2><ListRestart/>Journal</h2>
      <button className="qp-control" disabled={!canUndo} onClick={() => send({ type: "undo" })}><Undo2/>Annuler l’action<kbd>Ctrl Z</kbd></button>
      <ol>{log.map(item => <li key={item.revision}>
        <time>{new Date(item.at).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time>
        <span>{item.label}</span></li>)}</ol>
      {!log.length && <span className="qp-hint">Prêt pour la première prise.</span>}
    </section>
  </aside>;
}

function CuePanel(props: PanelProps) {
  const { game: g, send } = props;
  if (g.paused) return <div className="qp-ready"><Pause/><h2>Émission en pause</h2>
    <p>Chronomètres et blind test suspendus. Les cartes et l’habillage restent disponibles.</p>
    <button className="qp-control primary big" onClick={() => send({ type: "resume" })}>Reprendre l’émission<Play/></button></div>;
  if (g.scene === "intro") return <div className="qp-ready">
    <Clapperboard/><span className="qp-cap">La grande soirée · 31 décembre 2026</span>
    <h2>Questions pour<br/>une Fraude</h2>
    <p>Ouvrir la diffusion sur le second écran et y activer le son avant de lancer la première manche.</p>
    <div className="qp-row">
      <button className="qp-control" onClick={() => send({ type: "scene", scene: "intro" })}><Film/>Rejouer le générique</button>
      <button className="qp-control primary big" onClick={() => send({ type: "round", round: 1 })}>Lancer la manche 1<ArrowRight/></button>
    </div></div>;
  if (g.scene === "play") {
    const Panel = [IntroductionsPanel, ThemesPanel, MusicPanel, StreakPanel, DuelPanel][g.round-1];
    return <Panel {...props}/>;
  }
  if (g.scene === "winner") return <div className="qp-ready">
    <Trophy/><h2>Victoire de {props.bank.players.find(p => p.id === g.duel.pair?.[g.duel.winner!])?.name}</h2>
    <button className="qp-control primary" onClick={() => send({ type: "scene", scene: "winner" })}>Rejouer la victoire</button>
  </div>;
  return <div className="qp-ready">
    {g.scene === "ranking" ? <BarChart3/> : <Radio/>}
    <span className="qp-cap">{g.scene === "ranking" ? "Classement à l’antenne" : `Manche ${num(g.round)}`}</span>
    <h2>{rounds[g.round-1]}</h2><p>{hints[g.round-1]}</p>
    <div className="qp-row">
      {g.scene === "title" && <button className="qp-control" onClick={() => send({ type: "scene", scene: "title" })}><RotateCcw/>Rejouer la transition</button>}
      <button className="qp-control primary big" onClick={() => send({ type: "scene", scene: g.round === 5 && g.duel.winner !== null ? "winner" : "play" })}>
        {g.round === 5 && g.duel.winner !== null ? "Retour à la victoire" : g.scene === "title" ? "Ouvrir le plateau" : "Retour au plateau"}<ArrowRight/></button>
      {g.scene === "ranking" && g.round < 5 && <button className="qp-control" onClick={() => send({ type: "round", round: g.round + 1 as Round })}>Manche suivante</button>}
    </div>
  </div>;
}

function Studio({ enabled, ...props }: PanelProps & { enabled: boolean }) {
  const { game: g, send } = props;
  useKeys(props, enabled && !g.card);
  return <>
    <div className="qp-header-row">
      <div><p className="qp-cap">Régie présentateur</p><h1>Questions pour une Fraude</h1></div>
      <div className="qp-row">
        <KeyHelp/>
        <button className="qp-control" data-selected={g.scene === "intro"} disabled={g.paused || !!g.card} onClick={() => send({ type: "scene", scene: "intro" })}><Film/>Intro</button>
        <button className="qp-control" data-selected={g.scene === "ranking"} disabled={g.paused || !!g.card}
          onClick={() => send({ type: "scene", scene: g.scene === "ranking" ? "play" : "ranking" })}><BarChart3/>Classement</button>
        <button className="qp-control primary" disabled={!!g.card} onClick={() => send({ type: g.paused ? "resume" : "pause" })}>
          {g.paused ? <Play/> : <Pause/>}{g.paused ? "Reprendre" : "Suspendre"}</button>
      </div>
    </div>
    <nav className="qp-rounds" aria-label="Manches">{rounds.map((title, index) =>
      <button key={index} data-selected={g.round === index + 1 && g.scene !== "intro"} disabled={g.paused || !!g.card}
        onClick={() => send({ type: "round", round: (index + 1) as Round })}>
        <small>{num(index+1)}</small><span>{title}</span>
      </button>)}</nav>
    <div className="qp-interlude">
      <SoundDesk {...props}/>
      <RevealDesk {...props}/>
    </div>
    <div className="qp-mixer" inert={!!g.card}>
      <div>
        <section className="qp-slab qp-direct">
          <div className="qp-slab-title">
            <span className="qp-live-label" data-paused={g.paused}><i/>{g.paused ? "Pause" : "À l’antenne"}</span>
            <b>{g.scene === "play" ? rounds[g.round-1] : names[g.scene]}</b>
            <ScreenMonitor/>
            {g.scene === "play" && <span title={hints[g.round-1]}><CircleHelp/></span>}
          </div>
          <CuePanel {...props}/>
        </section>
        <div className="qp-lower-bar">
          <button onClick={() => { if (confirm("Réinitialiser les points, les passages, les jokers et les révélations de cartes en conservant le contenu ? L’action peut être annulée.")) void send({ type: "reset" }); }}><RotateCcw/>Nouvelle partie</button>
          <span>Règles et sauvegardes dans Contenu</span>
        </div>
      </div>
      <Scores {...props}/>
    </div>
  </>;
}

export default function Desk() {
  const operator = useShow<Control>(true);
  useExpiry(operator);
  const { packet, busy, offline, denied, offset, send } = operator;
  if (!packet || denied) return <Empty denied={denied} offline={offline}/>;
  return <Shell operator={operator}>
    <fieldset className="qp-workspace" disabled={busy || offline} data-revision={packet.revision}>
      <Studio {...packet.data} enabled={!busy && !offline} send={send} offset={offset}/>
    </fieldset>
  </Shell>;
}
