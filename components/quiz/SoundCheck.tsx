"use client";

import { Headphones, Play, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { layers, type Song } from "@/lib/quiz/model";
import { StemBus } from "./StemBus";

export function SoundCheck({ tracks }: { tracks: NonNullable<Song["tracks"]> }) {
  const ref = useRef<StemBus | null>(null);
  const [layer, setLayer] = useState(1);
  const [start, setStart] = useState<number | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const current = ref.current;
    if (!current) return;
    let active = true;
    current.sync(start === null ? null : {
      layer, tracks: tracks === "demo" ? tracks : tracks.slice(0, layer),
      clock: { started: start, elapsed: 0 },
    }, 0, false).catch(() => {
      if (active) { setError(true); setStart(null); }
    });
    return () => { active = false; };
  }, [start, tracks, layer]);
  useEffect(() => () => { ref.current?.dispose(); ref.current = null; }, []);
  async function toggle() {
    setError(false);
    if (start !== null) { setStart(null); return; }
    try {
      const current = ref.current ??= new StemBus();
      await current.context.resume();
      setStart(Date.now());
    } catch { setError(true); }
  }
  return <section className="qp-check-mix">
    <div className="qp-row qp-player-title">
      <strong><Headphones/> Écoute privée · cet onglet</strong>
      <button className="qp-control" onClick={toggle}>
        {start === null ? <><Play/>Tester le mix</> : <><Square/>Arrêter le test</>}
      </button>
    </div>
    <div className="qp-row">{layers.map((name, i) => <button key={i} className="qp-control" data-selected={layer > i}
      onClick={() => setLayer(i + 1)}>{name}</button>)}</div>
    {error && <span role="alert">Lecture indisponible. Vérifier la connexion et les pistes.</span>}
  </section>;
}
