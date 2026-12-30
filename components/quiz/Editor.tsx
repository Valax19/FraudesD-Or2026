"use client";

import { useEffect, useState } from "react";
import { Timer, AudioLines, Archive, BookOpen, Check, ChevronRight, Download, FileJson, ListMusic, RotateCcw, Save, Settings2, Upload, Users } from "lucide-react";
import { bankSchema, commandSchema, type Bank, type Control, type Snapshot } from "@/lib/quiz/model";
import { mergeSection, sections, type Section } from "@/lib/quiz/imports";
import { Empty } from "./Set";
import { Shell } from "./Operator";
import { SoundsForm } from "./SoundsForm";
import { FourForm, FinalForm, MusicForm, PlayerForm, RulesForm, ThemeForm, type EditorProps } from "./EditorFields";
import { type Operator, useShow } from "./useShow";
import "./editor.css";

const categories = [
  ["Candidats", Users, PlayerForm],
  ["Les 31 thèmes", BookOpen, ThemeForm],
  ["Blind test", ListMusic, MusicForm],
  ["4 à la suite", Timer, FourForm],
  ["Habillage sonore", AudioLines, SoundsForm],
  ["Fiches de finale", Archive, FinalForm],
  ["Règles et barèmes", Settings2, RulesForm],
  ["Import et sauvegardes", FileJson, null],
] as const;

function download(name: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `fraudes-${name}-${new Date().toISOString().replaceAll(":", "-").slice(0, 19)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

function problem(path: PropertyKey[], reason: string) {
  const labels: Record<string, string> = { players: "Candidats", themes: "Thèmes", bio: "Présentation", questions: "Questions",
    oral: "Fiche orale", final: "Finale", shot: "Shot", gorgée: "Gorgée", songs: "Morceaux", answer: "Réponse", name: "Nom",
    text: "Énoncé", theme: "Thème personnel", four: "4 à la suite", topics: "Thèmes communs", rules: "Règles" };
  const msg = reason.includes("Too small") ? "Champ manquant ou valeur insuffisante." :
    reason.includes("Too big") ? "Valeur trop grande." : reason;
  return path.map(k => typeof k === "number" ? k + 1 : labels[String(k)] ?? String(k)).join(" › ") + " · " + msg;
}

function Transfer({ operator, bank, notice, load, applySection, refresh }: {
  operator: Operator; bank: Bank; notice: (message: string) => void; load: (bank: Bank) => void;
  applySection: (bank: Bank) => void; refresh: () => void;
}) {
  const [upload, setUpload] = useState<{ bank: Bank; snapshot?: Snapshot }>();
  const [section, setSection] = useState<Section>();
  const { packet, offset, send } = operator;
  async function open(file: File) {
    setUpload(undefined);
    setSection(undefined);
    try {
      if (file.size > 3_850_000) throw new Error("Fichier trop volumineux.");
      const json = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
      if (json && typeof json === "object" && "section" in json) {
        const input = sections.safeParse(json);
        if (!input.success) {
          const issue = input.error.issues[0];
          notice(problem(issue.path, issue.message));
        } else {
          try { mergeSection(bank, input.data); setSection(input.data); }
          catch (error) { notice(error instanceof Error ? error.message : "Section incompatible."); }
        }
      } else if (json?.format === "fraudes-quiz-v1") {
        const input = commandSchema.safeParse({ type: "restore", snapshot: json });
        if (!input.success) {
          const issue = input.error.issues[0];
          notice(problem(issue.path, issue.message));
        } else if (input.data.type === "restore") setUpload({ bank: input.data.snapshot.bank, snapshot: input.data.snapshot });
      } else {
        const input = bankSchema.safeParse(json);
        if (!input.success) {
          const issue = input.error.issues[0];
          notice(problem(issue.path, issue.message));
        } else setUpload({ bank: input.data });
      }
    } catch (error) { notice(error instanceof SyntaxError ? "JSON illisible." : "Fichier illisible ou trop volumineux."); }
  }
  return <div className="qp-stack">
    <article className="qp-transfer">
      <h3>Exporter la banque</h3>
      <p>Les candidats, les 31 thèmes, les questions, les fiches, les morceaux et les règles. Utiliser cet export comme modèle JSON.</p>
      <button className="qp-control" onClick={() => download("banque", bank)}><Download/>Exporter le JSON</button>
    </article>
    <article className="qp-transfer">
      <h3>Sauvegarder la partie</h3>
      <p>État à la révision {packet?.revision}, avec le contenu enregistré, les scores, les jokers et les chronomètres. La restauration se fait en pause.</p>
      <button className="qp-control" onClick={() => {
        if (packet) download("partie", { format:"fraudes-quiz-v1", savedAt:Date.now()+offset,
          game: packet.data.game, bank:packet.data.bank } satisfies Snapshot);
      }}><Download/>Télécharger la sauvegarde</button>
    </article>
    <article className="qp-transfer">
      <h3>Importer un fichier</h3>
      <p>La sélection vérifie le JSON. Choisir ensuite de le prévisualiser, de démarrer une partie ou de reprendre une sauvegarde.</p>
      <label className="qp-file-pick"><Upload/>Choisir un fichier JSON
        <input type="file" accept=".json,application/json" onChange={e => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void open(file);
        }}/>
      </label>
      {section && <div className="qp-stack">
        <p>Section validée · <b>{section.section}</b>. Les modifications rejoignent le brouillon.</p>
        <button className="qp-control primary" onClick={() => {
          applySection(mergeSection(bank, section));
          setSection(undefined);
          notice("Section chargée dans le brouillon. Ajouter les autres sections puis enregistrer.");
        }}>Appliquer la section au brouillon</button>
      </div>}
      {upload && <div className="qp-stack">
        <p><b>Fichier valide</b> · {upload.bank.players.length} candidats, 31 thèmes, {upload.bank.songs.length} morceau(x).</p>
        <div className="qp-row">
          <button className="qp-control" onClick={() => load(upload.bank)}>Charger dans l’éditeur</button>
          <button className="qp-control" onClick={async () => {
            if (confirm("Remplacer la banque et remettre les scores et passages à zéro ?") &&
              await send({ type:"import", bank:upload.bank })) refresh();
          }}>Importer et recommencer</button>
          {upload.snapshot && <button className="qp-control primary" onClick={async () => {
            if (upload.snapshot && confirm("Rétablir cette partie en pause, contenu compris ?") &&
              await send({ type:"restore", snapshot:upload.snapshot })) refresh();
          }}>Restaurer la partie</button>}
        </div></div>}
    </article>
    <p className="qp-callout">Les exports contiennent les réponses privées. Les médias sont référencés par identifiant et restent dans PostgreSQL. Garder les originaux séparément.</p>
  </div>;
}

function BankEditor({ operator }: { operator: Operator }) {
  const { packet, busy, offline, send } = operator;
  const remote = packet!.data.bank;
  const [base, setBase] = useState<Bank>(() => bankSchema.parse(remote));
  const [draft, setDraft] = useState<Bank>(base);
  const [tab, setTab] = useState(0);
  const [version, setVersion] = useState(0);
  const [working, setWorking] = useState("");
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState(false);
  const [title,,Form] = categories[tab];
  const dirty = draft !== base;
  const changed = JSON.stringify(base) !== JSON.stringify(bankSchema.parse(remote));
  const loading = busy || offline || !!working;

  const edit: EditorProps["edit"] = change => {
    setSaved(false);
    setMessage("");
    setDraft(old => {
      const copy = structuredClone(old);
      change(copy);
      return copy;
    });
  };
  function load(bank: Bank, isBase: boolean) {
    setDraft(bank);
    if (isBase) setBase(bank);
    setVersion(v => v + 1);
    setSaved(isBase);
    setMessage("");
    setTab(0);
  }
  async function save() {
    if (changed || loading) return;
    const valid = bankSchema.safeParse(draft);
    if (!valid.success) {
      const problemList = valid.error.issues.slice(0, 3).map(issue => problem(issue.path, issue.message));
      setMessage(problemList.join("\n"));
      return;
    }
    if (await send({ type: "save", bank: valid.data, expectedBank: packet!.data.bankToken })) {
      setBase(valid.data);
      setDraft(valid.data);
      setSaved(true);
      setMessage("");
    }
  }

  useEffect(() => {
    if (!dirty && !working) return;
    function leave(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = true; }
    function navigate(e: MouseEvent) {
      if (!(e.target instanceof Element)) return;
      const link = e.target.closest("a");
      if (link && !link.target && !link.download && !confirm("Quitter sans enregistrer les modifications en cours ?")) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", leave);
    document.addEventListener("click", navigate, true);
    return () => {
      window.removeEventListener("beforeunload", leave);
      document.removeEventListener("click", navigate, true);
    };
  }, [dirty, working]);

  function reload() {
    if (!dirty || confirm("Écarter les modifications en cours et recharger la dernière banque enregistrée ?")) {
      load(bankSchema.parse(remote), true);
    }
  }
  return <fieldset className="qp-workspace qp-edit" disabled={loading}>
    <div className="qp-header-row">
      <div><p className="qp-cap">Questions pour une Fraude</p><h1>Contenu de l’émission</h1></div>
      <div className="qp-row">
        {working ? <span>{working}</span> : saved && !dirty ? <span className="qp-saved" role="status"><Check/>Enregistré</span> :
          dirty && <small className="qp-hint">Modifications en attente</small>}
        <button className="qp-control" disabled={!dirty && !changed} onClick={reload}><RotateCcw/>Recharger</button>
        <button className="qp-control primary" disabled={!dirty || changed} onClick={save}><Save/>Enregistrer</button>
      </div>
    </div>
    {message && <div role="alert" className="qp-edit-notice"><span>{message}</span><button onClick={() => setMessage("")}>Fermer</button></div>}
    {changed && <div className="qp-edit-notice" role="alert">La banque a changé ailleurs. Exporter le brouillon puis recharger avant de continuer.</div>}
    <div className="qp-editor-body">
      <div className="qp-edit-sidebar">
        <nav>{categories.map(([label, Icon], i) => <button key={label} aria-current={tab === i ? "page" : undefined}
          onClick={() => {setTab(i); setMessage("");}}>
          <Icon/>{label}<ChevronRight/></button>)}</nav>
        <div className="qp-summary"><b>Banque en cours</b>
          <p>{draft.players.length} candidats · {draft.players.length * 3 + draft.themes.length * 2} questions</p>
          <p>{draft.songs.length} morceau(x) · {draft.final.length} fiches de finale</p>
        </div>
      </div>
      <section className="qp-slab qp-edit-main">
        <h2>{title}</h2>
        <div className="qp-stack" key={version}>
          {Form ? <Form bank={draft} edit={edit} notice={setMessage} working={setWorking}/> :
            <Transfer bank={draft} operator={operator} notice={setMessage} applySection={next => { setDraft(next); setSaved(false); }} load={bank => {
              if (!dirty || confirm("Remplacer le brouillon en cours ?")) load(bank, false);
            }} refresh={() => window.location.reload()}/>}
        </div>
      </section>
    </div>
  </fieldset>;
}

export default function Editor() {
  const operator = useShow<Control>(true);
  if (!operator.packet || operator.denied) return <Empty denied={operator.denied} offline={operator.offline}/>;
  return <Shell operator={operator} editor><BankEditor operator={operator}/></Shell>;
}
