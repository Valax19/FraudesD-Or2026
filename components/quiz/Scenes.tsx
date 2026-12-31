import { Check, Crown, Disc3, Mic2, Music2, Radio, X } from "lucide-react";
import { jokers, layers, modes, rounds } from "@/lib/quiz/model";
import type { Contestant, Screen } from "@/lib/quiz/display";
import { duration, elapsed, zoneAt } from "@/lib/quiz/time";
import { num, scoreText, signed } from "@/lib/quiz/helpers";
import { delay, Dial, Emblem, Halo } from "./Set";
import { Portrait } from "./Portrait";
import { useNow } from "./useShow";

type Props = { data: Screen };
const get = (data: Screen, id: string) => data.players.find(p => p.id === id)!;
const medals = ["I", "II", "III", "IV", "V"];

export function Opening() {
  return <section className="qp-opening">
    <Halo/>
    <div className="qp-main-title">
      <Emblem/>
      <h1><span>Questions</span><em>pour une</em><b>Fraude</b></h1>
      <p className="qp-cap">La grande soirée du 31 décembre</p>
    </div>
    <div className="qp-glint" />
  </section>;
}

export function Chapter({ data }: Props) {
  return <section className="qp-chapter">
    <Halo/>
    <b>{medals[data.round - 1]}</b>
    <div>
      <p className="qp-cap">{data.round === 5 ? "Grande finale" : "Manche " + num(data.round)}</p>
      <h1>{rounds[data.round - 1]}</h1>
      <div className="qp-chapters">{rounds.map((_, i) => <i key={i} className={data.round === i + 1 ? "is-gold" : ""}/>)}</div>
    </div>
    <div className="qp-glint"/>
  </section>;
}

export function Rank({ data }: Props) {
  const ordered = [...data.players].sort((a, b) => b.score - a.score);
  return <section className="qp-rank">
    <p className="qp-cap">Cumul des quatre premières manches</p><h1>Classement</h1>
    <div className="qp-rank-body" style={{ gridTemplateRows: `repeat(${ordered.length > 8 ? Math.ceil(ordered.length/2) : ordered.length}, minmax(0,1fr))` }}>
      {ordered.map((p, i) => {
        const pos = ordered.findIndex(item => item.score === p.score) + 1;
        return <article key={p.id} style={delay(.12 + i * .095)} className={pos === 1 ? "leader" : ""}>
          <b>{num(pos)}</b><Portrait face={p}/><strong>{p.name}</strong>{pos === 1 && <Crown/>}<span>{scoreText(p.score)}</span>
        </article>;
      })}
    </div>
  </section>;
}

function PersonLine({ face }: { face: Contestant }) {
  return <div className="qp-person-line"><Portrait face={face}/><b>{face.name}</b></div>;
}

function Result({ data, result }: Props & { result: NonNullable<NonNullable<Screen["question"]>["result"]> }) {
  return <div className={`qp-outcome ${result.correct ? "correct" : "wrong"}`}>
    {result.correct ? <Check/> : <X/>}
    <span>{result.correct ? "Bonne réponse" : "Mauvaise réponse"}</span>
    <i/><b>{get(data, result.recipient).name} {signed(result.points)}</b>
  </div>;
}

function QuizCard({ data }: Props) {
  const question = data.question;
  const intro = data.introduction;
  const turn = data.board?.turn;
  const player = intro?.id ?? turn?.player;
  if (!player) return null;
  const who = get(data, player);
  const title = intro?.theme ?? (turn && data.board?.themes[turn.index]);
  return <section className="qp-question">
    <header>
      <PersonLine face={who}/>
      <div><small className="qp-cap">{intro ? `Question ${(intro.slot ?? 0) + 1} sur 3` :
        turn?.reserve ? (turn.joker === "double" ? "Deuxième chance" : "Question de réserve") :
        turn?.giver ? "Attribué par " + get(data, turn.giver).name : "Thème choisi"}</small><h2>{title}</h2></div>
      <div className="qp-wager">
        {question && question.mode !== null ? <><b>{modes[question.mode]}</b><span>{scoreText(question.value ?? 0)}</span></> : <span>✦</span>}
      </div>
    </header>
    {question ? <div className="qp-question-body" key={question.visual ?? question.text}>
      {question.visual && <span role="img" aria-label="Drapeau à identifier"
        style={{ width:"16cqw", height:"12cqw", background:`url(/quiz/indice-${question.visual}.svg) center / contain no-repeat` }}/>}
      <h1 data-long={question.text.length > 140}>{question.text}</h1>
      {question.options.length > 0 && <div className="qp-answers">
        {question.options.map((answer, i) => <div key={answer} style={delay(i * .15)}
          data-ok={question.answer ? answer === question.answer : undefined} data-long={answer.length > 38}>
          <i>{String.fromCharCode(i + 65)}</i><span>{answer}</span>
        </div>)}
      </div>}
      {question.answer && !question.options.length && <div className="qp-solution">{question.answer}</div>}
      {question.result ? <Result data={data} result={question.result}/> :
        turn?.joker && <div className="qp-joker-label">{turn.joker === "swap" ? "Changement de question" : "Deuxième chance"}
          {turn.first && ` · ${signed(turn.first.points)} pour ${get(data, turn.first.recipient).name}`}</div>}
    </div> : <div className="qp-prelude"><Halo/><strong>?</strong>
      <p className="qp-cap">{turn?.reserve ? "La réserve" : "Question " + num((intro?.slot ?? 0) + 1)}</p></div>}
  </section>;
}

function Presentation({ data }: Props) {
  const intro = data.introduction;
  if (!intro) return <div className="qp-lineup">{data.players.map((face, i) =>
    <div className="qp-cast" style={delay(.09 * i)} key={face.id}><Portrait face={face}/><b>{face.name}</b></div>)}</div>;
  if (intro.slot !== null) return <QuizCard data={data}/>;
  const face = get(data, intro.id);
  return <section className="qp-bio">
    <div className="qp-bio-image"><Halo/><Portrait face={face}/></div>
    <div className="qp-bio-text"><p className="qp-cap">À la rencontre de</p>
      <h1 data-long={face.name.length > 11}>{face.name}</h1><p data-long={intro.bio.length > 220}>{intro.bio}</p>
      <div className="qp-specialty"><small className="qp-cap">Thème de prédilection</small><strong>{intro.theme}</strong>
      <div className="qp-tiny">{intro.done.map((done, i) => <i key={i} data-done={done}/>)}</div></div>
    </div>
  </section>;
}

function Board({ data }: Props) {
  const b = data.board!;
  const t = b.turn;
  if (data.question || t?.reserve) return <QuizCard data={data}/>;
  return <section className="qp-board">
    <div className="qp-board-title">
      {t ? <><span>{t.giver && `${get(data, t.giver).name}  →  `}{get(data, t.player).name}</span><b>{b.themes[t.index]}</b></> :
        <><span>{b.done.length === 31 ? "Les 31 thèmes ont été joués" : b.done.length === 30 ? "1 thème disponible" : `${31 - b.done.length} thèmes disponibles`}</span>
        <div>{jokers.map((label, k) => <small key={label}>{label} · {Object.values(b.used).reduce((sum, u) => sum + u[k], 0)}</small>)}</div></>}
    </div>
    <div className="qp-tiles">{b.themes.map((name, i) =>
      <div key={i} data-done={b.done.includes(i)} data-selected={t?.index === i} style={delay(i * .024)}>
        <small>{b.done.includes(i) ? <Check/> : num(i+1)}</small><b data-long={name.length > 21}>{name}</b>
      </div>)}</div>
  </section>;
}

function Blind({ data }: Props) {
  const m = data.music;
  const playing = m && m.clock.started !== null;
  const icons = [Radio, Music2, Disc3, Music2, Mic2];
  return <section className="qp-blind">
    <div className="qp-record-section">
      <Halo/><div className="qp-record" data-playing={!!playing}><div><Emblem/></div></div>
      <div className="qp-wave" data-playing={!!playing}>{Array.from({ length: 41 }, (_, i) =>
        <i key={i} style={{ ...delay(-(i % 7) * .17), animationDuration: .5 + i % 5 * .12 + "s" }}/>)}</div>
    </div>
    <div className="qp-blind-text">
      <p className="qp-cap">{m ? "Morceau " + num(m.index + 1) : "Cinq pistes · un morceau"}</p>
      {m?.answer ? <div className="qp-song-answer"><h1>{m.answer.title}</h1><h2>{m.answer.artist}</h2></div> :
        <><h1>{!m ? "À l’écoute" : m.titleBy && m.artistBy ? "Tout trouvé !" :
          m.titleBy ? "Reste l’artiste" : scoreText(m.value) + " en jeu"}</h1>
        {m && <p>{m.artistBy ? "Artiste trouvé" : <>Artiste <b>+{m.bonus}</b></>} {m.titleBy && " · Titre trouvé"}</p>}
        <div className="qp-layers">{layers.map((layer, i) => {
          const Icon = icons[i];
          return <div key={i} data-audible={!!m && m.layer > i}><Icon/><b>{layer}</b><span>{num(i+1)}</span></div>;
        })}</div></>}
      {m?.player ? <PersonLine face={get(data, m.player)}/> : m?.last && <Result data={data} result={m.last}/>}
    </div>
  </section>;
}

function Streak({ data, offset }: Props & { offset: number }) {
  const s = data.streak;
  const now = useNow(offset, s?.clock.started != null);
  const board = data.selection;
  if (board) return <section className="qp-six">
    {board.player ? <PersonLine face={get(data, board.player)}/> : <p className="qp-cap">Le 4 à la suite</p>}
    <h1>{board.topics.every(t => t.used) ? "Tous les thèmes ont été joués" : "Choix du thème"}</h1>
    <div>{board.topics.map(({ name, used }, i) =>
      <article key={i} style={delay(.07*i)} data-mystery={!name} data-used={used}>
        <small>{used ? "Joué" : name ? num(i+1) : "✦"}</small>
        <b>{name ?? "Thème mystère"}</b>
      </article>)}</div>
  </section>;
  if (!s) return <Chapter data={data}/>;
  const ms = elapsed(s.clock, now);
  const complete = s.finished || ms >= s.seconds * 1000;
  return <section className="qp-streak">
    <div className="qp-streak-main">
      <div className="qp-left-stat"><PersonLine face={get(data, s.player)}/>
        <small className="qp-cap">Thème</small><h2>{s.theme}</h2></div>
      <Dial elapsed={ms} total={s.seconds * 1000} label={complete ? (s.best === 4 ? "Réussite" : "Terminé") : "Secondes"} locked={complete}/>
      <div className="qp-right-stat"><small className="qp-cap">Meilleure série</small>
        <b>{s.best} <i>/ 4</i></b><strong>{scoreText(s.points)}</strong></div>
    </div>
    <div className="qp-lights">{[1, 2, 3, 4].map(n => <div key={n} data-lit={n <= s.current}><b>{n}</b></div>)}</div>
    <p className="qp-cap" key={s.cursor}>{complete ? s.best === 4 ? "Quatre à la suite !" : "Fin du passage" :
      s.last === "wrong" ? "Erreur" : s.last === "pass" ? "Passe" : s.clock.started !== null ? "Chrono en marche" : s.clock.elapsed ? "Chrono en pause" : "En place"}</p>
  </section>;
}

function Duel({ data, offset }: Props & { offset: number }) {
  const d = data.duel;
  const now = useNow(offset, d?.clock.started != null);
  if (!d) return <Chapter data={data}/>;
  const ms = elapsed(d.clock, now);
  const value = d.locked || zoneAt(d.zones, ms);
  const player = (index: 0 | 1) => {
    const face = get(data, d.pair[index]);
    return <article className="qp-duelist" data-hand={d.hand === index} data-buzz={d.buzz === index}>
      <div className="qp-duel-photo"><Portrait face={face}/><b key={d.scores[index]}>{d.scores[index]}</b></div>
      <h2>{face.name}</h2>
      <div className="qp-hand">{d.buzz === index ? (d.settled ? `+${scoreText(d.locked)}` : "Buzz !") :
        d.hand === index ? "À la main" : "En attente"}</div>
    </article>;
  };
  return <section className="qp-duel">
    {player(0)}
    <div className="qp-center-duel">
      <p className="qp-cap">Question {num(d.cursor + 1)} · Objectif {d.target}</p>
      <Dial elapsed={ms} total={duration(d.zones)} locked={d.buzz !== null} label={d.buzz !== null ? "Verrouillé" : "Secondes"}/>
      <div className="qp-zones">{[4,3,2,1].map(n => <b data-on={n === value} key={n}>{n}</b>)}</div>
      <p key={d.last}>{d.last === "good" ? "Bonne réponse" : !value ? "Temps écoulé" :
        d.buzz !== null ? `${scoreText(d.locked)} en jeu` : d.last === "wrong" && d.clock.started === null ? "La main change" : "Points en jeu"}</p>
    </div>
    {player(1)}
  </section>;
}

export function Victory({ data }: Props) {
  const d = data.duel;
  if (!d || d.winner === null) return null;
  const face = get(data, d.pair[d.winner]);
  return <section className="qp-victory">
    <Halo/><Crown/><p className="qp-cap">Victoire</p><Portrait face={face}/><h1>{face.name}</h1>
    <strong>{scoreText(d.scores[d.winner])} en finale</strong>
    <div className="qp-glint"/>
  </section>;
}

export function Play({ data, offset }: Props & { offset: number }) {
  if (data.round === 1) return <Presentation data={data}/>;
  if (data.round === 2) return <Board data={data}/>;
  if (data.round === 3) return <Blind data={data}/>;
  if (data.round === 4) return <Streak data={data} offset={offset}/>;
  return <Duel data={data} offset={offset}/>;
}
