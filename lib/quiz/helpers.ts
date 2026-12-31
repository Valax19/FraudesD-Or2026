import type { Game, Bank, Prompt, Side } from "./model";

export function questionAt(bank: Bank, game: Game) {
  const { introductions: intro, board: { turn } } = game;
  if (game.round === 1 && intro.slot !== null) {
    return bank.players.find(p => p.id === intro.player)?.questions[intro.slot];
  }
  if (game.round === 2 && turn) return bank.themes[turn.index].questions[turn.reserve ? 1 : 0];
}

export function currentPrompt(game: Game): Prompt | null {
  if (game.round === 1 && game.introductions.slot !== null) return game.introductions.prompt;
  if (game.round === 2 && game.board.turn) return game.board.turn.prompt;
  return null;
}

export function candidates(bank: Bank) {
  return bank.players.filter(player => player.role !== "presenter");
}

export function ranking(bank: Bank, game: Game) {
  return candidates(bank).sort((a, b) => game.scores[b.id] - game.scores[a.id]);
}

export const opposite = (side: Side): Side => side === 0 ? 1 : 0;
export const num = (n: number) => String(n).padStart(2, "0");
export const signed = (n: number) => n > 0 ? `+${n}` : String(n);
export const keyFor = (id: string, slot: number) => `${id}:${slot}`;
export const scoreText = (n: number) => `${n} pt${Math.abs(n) > 1 ? "s" : ""}`;
