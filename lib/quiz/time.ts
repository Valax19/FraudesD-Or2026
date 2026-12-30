import type { Clock, Game, Rules } from "./model";

export function elapsed(clock: Clock, now: number) {
  return clock.elapsed + (clock.started === null ? 0 : Math.max(0, now - clock.started));
}

export function runningClock(game: Game) {
  if (game.round === 3) return game.music.clock;
  if (game.round === 4) return game.streak.clock;
  if (game.round === 5) return game.duel.clock;
  return null;
}

export function zoneAt(zones: Rules["zones"], ms: number) {
  let total = 0;
  for (let i = 0; i < zones.length; i++) {
    total += zones[i] * 1000;
    if (ms < total) return 4 - i;
  }
  return 0;
}

export const duration = (zones: Rules["zones"]) => zones.reduce((a, b) => a + b, 0) * 1000;

export function stopClock(c: Clock, now: number) {
  c.elapsed = elapsed(c, now);
  c.started = null;
}

export function timeLimit(round: Game["round"], rules: Rules) {
  return round === 4 ? rules.streakSeconds * 1000 : round === 5 ? duration(rules.zones) : Infinity;
}

export function isExpired(game: Game, rules: Rules, now: number) {
  const clock = runningClock(game);
  return !!clock && clock.started !== null && elapsed(clock, now) >= timeLimit(game.round, rules);
}

export function freeze(game: Game, now: number) {
  for (const { clock } of [game.music, game.streak, game.duel]) stopClock(clock, now);
  game.resumeClock = false;
}

export const secondsText = (ms: number) => String(Math.max(0, Math.ceil(ms / 1000))).padStart(2, "0");
export const mmss = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
