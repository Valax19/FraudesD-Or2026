"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Command, Control, Packet, Send } from "@/lib/quiz/model";
import { elapsed, runningClock, timeLimit } from "@/lib/quiz/time";

const channelName = "fraudes:quiz:revision";
export function useShow<T>(operator: boolean) {
  const url = operator ? "/api/quiz/control" : "/api/quiz";
  const [packet, setPacket] = useState<Packet<T> | null>(null);
  const [error, setError] = useState("");
  const [offline, setOffline] = useState(false);
  const [denied, setDenied] = useState(false);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const revision = useRef(-1);
  const packetTime = useRef(0);
  const pending = useRef(false);
  const clockQuality = useRef(Infinity);
  const channel = useRef<BroadcastChannel | null>(null);

  const accept = useCallback((next: Packet<T>) => {
    if (next.revision < revision.current || (next.revision === revision.current && next.time < packetTime.current)) return;
    revision.current = next.revision;
    packetTime.current = next.time;
    setPacket(next);
  }, []);

  const ping = useCallback(async (force = false) => {
    const start = Date.now();
    const since = revision.current;
    try {
      const res = await fetch(url + (force || since < 0 ? "" : "?since=" + since),
        { cache: "no-store", signal: AbortSignal.timeout(7000) });
      if ([401, 403].includes(res.status)) {
        setDenied(true);
        setPacket(null);
        return;
      }
      if (!res.ok) throw new Error();
      const next = res.status === 204 ? null : await res.json() as Packet<T>;
      const end = Date.now();
      const rtt = end - start;
      const server = next?.time ?? Number(res.headers.get("X-Quiz-Time"));
      if (server && (rtt <= clockQuality.current + 5 || rtt < 50)) {
        clockQuality.current = rtt;
        const skew = Math.round(server - (end + start) / 2);
        setOffset(prev => Math.abs(prev - skew) > 10 ? skew : prev);
      }
      if (next) accept(next);
      setOffline(false);
    } catch { setOffline(true); }
  }, [accept, url]);

  useEffect(() => {
    if (denied) return;
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      await ping();
      if (!disposed) timer = setTimeout(poll, document.hidden ? 3000 : operator ? 1600 : 850);
    }
    void poll();
    const sync = () => { if (!document.hidden) void ping(); };
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("online", sync);
    window.addEventListener("focus", sync);
    const bus = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel(channelName) : null;
    channel.current = bus;
    // The local channel carries only a revision. The API rechecks session,
    // permissions and projection for each individual tab.
    if (bus) bus.onmessage = e => { if (typeof e.data === "number" && e.data > revision.current) void ping(); };
    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("online", sync);
      window.removeEventListener("focus", sync);
      bus?.close();
      channel.current = null;
    };
  }, [operator, denied, ping]);

  const send: Send = useCallback(async (command: Command) => {
    if (pending.current || revision.current < 0 || !operator || denied) return false;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(url, { method: "POST", cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision: revision.current, command }), signal: AbortSignal.timeout(15000) });
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setDenied(true);
          setPacket(null);
        }
        const body = await res.json().catch(() => null);
        setError(body?.error ?? "Action refusée.");
        if (res.status === 409) await ping(true);
        return false;
      }
      const next = await res.json() as Packet<T>;
      accept(next);
      channel.current?.postMessage(next.revision);
      setOffline(false);
      return true;
    } catch {
      setError("Retour serveur manquant. Vérifier le journal avant de réessayer.");
      await ping(true);
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }, [operator, denied, accept, ping, url]);

  return { packet, error, setError, offline, busy, offset, send, denied, refresh: ping };
}
export type Operator = ReturnType<typeof useShow<Control>>;

export function useNow(offset: number, running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 40);
    return () => clearInterval(id);
  }, [running]);
  return now + offset;
}

export function useExpiry({ packet, offset, busy, send, offline }: Operator) {
  const game = packet?.data.game;
  const rules = packet?.data.bank.rules;
  useEffect(() => {
    if (!game || !rules || busy || offline || (game.round !== 4 && game.round !== 5)) return;
    const clock = runningClock(game);
    if (!clock || clock.started === null) return;
    const remaining = timeLimit(game.round, rules) - elapsed(clock, Date.now() + offset);
    const timer = setTimeout(() => { void send({ type: "timer", action: "expire" }); }, Math.max(100, remaining + 80));
    return () => clearTimeout(timer);
  }, [game, rules, offset, busy, offline, send]);
}
