"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VolumeX } from "lucide-react";
import type { Screen } from "@/lib/quiz/display";
import { rounds } from "@/lib/quiz/model";
import { num } from "@/lib/quiz/helpers";
import { duration, elapsed } from "@/lib/quiz/time";
import { useShow } from "./useShow";
import { Chapter, Opening, Play, Rank, Victory } from "./Scenes";
import { Empty, SetLights, Wordmark } from "./Set";
import { ShowAudio } from "./ShowAudio";
import { Film } from "./Film";
import { useSignal } from "./Monitor";
import "./broadcast.css";
import "./finale.css";

function AudioGate({ data, offset, offline }: { data: Screen; offset: number; offline: boolean }) {
  const bus = useRef<ShowAudio | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useSignal(error || offline ? "error" : unlocked ? "ready" : "silent");

  const unlock = useCallback(async () => {
    try {
      const current = bus.current ??= new ShowAudio();
      current.context.onstatechange = () => setUnlocked(current.context.state === "running");
      await current.context.resume();
      setUnlocked(current.context.state === "running");
      setRetry(v => v + 1);
    } catch { setError(true); }
  }, []);

  useEffect(() => {
    const current = bus.current;
    if (!current || !unlocked) return;
    let valid = true;
    current.render(data, offset).then(() => { if (valid) setError(false); })
      .catch(() => { if (valid) setError(true); });
    return () => { valid = false; };
  }, [data, offset, unlocked, retry]);

  useEffect(() => () => { bus.current?.dispose(); bus.current = null; }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey) {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => undefined);
      }
      if (!unlocked && (e.key === "Enter" || e.key === " ")) void unlock();
    };
    const activate = () => { if (!unlocked) void unlock(); };
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", activate);
    return () => {
      window.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", activate);
    };
  }, [unlock, unlocked]);

  return (!unlocked || error) ?
    <button className="qp-enable" onClick={unlock}><VolumeX/>{error ? "Réessayer le son" : "Activer le son"}</button> : null;
}

function Rail({ data }: { data: Screen }) {
  const ids = [data.introduction?.id, data.streak?.player, data.selection?.player, data.board?.turn?.player, data.music?.player];
  return <div className="qp-rail" data-many={data.players.length > 8}>
    {data.players.map(p => <div key={p.id} data-active={ids.includes(p.id)} data-long={p.name.length > 12}><span>{p.name}</span><b key={p.score}>{p.score}</b></div>)}
  </div>;
}

export default function Broadcast() {
  const { packet, denied, offline, offset, refresh } = useShow<Screen>(false);
  const streak = packet?.data.streak;
  const duel = packet?.data.duel;
  useEffect(() => {
    // The operator may have closed their tab while the clock was ticking.
    // Re-fetch the derived result even if the stored revision hasn't advanced.
    const clock = streak?.clock ?? duel?.clock;
    if (!clock || clock.started === null || offline) return;
    const total = streak ? streak.seconds * 1000 : duel ? duration(duel.zones) : 0;
    const remaining = total - elapsed(clock, Date.now() + offset);
    const timeout = setTimeout(() => { void refresh(true); }, Math.max(300, remaining + 180));
    return () => clearTimeout(timeout);
  }, [streak, duel, offline, offset, refresh]);
  if (!packet || denied) return <Empty denied={denied} offline={offline}/>;
  const data = packet.data;
  const { scene, round } = data;
  const live = scene === "play";
  return <main className="qp-broadcast" data-revision={packet.revision}>
    <div className="qp-stage">
      {!data.card && <><SetLights victory={scene === "winner"}/>
      <div className="qp-stage-head">
        <Wordmark/>
        <div className="qp-line"/>
        {live ? <div className="qp-program"><b>{num(round)}</b>{rounds[round - 1]}</div> :
          <div className="qp-cap">{scene === "intro" ? "Édition 2026" : "Questions pour une Fraude"}</div>}
      </div>
      <div className="qp-scene" data-live={live} key={`${scene}-${round}-${data.take}`}>
        {scene === "intro" ? <Opening/> : scene === "title" ? <Chapter data={data}/> :
          scene === "ranking" ? <Rank data={data}/> : scene === "winner" ? <Victory data={data}/> :
            <Play data={data} offset={offset}/>}
      </div>
      {live && round !== 5 ? <Rail data={data}/> : <div className="qp-foot"><i/><span>✦</span><i/></div>}
      {data.paused && <div className="qp-break"><p className="qp-cap">La suite dans un instant</p><h2>Entracte</h2></div>}
      </>}
      {data.card && <Film key={data.card.at} card={data.card} offset={offset}
        face={data.players.find(p => p.id === data.card!.player)!}/>} 
      <AudioGate data={data} offset={offset} offline={offline}/>
      {offline && <div className="qp-disconnected" role="status">Reconnexion…</div>}
    </div>
  </main>;
}
