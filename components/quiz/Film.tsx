"use client";

import { useEffect, useRef } from "react";
import type { Face, Screen } from "@/lib/quiz/display";
import { cardLabels, variants } from "@/lib/quiz/model";
import { countryName } from "@/lib/quiz/countries";
import { cues } from "@/lib/quiz/film";
import { Card } from "./Cards";
import { Emblem, Wordmark } from "./Set";
import { stage } from "./stage";
import "./film.css";

type Reveal = NonNullable<Screen["card"]>;
const ease = (x: number) => (x = Math.min(1, Math.max(0, x)), x*x*(3-2*x));

export function Film({ card, face, offset }: { card: Reveal; face: Face; offset: number }) {
  const root = useRef<HTMLDivElement>(null);
  const { variant, at, skipped, country, region, club } = card;
  const clock = useRef({ offset, skipped, skippedAt: card.skippedAt });
  const redraw = useRef<() => void>(null);
  useEffect(() => {
    clock.current = { offset, skipped, skippedAt: card.skippedAt };
    if (skipped) redraw.current?.();
  }, [offset, skipped, card.skippedAt]);
  useEffect(() => {
    const film = cues[variant];
    const host = root.current!;
    const element = (selector: string) => host.querySelector<HTMLElement>(selector)!;
    const clues = Array.from(host.querySelectorAll<HTMLElement>(".qp-clue"));
    const plate = element(".qp-plate"), seal = element(".qp-seal");
    const sweep = element(".qp-sheen"), info = element(".qp-film-info"), flash = element(".qp-flash");
    const name = element(".qp-card-name b");
    const fit = () => {
      name.style.transform = "scaleX(" + Math.min(1,name.clientWidth / Math.max(1,name.scrollWidth)) + ")";
    };
    fit();
    void document.fonts.ready.then(fit);
    const stats = Array.from(host.querySelectorAll<HTMLElement>(".qp-attributes > div"));
    const keys = Array.from(host.querySelectorAll<HTMLElement>(".qp-stat-key > div"));
    const canvas = host.querySelector("canvas")!;
    let scene: ReturnType<typeof stage> | undefined;
    function fallback() {
      scene?.dispose();
      scene = undefined;
      host.dataset.render = "flat";
      plate.style.transform = seal.style.transform = "";
    }
    try {
      scene = stage(canvas, variant, plate, seal);
      host.dataset.render = "3d";
    } catch { fallback(); }
    let frame = 0;
    let last = 0;
    const paint = () => {
      cancelAnimationFrame(frame);
      const now = Date.now();
      const elapsed = (now + clock.current.offset - at) / 1000;
      const t = clock.current.skipped ? film.duration : Math.min(film.duration, Math.max(0,elapsed));
      const idle = Math.max(0, clock.current.skippedAt ? (now + clock.current.offset - clock.current.skippedAt)/1000 : elapsed-film.duration);
      frame = requestAnimationFrame(paint);
      if (idle && now-last < 15) return;
      last = now;
      const beat = Math.max(...film.clues.map(time => Math.exp(-Math.abs(t-time)*7)));
      scene?.draw(t, beat, idle);
      host.dataset.time = t.toFixed(3);
      const impact = t - film.impact;
      const light = Math.exp(-Math.abs(impact)* (impact < 0 ? 13 : 4.8));
      flash.style.opacity = String(Math.max(light, beat*(variant === 1 ? .36 : variant === 2 ? .14 : .25)));
      seal.style.opacity = String(ease(t/.65)*(1-ease((t-8.3)/.55)));
      clues.forEach((node,i) => {
        const age = t - (i ? film.clues[i-1] : .1);
        const until = (film.clues[i] ?? 8.45) - t;
        node.style.opacity = String(ease(age/.24)*ease(until/.24));
        if (variant === 1) {
          const entry = ease(age/.16);
          node.style.clipPath = "inset(0 "+(100*(1-entry))+"% 0 0)";
          node.style.transform = "translateX("+(1-entry)*-90+"px) scale("+(1.16-.16*ease(age/.36))+")";
        } else if (variant === 2) {
          node.style.transform = "translateY("+((1-ease(age/.52))*100-60*(1-ease(until/.42)))+"px) scale("+
            (.75+.25*ease(age/.5)+.028*Math.sin(Math.max(0,age)*Math.PI*4))+")";
        } else node.style.transform = "scale(" + (.82+.18*ease(age/.34)+.05*ease(age/2)) + ")";
      });
      plate.style.opacity = String(ease((impact+.13)/.24));
      sweep.style.transform = "translateX(" + (-110 + 220*ease((impact-.08)/1.2)) + "%)";
      info.style.opacity = String(ease((impact-.55)/.78));
      stats.forEach((stat,i) => {
        const a = ease((t-film.stat(i))/.33);
        stat.style.opacity = keys[i].style.opacity = String(a);
        stat.style.transform = "scale("+(1+.32*(1-a))+")";
        keys[i].style.transform = "translateX("+(30*(1-a))+"px)";
      });
      if (idle) {
        sweep.style.opacity = ".28";
        sweep.style.transform = "translateX(" + (-110 + 220*ease(((idle+4)%9)/2.8)) + "%)";
      }
    };
    const resize = new ResizeObserver(paint);
    redraw.current = paint;
    resize.observe(host);
    canvas.addEventListener("webglcontextlost", fallback);
    paint();
    return () => {
      redraw.current = null;
      cancelAnimationFrame(frame);
      resize.disconnect();
      canvas.removeEventListener("webglcontextlost", fallback);
      scene?.dispose();
    };
  }, [variant, at]);

  function clue(title: string, value: string, logo?: string) {
    if (logo) return <div className="qp-clue">
      <span role="img" aria-label={value || title} style={{width:400,height:270,background:"url(/api/quiz/media/"+logo+") center/contain no-repeat"}}/>
    </div>;
    return <div className="qp-clue"><small>{title}</small>
      <b style={{fontSize: (value.length > 23 ? 53 : value.length > 13 ? 66 : 88) + "px"}}>{value}</b>
      <i>✦</i></div>;
  }
  return <div ref={root} className="qp-cards qp-on-air-card qp-film" data-variant={variant} key={at}>
    <canvas aria-hidden/>
    <header><Wordmark/><span className="qp-cap">Édition 2026</span></header>
    <div className="qp-seal">
      <div className="qp-clue"><Emblem/></div>
      {country ? <div className="qp-clue">
        <span className="qp-flag" style={{backgroundImage:"url(/api/quiz/film?asset="+country+")"}}/>
        <b>{countryName(country)}</b>
      </div> : clue("Fraudes d’Or", "Collection")}
      {region || card.regionLogo ? clue("Région d’origine", region ?? "", card.regionLogo) : clue("Édition", "2026")}
      {club || card.clubLogo ? clue("Club de cœur", club ?? "", card.clubLogo) : clue("Série", variants[variant])}
    </div>
    <div className="qp-plate"><Card index={variant} stats={card.stats} face={face}/></div>
    <div className="qp-film-info">
      <aside><p className="qp-cap">Collection 2026</p><h1>{variants[variant]}</h1>
        <span>✦　✦　✦</span></aside>
      <dl className="qp-stat-key">{cardLabels[variant].map(([abbr, full]) =>
        <div key={abbr}><dt>{abbr}</dt><dd>{full}</dd></div>)}</dl>
    </div>
    <div className="qp-flash"/>
  </div>;
}
