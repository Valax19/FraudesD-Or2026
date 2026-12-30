import { film, loops, scores, crowdId, streakCues } from "./film";
import { soundLane, type Bank, type Command, type Game, type Sound } from "./model";
import { duration } from "./time";

export function cueSound(bank: Bank, game: Game, key: Sound, at: number) {
  if (!bank.sounds[key] && key !== "card" && !streakCues.some(cue => cue === key)) return;
  const lane = soundLane(key);
  if (lane === "bed") game.mix.effect = null;
  game.mix[lane] = { key, at };
}

// Commands carry the event time through subsequent revisions. Polling clients
// can skip revisions without replaying the last action on every score change.
export function automate(bank: Bank, g: Game, c: Command, now: number) {
  const mix = g.mix;
  if (c.type === "sound" || c.type === "mix" || c.type === "save") return;
  if (c.type === "timer" && (c.action === "start" || c.action === "restart")) mix.muteTimer = false;
  if (["round", "scene", "pause", "resume", "returnCard", "card", "song", "present", "pick", "close", "next", "streakPlayer"].includes(c.type)) {
    mix.effect = mix.accent = null;
  }
  if (c.type === "timer" && (c.action === "start" || c.action === "restart")) mix.effect = null;
  if (!mix.auto) return;
  const fire = (key: Sound) => cueSound(bank, g, key, now);
  const verdict = (ok: boolean) => {
    if (mix.effect?.key === "suspense") mix.effect = null;
    fire(ok ? "good" : "wrong");
  };
  if (g.scene === "winner" && (c.type === "decide" || c.type === "scene" || (c.type === "score" && c.final))) return fire("victory");
  switch (c.type) {
    case "round": return fire("transition");
    case "scene":
      if (c.scene === "intro") fire("intro");
      if (c.scene === "ranking" || c.scene === "title") fire("transition");
      if (c.scene === "play") {
        if (!mix.bed && g.round !== 3) fire("ambience");
        if (g.round === 2 || g.round === 4) fire("selection");
      }
      break;
    case "pause": fire("break"); break;
    case "resume":
      if (mix.bed?.key === "break") {
        mix.bed = null;
        fire("ambience");
      }
      break;
    case "present": fire("entrance"); break;
    case "streakPlayer": fire("selection"); break;
    case "reveal": fire("suspense"); break;
    case "chooseTopic": if (mix.effect?.key === "selection") mix.effect = null; break;
    case "judge":
    case "decide": verdict(c.correct); break;
    case "track": verdict(c.title || c.artist); break;
    case "hit":
      if (c.hit === "good" && g.streak.lastHit === now) fire(streakCues[g.streak.current - 1]);
      else if (c.hit === "wrong" && g.streak.lastHit === now) verdict(false);
      else if (streakCues.some(cue => cue === mix.accent?.key)) mix.accent = null;
      break;
    case "card": cueSound(bank, g, "card", g.card!.at); break;
  }
}

// Only one long cue is eligible in each scene. The bed stays on its original
// timeline under a one-shot, so that a fade back never restarts the loop.
export function audioPlan(bank: Bank, game: Game) {
  const { master, music, effects, bed, effect, accent, loop, auto, muteTimer } = game.mix;
  function clip(event: typeof bed, repeat = false, limit?: number) {
    const file = event && bank.sounds[event.key];
    if (!event) return null;
    if (!file && streakCues.some(cue => cue === event.key))
      return { id:event.key, at:event.at, loop:false, limit: event.key === "streak4" ? 3100 : 1500 };
    if (!file) return null;
    return { id: file.id, at: event.at, loop: repeat, limit: limit ?? (repeat ? null : file.ms) };
  }
  const clock = game.round === 4 ? game.streak.clock : game.round === 5 ? game.duel.clock : null;
  const blind = !game.card && !game.paused && game.scene === "play" && game.round === 3;
  const timed = auto && !muteTimer && !game.paused && game.scene === "play" && clock && clock.started !== null;
  const countdown = timed ? clip({
    key: game.round === 4 ? "streak" : "duel", at: clock.started! - clock.elapsed,
  }, true, game.round === 4 ? bank.rules.streakSeconds * 1000 : duration(bank.rules.zones)) : null;
  const locked = blind || !!countdown;
  const reveal = effect?.key === "card" ? game.card : null;
  const movie = reveal?.skipped ? null : reveal;
  const file = bank.sounds.card;
  // Keep the installed short sting on its manual pad. A replacement track
  // in the editor overrides the film score without layering two scores.
  // UUID derived from the exact WAV bytes by /api/quiz/media. Renaming a
  // custom file to the factory name cannot silently override the user's choice.
  const original = !file || file.id === "82e6f6a5-028f-8c99-9273-79f5edc30d6b";
  const score = movie && original
    ? { id: scores[movie.variant], at: movie.at, loop: false, limit: film.duration * 1000 }
    : clip(effect, false, movie && file ? Math.min(file.ms, film.duration * 1000) : undefined);
  const legacyAccent = effect && soundLane(effect.key) === "accent";
  return {
    master, music, effects, countdown,
    bed: locked ? null : clip(bed, loop),
    effect: locked || legacyAccent || reveal?.skipped ? null : score,
    accent: clip(legacyAccent ? effect : accent),
    finale: reveal ? {id:loops[reveal.variant], at:reveal.skippedAt ?? reveal.at + film.duration*1000, loop:true, limit:null} : null,
    crowd: movie ? { id: crowdId, at: movie.at + film.impact * 1000, loop: false, limit: (film.duration - film.impact) * 1000 } : null,
  };
}
