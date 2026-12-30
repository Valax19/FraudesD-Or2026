"use client";

import { useEffect, useState } from "react";
import { Monitor, Volume2, VolumeX } from "lucide-react";

const name = "fraudes:quiz:monitor";
export type SoundState = "ready" | "silent" | "error";

// Only a confidence monitor for the presenter. No actions, answers, cookies,
// user IDs or server state are passed through this local channel.
export function useSignal(status: SoundState) {
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(name);
    const beat = () => channel.postMessage(status);
    beat();
    const id = setInterval(beat, 1800);
    channel.onmessage = e => { if (e.data === "check") beat(); };
    return () => {
      clearInterval(id);
      channel.postMessage("closed");
      channel.close();
    };
  }, [status]);
}

export function ScreenMonitor() {
  const [status, setStatus] = useState<SoundState | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel(name);
    let timer: ReturnType<typeof setTimeout>;
    channel.onmessage = e => {
      const value = e.data;
      if (value === "closed") setStatus(null);
      if (value === "ready" || value === "silent" || value === "error") {
        setStatus(value);
        clearTimeout(timer);
        timer = setTimeout(() => setStatus(null), 6500);
      }
    };
    channel.postMessage("check");
    return () => { clearTimeout(timer); channel.close(); };
  }, []);
  return <div className="qp-local-monitor" data-status={status} title="Concerne uniquement les fenêtres de ce navigateur">
    {status === null ? <><Monitor/>Aucune diffusion dans ce navigateur</> :
      status === "ready" ? <><Volume2/>Diffusion locale · son activé</> :
        <><VolumeX/>{status === "silent" ? "Diffusion locale · activer le son sur la TV" : "Vérifier la diffusion et le son"}</>}
  </div>;
}
