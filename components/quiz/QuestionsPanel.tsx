"use client";

import { useState } from "react";
import { ArrowRight, Check, Eye, Gift, Repeat2, Shuffle, X } from "lucide-react";
import { currentPrompt, keyFor, num, questionAt, scoreText, signed } from "@/lib/quiz/helpers";
import { jokers, modes, type Mode } from "@/lib/quiz/model";
import { People, PlayerSelect, PrivateLine, type PanelProps } from "./Operator";

function QuestionPanel({ game, bank, send }: PanelProps) {
  const q = questionAt(bank, game);
  const p = currentPrompt(game);
  if (!q || !p) return null;
  const { mode, visible, result } = p;
  const options = mode === 0 ? q.gorgée : mode === 1 ? q.shot : [];
  return <div className="qp-stack">
    <PrivateLine text={q.text} answer={q.answer}/>
    {!visible && <button className="qp-control primary big" onClick={() => send({ type: "reveal" })}>
      <Eye/>Dévoiler la question<kbd>D</kbd></button>}
    {visible && <>
      {!result && <div className="qp-row qp-spread">
        {modes.map((name, i) => <button key={i} data-selected={mode === i} className="qp-control qp-mode"
          disabled={p.choices} onClick={() => send({ type: "mode", mode: i as Mode })}>{name}<small>{scoreText(bank.rules.modes[i])}</small></button>)}
      </div>}
      {options.length > 0 && <div className="qp-options">{options.map((option, i) => <span key={i} data-valid={option === q.answer}>
        {String.fromCharCode(65 + i)} · {option}</span>)}</div>}
      {!result && mode !== null && mode !== 2 && !p.choices && <button className="qp-control primary"
        onClick={() => send({ type: "choices" })}><Eye/>Afficher les propositions<kbd>D</kbd></button>}
      {p.choices && <small className="qp-hint">Propositions à l’antenne</small>}
      {result ? <div className="qp-row qp-judgement">
        <strong>{result.correct ? "Bonne réponse" : "Erreur"} · {bank.players.find(v => v.id === result.recipient)?.name} {signed(result.points)}</strong>
        <button className="qp-control" disabled={p.solution} onClick={() => send({ type: "solution" })}><Eye/>
          {p.solution ? "Réponse diffusée" : "Révéler la réponse"}<kbd>S</kbd></button>
      </div> : <div className="qp-row qp-spread">
        <button className="qp-control positive big" disabled={mode === null} onClick={() => send({ type: "judge", correct: true })}><Check/>Bonne réponse<kbd>V</kbd></button>
        <button className="qp-control negative big" disabled={mode === null} onClick={() => send({ type: "judge", correct: false })}><X/>Erreur<kbd>X</kbd></button>
      </div>}
    </>}
  </div>;
}

export function IntroductionsPanel(props: PanelProps) {
  const { bank, game, send } = props;
  const a = game.introductions;
  const player = bank.players.find(p => p.id === a.player);
  return <div className="qp-stack">
    <People bank={bank} choose={player => send({ type: "present", player })} selected={a.player}
      info={id => `${a.done.filter(key => key.startsWith(id + ":")).length} / 3`}/>
    {player ? <>
      <div className="qp-row qp-player-title"><h3>{player.theme}</h3>
        <button className="qp-control" onClick={() => send({ type: "present", player: player.id })}>Rejouer le portrait</button></div>
      {a.slot === null && <p className="qp-hint">{player.bio}</p>}
      <div className="qp-row qp-spread">
        {player.questions.map((_, slot) => {
          const done = a.done.includes(keyFor(player.id, slot));
          return <button key={slot} className="qp-control" data-selected={a.slot === slot} disabled={done || a.slot === slot}
            onClick={() => send({ type: "pick", slot: slot as Mode })}>{done && <Check/>}Question {slot+1}</button>;
        })}
      </div>
      <QuestionPanel {...props}/>
    </> : <p className="qp-callout">Choisir un candidat pour lancer son portrait à l’antenne.</p>}
  </div>;
}

function PickTheme({ game, bank, send }: PanelProps) {
  const [player, setPlayer] = useState(bank.players.find(p => p.role !== "presenter")!.id);
  const [giver, setGiver] = useState("");
  const [index, setIndex] = useState<number | null>(null);
  const { used, done } = game.board;
  const { rules } = bank;
  const noCredit = !!giver && used[giver][0] >= rules.jokers[0];
  return <div className="qp-stack">
    <div className="qp-row qp-spread">
      <PlayerSelect bank={bank} value={player} label="Candidat qui répond" onChange={id => { setPlayer(id); if (id === giver) setGiver(""); }}/>
      <PlayerSelect bank={bank} value={giver} exclude={player} label="Donneur du thème" none="Sans attribution" onChange={setGiver}/>
    </div>
    <div className="qp-credits">{jokers.map((label, i) => <span key={label} data-empty={rules.jokers[i] <= used[i === 0 && giver ? giver : player][i]}>
      {label} <b>{used[i === 0 && giver ? giver : player][i]}/{rules.jokers[i]}</b></span>)} <small>utilisés</small></div>
    <div className="qp-board-pick">{bank.themes.map((t, i) => <button className="qp-control" key={i}
      data-selected={index === i} disabled={done.includes(i)} onClick={() => setIndex(i)}>
      <b>{done.includes(i) ? "✓" : num(i+1)}</b>{t.name}</button>)}</div>
    <div className="qp-row qp-player-title"><small className="qp-hint">{noCredit ? "Le donneur n’a plus de joker." :
      giver ? `Erreur · ${scoreText(rules.transfer)} pour le donneur` : `${31 - done.length} / 31 disponibles`}</small>
      {done.length === 31 && <button className="qp-control primary" onClick={() => send({ type:"scene", scene:"ranking" })}>Afficher le classement</button>}
      {done.length < 31 && <button className="qp-control primary" disabled={index === null || noCredit}
        onClick={() => index !== null && send({ type: "assign", index, player, giver: giver || null })}>
        {giver ? <Gift/> : <ArrowRight/>}{giver ? "Attribuer le thème" : "Jouer le thème"}
      </button>}</div>
  </div>;
}

export function ThemesPanel(props: PanelProps) {
  const { game, bank, send } = props;
  const { turn, used } = game.board;
  if (!turn) return <PickTheme {...props}/>;
  const { player, index, giver, reserve, joker, prompt } = turn;
  const name = (id: string) => bank.players.find(p => p.id === id)?.name;
  const left = (i: 1 | 2) => Math.max(0, bank.rules.jokers[i] - used[player][i]);
  const needsReserve = joker === "double" && !reserve;
  return <div className="qp-stack">
    <div className="qp-row qp-player-title"><h3>{num(index+1)} · {bank.themes[index].name}</h3>
      <strong>{giver && `${name(giver)} → `}{name(player)}</strong></div>
    {!prompt.visible && !joker && <div>
      <button className="qp-control" onClick={() => send({ type: "cancelTheme" })}>Annuler la sélection</button>
    </div>}
    <div className="qp-row">
      <span className="qp-hint">{reserve ? "Réserve" : "Principale"}{joker && ` · ${joker === "swap" ? jokers[1] : jokers[2]}`}</span>
      {!joker && <>
        <button className="qp-control" onClick={() => send({ type: "swap" })} disabled={!prompt.visible || !!prompt.result || !left(1)}>
          <Shuffle/>Changer ({left(1)})</button>
        <button className="qp-control" onClick={() => send({ type: "double" })} disabled={!prompt.visible || !left(2)}>
          <Repeat2/>Deuxième chance ({left(2)})</button>
      </>}
      {giver && <small className="qp-hint">En cas d’erreur · {scoreText(joker === "double" && reserve ? bank.rules.secondTransfer : bank.rules.transfer)} pour {name(giver)}</small>}
    </div>
    <QuestionPanel {...props}/>
    {prompt.result && <button className="qp-control primary" onClick={() => send({ type: needsReserve ? "reserve" : "close" })}>
      {needsReserve ? "Passer à la réserve" : "Terminer le thème"}<ArrowRight/></button>}
  </div>;
}
