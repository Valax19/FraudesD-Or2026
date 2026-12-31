"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Plus, Trash2, Upload } from "lucide-react";
import { type Bank, type Player, type Question, type Rules, type Cards, cardKeys, cardLabels, jokers, layers, modes, variants } from "@/lib/quiz/model";
import { countries, countryName } from "@/lib/quiz/countries";
import { blankQuestion } from "@/lib/quiz/imports";
import { num } from "@/lib/quiz/helpers";
import { Portrait } from "./Portrait";
import { uploadLogo, uploadPortrait, uploadTracks } from "./importMedia";
import { SoundCheck } from "./SoundCheck";

export type EditorProps = {
  bank: Bank;
  edit: (change: (bank: Bank) => void) => void;
  notice: (message: string) => void;
  working: (message: string) => void;
};
function Field({ label, value, set, max = 80, area = false, hint }: {
  label: string; value: string; set: (value: string) => void; max?: number; area?: boolean; hint?: string;
}) {
  const common = { value, maxLength: max, placeholder: hint };
  return <label className="qp-field">{label}
    {area ? <textarea {...common} onChange={e => set(e.target.value)}/> :
      <input {...common} onChange={e => set(e.target.value)} />}
  </label>;
}
function NumberBox({ name, value, set, max = 100, min = 0 }: {
  name: string; value: number; set: (n: number) => void; min?: number; max?: number;
}) {
  return <label className="qp-field">{name}
    <input type="number" step={1} min={min} max={max} value={Number.isNaN(value) ? "" : value}
      onChange={e => set(e.target.valueAsNumber)}/>
  </label>;
}

const flags = countries.map(code => ({ code, name: countryName(code) })).sort((a,b) => a.name.localeCompare(b.name, "fr"));

function CardsForm({ player, change, working, notice }: Pick<EditorProps, "working" | "notice"> & { player: Player; change: (update: (player: Player) => void) => void }) {
  const cards = player.cards;
  if (!cards) return <button className="qp-control" onClick={() => change(p => {
    p.cards = {
      classique: { general: 75, INT: 75, SAL: 75, MOT: 75, RIG: 75 },
      gaming: { general: 75, AIM: 75, HAB: 75, REF: 75, TAL: 75 },
      soiree: { general: 75, ALC: 75, DRA: 75, MUS: 75, CHA: 75 },
    };
  })}><Plus/>Ajouter les trois cartes</button>;
  return <div className="qp-stack">
    <h3>Indices de la révélation</h3>
    <div className="qp-edit-grid thirds">
      <label className="qp-field">Drapeau
        <select value={player.country ?? ""} onChange={e => change(p => {p.country = e.target.value || undefined;})}>
          <option value="">Aucun</option>
          {flags.map(f => <option key={f.code} value={f.code}>{f.name}</option>)}
        </select>
      </label>
      <Field label="Région d’origine" max={40} value={player.region ?? ""} set={v => change(p => {p.region = v || undefined;})}/>
      <Field label="Club de football favori" max={40} value={player.club ?? ""} set={v => change(p => {p.club = v || undefined;})}/>
    </div>
    <div className="qp-edit-grid">
      {(["regionLogo","clubLogo"] as const).map(key => {
        const label = key === "regionLogo" ? "Logo de la région" : "Logo du club";
        const id = player[key];
        return <div key={key} className="qp-stack">
          <strong>{label}</strong>
          <div className="qp-row">
            {id && <span role="img" aria-label={"Aperçu · " + label}
              style={{width:84,height:76,background:"url(/api/quiz/media/"+id+") center/contain no-repeat"}}/>}
            <label className="qp-file-pick"><Upload/>{id ? "Remplacer" : "Importer"}
              <input aria-label={label} type="file" accept="image/png,image/webp,image/jpeg" onChange={async e => {
                const file = e.target.files?.[0];
                if (!file) return;
                e.target.value = "";
                try {
                  working("Envoi du logo…");
                  const next = await uploadLogo(file);
                  change(p => {p[key] = next;});
                } catch (error) { notice(error instanceof Error ? error.message : "Logo illisible."); }
                finally { working(""); }
              }}/>
            </label>
            {id && <button className="qp-control negative" aria-label={"Supprimer · " + label}
              onClick={() => change(p => {delete p[key];})}><Trash2/>Supprimer</button>}
          </div>
        </div>;
      })}
    </div>
    <p className="qp-hint">PNG ou WebP transparent conseillé · JPEG accepté · 12 Mo maximum. Logos communs aux trois cartes.</p>
    <p className="qp-hint">Facultatif · les indices vides laissent place aux ornements de la collection.</p>
    {cardKeys.map((key, index) => {
      const values: Record<string, number> = cards[key];
      return <div key={key} className="qp-stack">
        <h3>{variants[index]}</h3>
        <div className="qp-edit-grid thirds">{[["general", "Note générale"], ...cardLabels[index]].map(([stat, label]) =>
          <NumberBox key={stat} name={label} value={values[stat]} max={99} set={value => change(p => {
            const next = p.cards as Cards;
            Object.assign(next[key], { [stat]: value });
          })}/>)}</div>
      </div>;
    })}
    <button className="qp-control negative" onClick={() => {
      if (confirm("Retirer les trois cartes de ce candidat ?")) change(p => { delete p.cards; });
    }}><Trash2/>Retirer les cartes</button>
  </div>;
}
function QuestionForm({ card, change }: { card: Question; change: (update: (card: Question) => void) => void }) {
  return <div className="qp-stack">
    <Field label="Énoncé" area value={card.text} max={240} set={text => change(q => { q.text = text; })}/>
    <Field label="Réponse correcte" max={65} value={card.answer} set={text => change(q => {
      for (const mode of ["gorgée", "shot"] as const) {
        const index = q[mode].indexOf(q.answer);
        if (index >= 0) q[mode][index] = text;
      }
      q.answer = text;
    })}/>
    {(["gorgée", "shot"] as const).map(key => <div key={key} className="qp-choice-block">
      <div className="qp-row qp-player-title"><b>{key === "gorgée" ? "Gorgée" : "Shot"}</b>
        <small>{card.answer && card[key].includes(card.answer) ? "✓ Bonne réponse incluse" : "Insérer la réponse exacte"}</small></div>
      <div className="qp-edit-grid">{card[key].map((value, i) => <Field label={`${key === "gorgée" ? "Gorgée" : "Shot"} ${String.fromCharCode(i+65)}`}
        max={65} key={i} value={value} set={text => change(q => { q[key][i] = text; })}/>)}</div>
    </div>)}
    <p className="qp-hint">La réponse doit figurer une fois dans chaque liste. Cul sec se joue sans proposition.</p>
  </div>;
}

function OralForm({ list, change, max = 100 }: { max?: number; list: Bank["final"]; change: (update: (list: Bank["final"]) => void) => void }) {
  return <div className="qp-stack">
    <p className="qp-callout">Ces fiches sont réservées au présentateur. La lecture orale reste possible quand la liste est vide.</p>
    {list.map((card, i) => <article className="qp-oral-card" key={i}>
      <div className="qp-row qp-player-title"><strong>Fiche {num(i+1)}</strong><div className="qp-row">
        {[-1,1].map(delta => <button key={delta} className="qp-control" disabled={!list[i+delta]}
          aria-label={delta < 0 ? "Monter" : "Descendre"} onClick={() => change(l => { [l[i], l[i+delta]] = [l[i+delta], l[i]]; })}>
          {delta < 0 ? <ArrowUp/> : <ArrowDown/>}</button>)}
        <button className="qp-control" aria-label="Retirer la fiche" onClick={() => change(l => {l.splice(i,1);})}><Trash2/></button>
      </div></div>
      <Field label="Question et indices" max={1200} area value={card.text} set={text => change(l => {l[i].text = text;})}/>
      <Field label="Réponse" value={card.answer} max={250} set={answer => change(l => {l[i].answer = answer;})}/>
    </article>)}
    <button className="qp-control" disabled={list.length >= max} onClick={() => change(l => {l.push({ text:"", answer:"" });})}><Plus/>Ajouter une fiche</button>
  </div>;
}

export function PlayerForm({ bank, edit, notice, working }: EditorProps) {
  const [index, setIndex] = useState(0);
  const [tab, setTab] = useState(0);
  const p = bank.players[index];
  const change = (f: (player: Player) => void) => edit(b => f(b.players[index]));
  const addPlayer = () => {
    const id = "p-" + crypto.randomUUID();
    edit(b => {b.players.push({ id, name: "Candidat " + (b.players.length+1), portrait: b.players.length % 8, photo:null, bio:"",
      theme:"", questions:[blankQuestion(), blankQuestion(), blankQuestion()] });});
    setIndex(bank.players.length);
    setTab(0);
  };
  return <>
    <div className="qp-row qp-spread">
      <label className="qp-field">Candidat
        <select value={index} onChange={e => { setIndex(Number(e.target.value)); setTab(0); }}>
          {bank.players.map((v, i) => <option value={i} key={v.id}>{(v.name || "Sans pseudo") + (v.role === "presenter" ? " · Présentateur" : "")}</option>)}
        </select>
      </label>
      <button className="qp-control qp-end" onClick={addPlayer} disabled={bank.players.length >= 16}><Plus/>Ajouter un candidat</button>
    </div>
    <div className="qp-row qp-tabs">
      {["Portrait", "Question 1", "Question 2", "Question 3", "Cartes"].map((item, i) =>
        <button key={i} className="qp-control" data-selected={tab === i} onClick={() => setTab(i)}>{item}</button>)}
    </div>
    {tab === 0 ? <>
      <div className="qp-portrait-form">
        <Portrait face={p}/>
        <div className="qp-stack">
          <label className="qp-field">Rôle dans l’émission
            <select value={p.role ?? "candidate"} onChange={event => change(profile => {
              profile.role = event.target.value === "presenter" ? "presenter" : "candidate";
            })}>
              <option value="candidate">Candidat</option>
              <option value="presenter">Présentateur</option>
            </select>
          </label>
          <Field label="Pseudo" value={p.name} set={name => change(p => {p.name = name;})} max={22}/>
          <div className="qp-row">
            <label className="qp-file-pick"><Upload/>Charger un portrait
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => {
                const file = e.target.files?.[0];
                if (!file) return;
                e.target.value = "";
                try {
                  working("Envoi du portrait…");
                  const id = await uploadPortrait(file);
                  change(person => {person.photo = id;});
                } catch (error) { notice(error instanceof Error ? error.message : "Photo illisible."); }
                finally { working(""); }
              }}/>
            </label>
            <button className="qp-control" onClick={() => change(player => {
              player.photo = null;
              player.portrait = (player.portrait + 1) % 8;
            })}>Changer d’avatar</button>
          </div>
          <small className="qp-hint">JPEG, PNG ou WebP. Cadrage carré centré.</small>
        </div>
      </div>
      <Field label="Présentation à l’antenne" area max={300} value={p.bio} set={text => change(v => {v.bio = text;})}/>
      <div className="qp-edit-grid">
        <Field label="Thème personnel" value={p.theme} max={48} set={text => change(v => {v.theme = text;})}/>
      </div>
      <div><button className="qp-control negative" disabled={bank.players.length <= 2} onClick={() => {
        if (confirm(`Retirer ${p.name} et ses questions de la banque en cours d’édition ?`)) {
          edit(b => { b.players.splice(index, 1); });
          setIndex(0);
        }
      }}><Trash2/>Retirer ce candidat</button></div>
    </> : tab === 4 ? <CardsForm player={p} change={change} working={working} notice={notice}/> :
      <QuestionForm card={p.questions[tab-1]} change={fn => change(v => fn(v.questions[tab-1]))}/>}
  </>;
}

export function ThemeForm({ bank, edit }: EditorProps) {
  const [index, setIndex] = useState(0);
  const [slot, setSlot] = useState(0);
  const theme = bank.themes[index];
  function select(index: number) { setIndex(index); setSlot(0); }
  return <>
    <div className="qp-row qp-theme-switch">
      <button className="qp-control" aria-label="Thème précédent" disabled={!index} onClick={() => select(index-1)}><ChevronLeft/></button>
      <select aria-label="Choisir le thème" value={index} onChange={e => select(Number(e.target.value))}>
        {bank.themes.map((v, i) => <option key={i} value={i}>{num(i+1)} · {v.name}</option>)}
      </select>
      <button className="qp-control" aria-label="Thème suivant" disabled={index === 30} onClick={() => select(index+1)}><ChevronRight/></button>
    </div>
    <Field label="Nom du thème" max={32} value={theme.name} set={name => edit(b => {b.themes[index].name = name;})}/>
    <div className="qp-row qp-tabs">{["Principale", "Réserve"].map((name, i) =>
      <button key={name} className="qp-control" data-selected={slot === i} onClick={() => setSlot(i)}>{name}</button>)}</div>
    <QuestionForm card={theme.questions[slot]} change={fn => edit(b => fn(b.themes[index].questions[slot]))}/>
  </>;
}

export function FourForm({ bank, edit }: EditorProps) {
  const [index, setIndex] = useState(0);
  const { mystery, topics } = bank.four;
  return <>
    <div className="qp-edit-grid">
      <label className="qp-field">Thème à modifier
        <select value={index} onChange={e => setIndex(Number(e.target.value))}>
          {topics.map((item, i) => <option value={i} key={i}>{num(i+1)} · {item.name} ({item.oral.length})</option>)}
        </select>
      </label>
      <label className="qp-field">Thème mystère
        <select value={mystery} onChange={e => { const i = Number(e.target.value); edit(b => { b.four.mystery = i; }); }}>
          {topics.map((item, i) => <option value={i} key={i}>{num(i+1)} · {item.name}</option>)}
        </select>
      </label>
    </div>
    <Field label={index === mystery ? "Titre secret du thème" : "Nom du thème"} value={topics[index].name} max={48}
      set={v => edit(b => { b.four.topics[index].name = v; })}/>
    {bank.archivedTopics?.length && <p className="qp-callout">Les thèmes au-delà des six premiers figurent dans l’export JSON sous archivedTopics.</p>}
    {topics[index].oral.length === 0 && <p className="qp-hint">Aucune fiche pour ce thème. Prévoir une lecture sur papier ou ajouter les questions ci-dessous.</p>}
    <OralForm key={index} list={topics[index].oral} change={fn => edit(b => fn(b.four.topics[index].oral))}/>
  </>;
}

export function FinalForm({ bank, edit }: EditorProps) {
  return <OralForm max={200} list={bank.final} change={fn => edit(b => fn(b.final))}/>;
}

export function MusicForm({ bank, edit, working, notice }: EditorProps) {
  const [index, setIndex] = useState(0);
  const [files, setFiles] = useState<(File | null)[]>([null,null,null,null,null]);
  const [start, setStart] = useState(bank.songs[0]?.source?.start ?? 0);
  const [length, setLength] = useState(bank.songs[0]?.source?.length ?? 45);
  const [name, setName] = useState("");
  const [author, setAuthor] = useState("");
  const song = bank.songs[index];
  const select = (i: number) => {
    setIndex(i); setFiles([null,null,null,null,null]); setName(""); setAuthor("");
    setStart(bank.songs[i]?.source?.start ?? 0);
    setLength(bank.songs[i]?.source?.length ?? 45);
  };
  async function submit() {
    try {
      working("Préparation audio…");
      const tracks = await uploadTracks(files.filter((file): file is File => !!file), start, length, working);
      const title = song?.title ?? name;
      const artist = song?.artist ?? author;
      const names = files.map(file => file!.name);
      edit(b => { b.songs[index] = { title, artist, tracks, source: {
        files: [names[0], names[1], names[2], names[3], names[4]], start, length,
      } }; });
      select(index);
      setStart(start);
      setLength(length);
    } catch (error) {
      notice(error instanceof Error ? error.message : "Import audio impossible.");
    } finally { working(""); }
  }
  return <>
    <label className="qp-field">Bibliothèque
      <select value={index} onChange={e => select(Number(e.target.value))}>
        {bank.songs.map((v, i) => <option key={i} value={i}>{num(i+1)} · {v.title} — {v.artist}</option>)}
        {bank.songs.length < 100 && <option value={bank.songs.length}>+ Nouveau morceau</option>}
      </select>
    </label>
    <div className="qp-edit-grid">
      <Field label="Titre" value={song?.title ?? name} set={title => song ? edit(b => {b.songs[index].title = title;}) : setName(title)}/>
      <Field label="Artiste" value={song?.artist ?? author} set={artist => song ? edit(b => {b.songs[index].artist = artist;}) : setAuthor(artist)}/>
    </div>
    {song && <div className="qp-row qp-player-title"><b>{song.tracks === "demo" ? "5 signaux synthétiques" : song.tracks ? "5 pistes enregistrées" : "5 pistes à associer"}</b>
      <button className="qp-control negative" onClick={() => {
        if (confirm("Retirer ce morceau de la banque ?")) { edit(b => {b.songs.splice(index,1);}); select(0); }
      }}><Trash2/>Retirer le morceau</button></div>}
    {song?.tracks && <SoundCheck key={index + "-" + String(song.tracks)} tracks={song.tracks}/>}
    <p className="qp-callout">Importer cinq fichiers calés sur le même départ, silences compris. Les pistes seront coupées à la même longueur, dans la limite de la plus courte et de 60 secondes. Format de lecture WAV mono 32 kHz.</p>
    <div className="qp-edit-grid">
      <NumberBox name="Départ en secondes" value={start} set={setStart} max={7200}/>
      <NumberBox name="Durée maximale en secondes" value={length} set={setLength} min={1} max={60}/>
    </div>
    {song?.source && <div><label className="qp-file-pick"><Upload/>Associer les fichiers par nom
      <input type="file" multiple accept="audio/*" aria-label="Associer les fichiers par nom" onChange={e => {
        const selected = Array.from(e.target.files ?? []);
        e.target.value = "";
        const matched = song.source!.files.map(name => selected.find(file => file.name === name) ?? null);
        setFiles(matched);
        const missing = song.source!.files.filter((_, i) => !matched[i]);
        notice(missing.length ? "Fichiers manquants · " + missing.join(", ") : "");
      }}/></label></div>}
    <div className="qp-files">{layers.map((layer, i) => <label key={i}>
      <b>{i+1} · {layer}</b>
      <span>{files[i]?.name ?? song?.source?.files[i] ?? "Choisir un fichier"}</span><Upload/>
      <input key={index} type="file" accept="audio/*" aria-label={layer}
        onChange={e => {const f = e.target.files?.[0] ?? null; setFiles(old => old.map((v, k) => k === i ? f : v));}}/>
    </label>)}</div>
    <button className="qp-control" disabled={files.some(f => !f) || !(song?.title ?? name).trim() || !(song?.artist ?? author).trim()}
      onClick={submit}><Upload/>{song?.tracks ? "Remplacer les cinq pistes" : "Importer les cinq pistes"}</button>
    <small className="qp-hint">Chaque import envoie les extraits dans la base. Enregistrer ensuite la banque pour les affecter à la partie. Environ {Number.isFinite(length) ? (length * .32).toFixed(1) : "—"} Mo par morceau.</small>
  </>;
}

export function RulesForm({ bank, edit }: EditorProps) {
  const config = bank.rules;
  const change = (f: (rules: Rules) => void) => edit(b => f(b.rules));
  return <>
    <h3>Présentations et thèmes</h3>
    <div className="qp-edit-grid thirds">{modes.map((label, i) => <NumberBox key={i} name={label + " · points"} value={config.modes[i]} set={v => change(r => { r.modes[i] = v; })}/>)}</div>
    <h3>Jokers par candidat</h3>
    <div className="qp-edit-grid thirds">{jokers.map((label, i) => <NumberBox key={i} name={label} max={31} value={config.jokers[i]} set={v => change(r => { r.jokers[i] = v; })}/>)}</div>
    <div className="qp-edit-grid">
      <NumberBox name="Donneur · échec simple ou changement" value={config.transfer} set={v => change(r => { r.transfer = v; })}/>
      <NumberBox name="Donneur · échec sur deuxième chance" value={config.secondTransfer} set={v => change(r => { r.secondTransfer = v; })}/>
    </div>
    <h3>Blind test</h3>
    <div className="qp-edit-grid thirds">{[...layers,"Bonus artiste"].map((label, i) =>
      <NumberBox name={label} key={i} value={i < 5 ? config.music[i] : config.artist} set={v => change(r => { if (i < 5) r.music[i] = v; else r.artist = v; })}/>)}</div>
    <h3>Le 4 à la suite</h3>
    <div className="qp-edit-grid thirds"><NumberBox name="Durée (s)" value={config.streakSeconds} min={1} max={300} set={v => change(r => { r.streakSeconds = v; })}/>
      {config.streak.map((n, i) => <NumberBox key={i} name={`Série de ${i} · points`} value={n} set={v => change(r => {r.streak[i] = v;})}/>)}
    </div>
    <h3>Finale</h3>
    <div className="qp-edit-grid thirds">
      {config.zones.map((n, i) => <NumberBox key={i} name={`Zone ${4-i} · durée (s)`} min={1} max={300} value={n} set={v => change(r => {r.zones[i] = v;})}/>)}
      <NumberBox name="Points pour gagner" min={1} max={999} value={config.target} set={v => change(r => {r.target = v;})}/>
    </div>
    <p className="qp-hint">Les barèmes modifiés s’appliquent aux validations suivantes. Les points déjà attribués restent acquis.</p>
  </>;
}
