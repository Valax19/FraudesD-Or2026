"use client";

import { useState } from "react";
import { ArrowRight, BellRing, Check, ChevronsRight, Eye, Hand, Pause, Play, RotateCcw, Square, X } from "lucide-react";
import { keyFor, num, ranking, scoreText, signed } from "@/lib/quiz/helpers";
import { layers, type Side } from "@/lib/quiz/model";
import { elapsed, mmss, runningClock, secondsText, timeLimit, zoneAt } from "@/lib/quiz/time";
import { People, PlayerSelect, PrivateLine, type PanelProps } from "./Operator";
import { Portrait } from "./Portrait";
import { useNow } from "./useShow";

function TimeReadout({ game, bank, offset }: PanelProps) {
  const clock = runningClock(game)!;
  const now = useNow(offset, clock.started !== null);
  const limit = timeLimit(game.round, bank.rules);
  const ms = elapsed(clock, now);
  if (game.round === 3) return <strong className="qp-readout">{mmss(ms)}</strong>;
  return <div className="qp-time-box">
    <strong className="qp-readout" data-urgent={limit - ms < 5000}>{secondsText(limit-ms)}<small> s</small></strong>
    {game.round === 5 && <div className="qp-zone-meter">{bank.rules.zones.map((_, i) =>
      <b key={i} data-on={4-i === zoneAt(bank.rules.zones, ms)}>{4-i}</b>)}</div>}
  </div>;
}

function Transport(props: PanelProps) {
  const { game, send } = props;
  const clock = runningClock(game)!;
  const running = clock.started !== null;
  const music = game.round === 3;
  const disabled = game.round === 5 && (game.duel.buzz !== null || game.duel.settled);
  return <div className="qp-transport">
    <TimeReadout {...props}/>
    <div className="qp-row">
      <button className="qp-control primary" disabled={disabled} onClick={() => send({ type: "timer", action: running ? "pause" : "start" })}>
        {running ? <Pause/> : <Play/>}{running ? "Pause" : clock.elapsed ? "Reprendre" : music ? "Lecture" : "Démarrer"}<kbd>Espace</kbd>
      </button>
      <button className="qp-control" disabled={disabled} onClick={() => send({ type: "timer", action: "reset" })}>
        {music ? <Square/> : <RotateCcw/>}{music ? "Arrêt" : "Réinitialiser"}<kbd>R</kbd>
      </button>
      {music && <button className="qp-control" onClick={() => send({ type: "timer", action: "restart" })}><RotateCcw/>Relancer</button>}
    </div>
  </div>;
}

function TrackAnswer({ game, send, bank }: PanelProps) {
  const [title, setTitle] = useState(false);
  const [artist, setArtist] = useState(false);
  const m = game.music;
  const name = (id: string) => bank.players.find(p => p.id === id)?.name;
  return <div className="qp-stack">
    {m.titleBy && m.artistBy ? <p className="qp-callout">Titre et artiste trouvés. Révéler le morceau pour passer au suivant.</p> :
      <People bank={bank} choose={player => send({ type: "respond", player })} selected={m.player}
        disabled={id => m.attempts.includes(keyFor(id, m.layer))}/>}
    {m.player && <div className="qp-row">
      <label className="qp-check"><input type="checkbox" checked={title} disabled={!!m.titleBy} onChange={e => setTitle(e.target.checked)}/>Titre +{bank.rules.music[m.layer-1]}</label>
      <label className="qp-check"><input type="checkbox" checked={artist} disabled={!!m.artistBy} onChange={e => setArtist(e.target.checked)}/>Artiste +{bank.rules.artist}</label>
      <button className={`qp-control ${title || artist ? "positive" : "negative"}`}
        onClick={() => send({ type: "track", title, artist })}>{title || artist ? "Valider les points" : "Réponse incorrecte"}</button>
    </div>}
    {(m.titleBy || m.artistBy || m.last) && <div className="qp-credits">
      {m.last && <span>{name(m.last.recipient)} {signed(m.last.points)}</span>}
      {m.titleBy && <span>Titre · {name(m.titleBy)}</span>}{m.artistBy && <span>Artiste · {name(m.artistBy)}</span>}
    </div>}
  </div>;
}

export function MusicPanel(props: PanelProps) {
  const { bank, game, send } = props;
  const m = game.music;
  const song = m.song === null ? null : bank.songs[m.song];
  if (!song || m.solution) return <div className="qp-stack">
    <p className="qp-hint">Ouvrir la diffusion et y activer le son une fois. Le son est joué uniquement sur cet écran.</p>
    {!bank.songs.length && <p className="qp-callout">Ajouter un morceau dans Contenu → Blind test.</p>}
    {bank.songs.map((item, song) => <button key={song} disabled={m.done.includes(song) || !item.tracks} className="qp-control qp-song-pick"
      onClick={() => send({ type: "song", song })}><b>{num(song + 1)}</b>{item.title} · {item.artist}
      <small>{m.done.includes(song) ? "Joué" : item.tracks === "demo" ? "Signaux de démonstration" : item.tracks ? "5 pistes" : "Pistes à importer"}</small></button>)}
  </div>;
  return <div className="qp-stack">
    <div className="qp-row qp-player-title"><h3>{song.title} · {song.artist}</h3>
      <span className="qp-hint">Réponse privée</span></div>
    <Transport {...props}/>
    <div className="qp-ladder">{layers.map((layer, i) => <div data-on={m.layer > i} key={i}>
      <b>{scoreText(bank.rules.music[i])}</b><span>{layer}</span></div>)}</div>
    <button className="qp-control" disabled={m.layer === 5} onClick={() => send({ type: "layer" })}>
      {m.layer === 5 ? "Toutes les pistes sont actives" : "Ajouter · " + layers[m.layer]}<kbd>J</kbd></button>
    <TrackAnswer {...props} key={`${m.player}-${m.layer}`}/>
    <button className="qp-control" onClick={() => send({ type: "answerSong" })}><Eye/>Révéler et terminer le morceau</button>
  </div>;
}

function TopicChoice({ bank, game, send }: PanelProps) {
  const s = game.streak;
  const [picked, setPicked] = useState<number | null>(null);
  const used = Object.values(s.used);
  return <div className="qp-stack">
    <p className="qp-hint">{s.player ? "Sélection privée. Valider pour envoyer le thème à l’antenne." : "Choisir le candidat, puis confirmer son thème."}</p>
    <div className="qp-six-controls">{bank.four.topics.map((topic, index) =>
      <button key={index} className="qp-control" data-selected={picked === index} disabled={!s.player || used.includes(index)}
        onClick={() => setPicked(index)}>
        <small>{used.includes(index) ? "Joué" : bank.four.mystery === index ? "✦ Mystère" : num(index+1)}</small>
        {topic.name}{!topic.oral.length && <small>Sans fiche</small>}
      </button>)}</div>
    <button className="qp-control primary" disabled={picked === null || used.includes(picked)}
      onClick={() => send({ type:"chooseTopic", index:picked })}>Valider le thème</button>
  </div>;
}

export function StreakPanel(props: PanelProps) {
  const { bank, game, send } = props;
  const s = game.streak;
  const p = bank.players.find(item => item.id === s.player);
  const finished = !!p && p.id in s.results;
  const running = s.clock.started !== null;
  const topic = s.topic === null ? null : bank.four.topics[s.topic];
  const questionIndex = s.cursor < (topic?.oral.length ?? 0) ? s.cursor : s.pending[0];
  const oral = topic?.oral[questionIndex];
  return <div className="qp-stack">
    <People bank={bank} selected={s.player} choose={player => send({ type: "streakPlayer", player })}
      disabled={id => id in s.results || (!finished && (running || !!s.cursor || !!s.clock.elapsed))}
      info={id => id in s.results ? `Série · ${s.results[id]}` : "À jouer"}/>
    {!topic && <TopicChoice {...props} key={s.player}/>}
    {p && topic && <><div className="qp-row qp-player-title">
      <h3>{p.name} · {topic.name}</h3>
      <div className="qp-series">{[1,2,3,4].map(n => <b data-on={s.current >= n} key={n}>{n}</b>)}</div>
      <strong>Record {s.best}/4 · {scoreText(bank.rules.streak[s.best])}</strong>
    </div>
    {finished ? <p className="qp-callout">Passage terminé. Points enregistrés pour {p.name}.</p> : <>
      {!running && !s.cursor && !s.clock.elapsed && <button className="qp-control" onClick={() => send({ type:"chooseTopic", index:null })}>Changer de thème</button>}
      <Transport {...props}/>
      <div className="qp-row qp-spread">
        <button className="qp-control positive big" disabled={!running} onClick={() => send({ type: "hit", hit: "good" })}><Check/>Juste<kbd>V</kbd></button>
        <button className="qp-control negative big" disabled={!running} onClick={() => send({ type: "hit", hit: "wrong" })}><X/>Erreur<kbd>X</kbd></button>
        <button className="qp-control big" disabled={!running} onClick={() => send({ type: "hit", hit: "pass" })}><ChevronsRight/>Passe<kbd>P</kbd></button>
      </div>
      <div className="qp-row qp-player-title"><span className="qp-hint">{oral ? `Fiche orale ${num(questionIndex + 1)} · privée` : "Aucune fiche disponible"}</span>
        <button className="qp-control" onClick={() => send({ type: "timer", action: "finish" })}>Terminer et noter</button></div>
      {oral ? <PrivateLine {...oral}/> : <p className="qp-callout">Aucune question à proposer. Terminer le passage.</p>}
    </>}</>}
    {!running && !!Object.keys(s.used).length && <details>
      <summary>Corriger les thèmes joués</summary>
      <div className="qp-row">{Object.entries(s.used).map(([id,index]) =>
        <button key={id} className="qp-control" onClick={() => {
          if (confirm("Rendre ce thème disponible pour un autre passage ? Les scores restent inchangés.")) void send({ type:"freeTopic", index });
        }}>Rouvrir · {bank.four.topics[index].name} ({bank.players.find(p => p.id === id)?.name})</button>)}</div>
    </details>}
  </div>;
}

function Finalists({ bank, game, send }: PanelProps) {
  const order = ranking(bank, game);
  const [left, setLeft] = useState(order[0].id);
  const [right, setRight] = useState(order[1].id);
  return <div className="qp-stack">
    <p className="qp-callout">Les deux premiers du classement sont présélectionnés. En cas d’égalité, choisir les finalistes avant de lancer le duel.</p>
    <div className="qp-row qp-spread">
      <PlayerSelect bank={bank} value={left} label="À gauche" onChange={setLeft}/>
      <PlayerSelect bank={bank} value={right} label="À droite" onChange={setRight}/>
    </div>
    <button className="qp-control primary big" disabled={left === right}
      onClick={() => send({ type: "pair", pair: [left, right] })}>Placer les finalistes<ArrowRight/></button>
  </div>;
}

export function DuelPanel(props: PanelProps) {
  const { bank, game, send } = props;
  const d = game.duel;
  const { pair } = d;
  if (!pair) return <Finalists {...props}/>;
  const oral = bank.final[d.cursor];
  const pending = d.buzz !== null && !d.settled;
  return <div className="qp-stack">
    <div className="qp-fighters">
      {pair.map((id, i) => {
        const p = bank.players.find(item => item.id === id)!;
        return <article key={id} data-hand={d.hand === i} data-buzz={d.buzz === i}>
          <div className="qp-row"><Portrait face={p}/><h3>{p.name}</h3><b>{d.scores[i]}</b></div>
          <div className="qp-row qp-spread">
            <button className="qp-control" onClick={() => send({ type: "hand", side: i as Side })} disabled={pending || d.settled || d.hand === i}>
              <Hand/>{d.hand === i ? "À la main" : "Donner la main"}</button>
            <button className="qp-control primary" aria-label={`Buzz ${p.name}`}
              disabled={d.clock.started === null || d.settled} onClick={() => send({ type: "buzz", side: i as Side })}>
              <BellRing/>Buzz<kbd>{i===0 ? "A" : "E"}</kbd><kbd>{i+1}</kbd>
            </button>
          </div>
        </article>;
      })}
    </div>
    <Transport {...props}/>
    {pending && <div className="qp-row qp-spread">
      <button className="qp-control positive big" onClick={() => send({ type: "decide", correct: true })}><Check/>Valider +{d.locked}<kbd>V</kbd></button>
      <button className="qp-control negative big" onClick={() => send({ type: "decide", correct: false })}><X/>Erreur et transfert<kbd>X</kbd></button>
    </div>}
    <div className="qp-row qp-player-title"><span className="qp-hint">Fiche {num(d.cursor+1)} · cible {scoreText(bank.rules.target)}</span>
      <button className="qp-control" disabled={pending || d.winner !== null} onClick={() => send({ type: "next" })}>Question suivante<kbd>N</kbd></button></div>
    {oral ? <PrivateLine {...oral}/> : <p className="qp-callout">Aucune fiche pour cette question. Continuer à l’oral.</p>}
  </div>;
}
