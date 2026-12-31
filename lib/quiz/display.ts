import { candidates, currentPrompt, questionAt } from "./helpers";
import { cardKeys } from "./model";
import { audioPlan } from "./sound";
import type { Bank, Game, Player } from "./model";

export type Face = Pick<Player, "id" | "name" | "photo" | "portrait">;

function visibleQuestion(bank: Bank, game: Game) {
  const prompt = currentPrompt(game);
  const q = questionAt(bank, game);
  if (!q || !prompt?.visible || game.scene !== "play") return null;
  const { mode, result } = prompt;
  return {
    text: q.text,
    ...(q.visual && { visual: q.visual }),
    mode,
    value: mode === null ? null : bank.rules.modes[mode],
    options: !prompt.choices ? [] : mode === 0 ? q.gorgée : mode === 1 ? q.shot : [],
    result,
    answer: prompt.solution && result ? q.answer : null,
  };
}

// A closed allowlist, including for the admin's TV window. Never send the bank,
// operator history, oral prompts, future tracks or filenames to this endpoint.
export function displayData(bank: Bank, game: Game) {
  const { scene, round, paused, introductions: a, board: b, music: m, streak: s, duel: d } = game;
  const person = (id: string | null) => bank.players.find(p => p.id === id);
  const player = person(a.player);
  const turn = b.turn;
  const song = m.song === null ? null : bank.songs[m.song];
  const live = scene === "play" && !game.card;
  const card = game.card;
  const owner = card ? person(card.player) : undefined;
  const stats = card && owner?.cards?.[cardKeys[card.variant]];
  const used = Object.values(s.used);
  return {
    scene, round, paused, take: game.take,
    players: candidates(bank).map(({ id, name, photo, portrait }) => ({ id, name, photo, portrait, score: game.scores[id] })),
    card: card && stats && owner ? { ...card, stats,
      face: { id: owner.id, name: owner.name, photo: owner.photo, portrait: owner.portrait }, country: owner?.country, region: owner?.region, club: owner?.club,
      regionLogo: owner?.regionLogo, clubLogo: owner?.clubLogo } : null,
    audio: audioPlan(bank, game),
    question: live ? visibleQuestion(bank, game) : null,
    introduction: live && round === 1 && player ? {
      id: player.id, theme: player.theme, bio: player.bio, slot: a.slot,
      done: player.questions.map((_, i) => a.done.includes(player.id + ":" + i)),
    } : null,
    board: live && round === 2 ? {
      themes: bank.themes.map(t => t.name), done: b.done,
      turn: turn ? { player: turn.player, index: turn.index, giver: turn.giver,
        reserve: turn.reserve, joker: turn.joker, first: turn.first } : null,
      used: b.used, jokers: bank.rules.jokers,
    } : null,
    music: live && round === 3 && song?.tracks && m.song !== null ? {
      index: m.song, layer: m.layer, clock: m.clock, player: m.player, last: m.last,
      titleBy: m.titleBy, artistBy: m.artistBy,
      value: bank.rules.music[m.layer - 1], bonus: bank.rules.artist,
      tracks: m.solution ? [] : song.tracks === "demo" ? "demo" as const : song.tracks.slice(0, m.layer),
      answer: m.solution ? { title: song.title, artist: song.artist } : null,
    } : null,
    selection: live && round === 4 && s.topic === null ? {
      player: s.player,
      topics: bank.four.topics.map(({ name }, i) => ({
        name: i === bank.four.mystery && !used.includes(i) ? null : name, used: used.includes(i),
      })),
    } : null,
    streak: live && round === 4 && s.player && s.topic !== null ? {
      player: s.player, theme: bank.four.topics[s.topic].name, current: s.current, best: s.best,
      clock: s.clock, last: s.last, cursor: s.cursor, seconds: bank.rules.streakSeconds,
      finished: s.player in s.results, points: bank.rules.streak[s.best],
    } : null,
    duel: !card && (live || scene === "winner") && round === 5 && d.pair ? {
      pair: d.pair, scores: d.scores, hand: d.hand, buzz: d.buzz, locked: d.locked, winner: d.winner,
      last: d.last, clock: d.clock, cursor: d.cursor, settled: d.settled,
      zones: bank.rules.zones, target: bank.rules.target,
    } : null,
  };
}
export type Screen = ReturnType<typeof displayData>;
export type Contestant = Screen["players"][number];
