"use client";

import { ExternalLink, Library, Radio, SlidersHorizontal, TriangleAlert, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Bank, Control, Send } from "@/lib/quiz/model";
import type { Operator } from "./useShow";
import { Portrait } from "./Portrait";
import { Wordmark } from "./Set";
import "./operator.css";

export type PanelProps = Control & { send: Send; offset: number };

export function Shell({ operator, editor = false, children }: { operator: Operator; editor?: boolean; children: ReactNode }) {
  const { busy, packet, offline, error, setError } = operator;
  return <main className="qp-console">
    <header className="qp-console-top">
      <Link href="/profil" title="Retour au profil"><Wordmark/></Link>
      <nav aria-label="Émission">
        <Link href="/quiz/regie" aria-current={!editor ? "page" : undefined}><SlidersHorizontal/>Régie</Link>
        <Link href="/quiz/contenu" aria-current={editor ? "page" : undefined}><Library/>Contenu</Link>
        <Link href="/quiz/cartes" target="_blank" rel="noopener">Cartes</Link>
      </nav>
      <div className="qp-connection" data-offline={offline} title={`Révision ${packet?.revision}`}>
        <i/>{offline ? "Reconnexion…" : busy ? "Enregistrement…" : "Synchronisé"}
      </div>
      <a className="qp-link-screen" href="/quiz" target="_blank" rel="noopener"><Radio/>Diffusion<ExternalLink/></a>
    </header>
    {(error || offline) && <div role="alert" className="qp-alert"><TriangleAlert/>{offline ? "Serveur indisponible. Les commandes attendent le retour de la connexion." : error}
      {!offline && <button aria-label="Fermer le message" onClick={() => setError("")}><X/></button>}</div>}
    {children}
  </main>;
}

export function PlayerSelect({ bank, value, onChange, label, none, disabled, exclude, includePresenters }: {
  bank: Bank; value: string; onChange: (id: string) => void; label: string;
  none?: string; disabled?: boolean; exclude?: string; includePresenters?: boolean;
}) {
  return <label className="qp-field">{label}
    <select value={value} onChange={e => onChange(e.target.value)} disabled={disabled}>
      {none && <option value="">{none}</option>}
      {bank.players.filter(p => includePresenters || p.role !== "presenter").map(person => <option value={person.id} key={person.id} disabled={person.id === exclude}>{person.name}</option>)}
    </select>
  </label>;
}

export function People({ bank, selected, choose, info, disabled }: {
  bank: Bank; selected?: string | null; choose: (id: string) => void;
  info?: (id: string) => string; disabled?: (id: string) => boolean;
}) {
  return <div className="qp-people">{bank.players.filter(p => p.role !== "presenter").map(p =>
    <button className="qp-control" key={p.id} data-selected={selected === p.id}
      disabled={disabled?.(p.id)} onClick={() => choose(p.id)}><Portrait face={p}/>
      <span>{p.name}{info && <small>{info(p.id)}</small>}</span>
    </button>)}</div>;
}

export function PrivateLine({ text, answer }: { text: string; answer: string }) {
  return <div className="qp-private">
    <p>{text}</p><div><small>Réponse · régie</small><strong>{answer}</strong></div>
  </div>;
}
