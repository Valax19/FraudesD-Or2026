"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { secondsText } from "@/lib/quiz/time";

export const delay = (seconds: number): CSSProperties => ({ "--delay": seconds + "s" } as CSSProperties);
export function Emblem() {
  return <span aria-hidden className="qp-emblem" />;
}

export function Wordmark() {
  return <div className="qp-wordmark"><Emblem/><div>Fraudes <span>d’Or</span><small>31 · 12 · 2026</small></div></div>;
}

export function Sparkles({ victory = false }: { victory?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let frame = 0;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dots = Array.from({ length: victory ? 400 : 175 }, (_, i) => ({
      u: Math.random(), v: Math.random(), seed: Math.random() * 6.28, speed: (1 + Math.random()) * (victory ? .105 : .023),
      r: (i % 16 === 0 ? 2 : 1) * (.5 + Math.random() * 1.25),
    }));
    function resize() {
      if (!canvas) return;
      canvas.width = Math.max(10, Math.round(canvas.clientWidth));
      canvas.height = Math.max(10, Math.round(canvas.clientHeight));
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    let last = 0;
    function draw(ms: number) {
      if (!ctx || !canvas) return;
      if (!reduce) frame = requestAnimationFrame(draw);
      if (ms && ms - last < 30) return;
      last = ms;
      const t = ms / 1000;
      const { width: w, height: h } = canvas;
      ctx.clearRect(0, 0, w, h);
      for (const p of dots) {
        const v = (p.v + t * p.speed) % 1;
        const x = (p.u + .016 * Math.sin(t * .7 + p.seed)) * w;
        const y = (victory ? v : 1 - v) * h;
        const r = p.r * w / 1600;
        ctx.fillStyle = p.r > 2 ? "#fff2bc" : "#dfb959";
        ctx.globalAlpha = (.44 + .34 * Math.sin(t * 1.7 + p.seed)) * Math.min(1, Math.min(v, 1 - v) * 7);
        if (victory) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(p.seed + t * 1.9);
          ctx.fillRect(-r, -2*r, 4*r, 9*r*Math.cos(t*2+p.seed));
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
          if (p.r > 2) {
            ctx.globalAlpha *= .12;
            ctx.beginPath();
            ctx.arc(x, y, r * 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    draw(0);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [victory]);
  return <canvas className="qp-dust" ref={ref} aria-hidden />;
}

export function SetLights({ victory = false }: { victory?: boolean }) {
  return <div className="qp-set" aria-hidden>
    <div className="qp-beam" /><div className="qp-beam qp-right" />
    <div className="qp-riser" /><Sparkles victory={victory} />
  </div>;
}

export function Halo() {
  return <svg className="qp-halo" viewBox="0 0 640 640" fill="none" aria-hidden>
    {[232, 241, 279, 293, 309].map((r, i) => <circle key={r} cx="320" cy="320" r={r}
      stroke="currentColor" strokeDasharray={i === 2 ? "150 27 3 27" : undefined} opacity={i === 2 ? .72 : .34} strokeWidth=".8"/>)}
    <g className="qp-rotate">
      {Array.from({ length: 120 }, (_, i) => <path key={i} d={`M320 10v${i % 10 ? i % 2 ? 6 : 12 : 23}`}
        stroke="currentColor" opacity={i % 5 ? .32 : .8} transform={`rotate(${i * 3},320,320)`} />)}
      {[0, 90, 180, 270].map(deg => <path fill="currentColor" d="M320 6l5 23-5 18-5-18Z" key={deg} transform={`rotate(${deg},320,320)`} />)}
    </g>
    <g className="qp-rotate qp-reverse">
      {[0, 90, 180, 270].map(deg => <path key={deg} transform={`rotate(${deg},320,320)`} stroke="currentColor"
        d="M193 83Q320 37 447 83L320 60ZM320 40l7 16-7 16-7-16Z" opacity=".7"/>)}
    </g>
  </svg>;
}

export function Dial({ elapsed, total, label, locked = false }: { elapsed: number; total: number; label: string; locked?: boolean }) {
  const left = Math.max(0, total - elapsed);
  return <div className={`qp-dial ${!locked && left <= 5000 && left > 0 ? "qp-danger" : ""}`}>
    <svg viewBox="0 0 300 300" fill="none" aria-hidden>
      <circle cx="150" cy="150" r="143" stroke="currentColor" opacity=".22" />
      {Array.from({ length: 60 }, (_, i) => <path d={`M150 10v${i % 5 ? 5 : 12}`} key={i} stroke="currentColor"
        strokeWidth={i % 5 ? 1 : 2} opacity={i % 5 ? .4 : .96} transform={`rotate(${i * 6},150,150)`} />)}
      <circle cx="150" cy="150" r="122" stroke="currentColor" opacity=".18" strokeWidth="5" />
      <circle cx="150" cy="150" r="122" stroke="currentColor" strokeWidth="5" pathLength="100" strokeLinecap="round"
        strokeDasharray={`${left / total * 100} 100`} transform="rotate(-90,150,150)" />
    </svg>
    <strong>{secondsText(left)}</strong><small>{label}</small>
  </div>;
}

export function Empty({ denied, offline }: { denied: boolean; offline: boolean }) {
  return <main className="qp-empty">
    <Emblem/>
    {denied ? <><p>Session terminée ou accès refusé.</p><a href="/login">Se reconnecter</a></> :
      offline ? <p>Connexion au plateau interrompue. Nouvelle tentative en cours…</p> : <p>Connexion au plateau…</p>}
  </main>;
}
