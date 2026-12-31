import { candidates, currentPrompt, keyFor, opposite, questionAt, signed } from "./helpers";
import { film } from "./film";
import { audioPlan, automate, cueSound } from "./sound";
import { initialMix, isBed, soundLane, soundLabels, variants, gameSchema, jokers, layers, modes, rounds, type Bank, type Clock, type Command, type Game, type Prompt, type Side } from "./model";
import { elapsed, freeze, isExpired, runningClock, stopClock, timeLimit, zoneAt } from "./time";

export class RuleError extends Error {}

function check(value: unknown, message = "Cette action n’est plus disponible."): asserts value {
  if (!value) throw new RuleError(message);
}
const clock = (): Clock => ({ elapsed: 0, started: null });
const prompt = (): Prompt => ({ visible: false, mode: null, choices: false, result: null, solution: false });
const freshStreak = (player: string | null) => ({
  player, topic: null, pending: [], clock: clock(), current: 0, best: 0, cursor: 0, lastHit: 0, last: null,
});
const freshDuel = (pair: [string, string] | null): Game["duel"] => ({
  pair, scores: [0, 0], clock: clock(), cursor: 0, hand: 0, buzz: null, locked: 0,
  settled: false, last: null, winner: null,
});
const freshSong = (song: number | null): Omit<Game["music"], "done"> => ({
  song, layer: 1, clock: clock(), player: null, titleBy: null, artistBy: null,
  last: null, attempts: [], solution: false,
});

export function newGame(bank: Bank): Game {
  return {
    mix: initialMix(), revealed: {}, card: null,
    scene: "intro", take: 0, round: 1, paused: false, resumeClock: false,
    scores: Object.fromEntries(candidates(bank).map(p => [p.id, 0])),
    introductions: { player: null, slot: null, prompt: prompt(), done: [] },
    board: { used: Object.fromEntries(candidates(bank).map(p => [p.id, [0, 0, 0]])), done: [], turn: null },
    music: { ...freshSong(null), done: [] },
    streak: { ...freshStreak(null), results: {}, used: {} },
    duel: freshDuel(null),
  };
}

// A backup is untrusted input. Validate all references before it can become live.
export function checkGame(bank: Bank, g: Game) {
  check(gameSchema.safeParse(g).success, "Format de partie invalide ou limite de score dépassée.");
  const { introductions: a, board: b, music: m, streak: s, duel: d } = g;
  const ids = new Set(candidates(bank).map(p => p.id));
  const refs = [a.player, b.turn?.player, b.turn?.giver, m.player, m.titleBy, m.artistBy, s.player,
    ...Object.keys(s.results), ...Object.keys(s.used), ...Object.keys(g.scores), ...Object.keys(b.used), ...(d.pair ?? []),
    a.prompt.result?.recipient, b.turn?.prompt.result?.recipient, b.turn?.first?.recipient, m.last?.recipient,
    ...a.done.map(k => k.split(":")[0]), ...m.attempts.map(k => k.split(":")[0])];
  check(refs.every(id => id == null || ids.has(id)) && candidates(bank).every(p => g.scores[p.id] !== undefined && b.used[p.id]),
    "Un candidat de la partie est absent de la banque.");
  check(!d.pair || d.pair[0] !== d.pair[1], "Choisir deux finalistes distincts.");
  check(m.done.every(i => bank.songs[i]?.tracks) && (m.song === null || bank.songs[m.song]?.tracks), "Morceau absent ou pistes manquantes.");
  check(a.slot === null || a.player, "Présentation incomplète.");
  check(!b.turn || (b.turn.giver !== b.turn.player && !b.done.includes(b.turn.index)));
  check(!b.turn?.reserve || !!b.turn.joker);
  const consumed = Object.values(s.used);
  check(new Set(consumed).size === consumed.length && Object.keys(s.used).every(id => id in s.results));
  check(s.topic === null || (s.player && (s.player in s.results ? s.used[s.player] === s.topic : !consumed.includes(s.topic))));
  check((s.clock.started === null && !s.cursor && !s.clock.elapsed) || (s.player && s.topic !== null));
  check(Object.entries(g.revealed).every(([id, list]) => new Set(list).size === list.length &&
    bank.players.some(p => p.id === id && p.cards)), "Conserver les cartes des candidats déjà révélés.");
  check(!g.card || (bank.players.some(p => p.id === g.card?.player && p.cards) &&
    g.revealed[g.card.player]?.includes(g.card.variant) && runningClock(g)?.started == null), "Carte ou passage incompatible.");
  check(!g.mix.accent || soundLane(g.mix.accent.key) === "accent");
  check(!g.mix.bed || isBed(g.mix.bed.key));
  check(!g.mix.effect || !isBed(g.mix.effect.key));
  check(s.current <= s.best && (d.buzz === null) === (d.locked === 0));
  check((d.winner === null && d.buzz === null && !d.settled) || d.pair);
  check(g.scene !== "winner" || d.winner !== null);
  for (const p of [a.prompt, b.turn?.prompt]) {
    if (!p) continue;
    check(!p.solution || !!p.result);
    check(!p.choices || (p.mode !== null && p.mode < 2));
    check(p.visible || (!p.result && p.mode === null));
  }
}

function updateBank(before: Bank, next: Bank, g: Game) {
  const { music: m, streak: s, duel: d, board: b, introductions: a } = g;
  const fresh = newGame(next);
  const missing = candidates(before).filter(p => !candidates(next).some(n => p.id === n.id));
  for (const { id } of missing) {
    check(!g.scores[id] && !b.used[id].some(Boolean) && !(id in s.results), "Candidat déjà en jeu. Utiliser une nouvelle partie.");
    delete g.scores[id];
    delete b.used[id];
  }
  g.scores = { ...fresh.scores, ...g.scores };
  b.used = { ...fresh.board.used, ...b.used };
  if (m.song !== null || m.done.length) {
    check(next.songs.length >= before.songs.length, "La suppression de morceaux est réservée à une nouvelle partie.");
    const played = new Set([...m.done, ...(m.song === null ? [] : [m.song])]);
    for (const index of played) {
      const oldSong = before.songs[index];
      const newSong = next.songs[index];
      check(oldSong.title === newSong.title && oldSong.artist === newSong.artist && String(oldSong.tracks) === String(newSong.tracks),
        "Un morceau sélectionné ou joué a changé. Recommencer la partie pour le modifier.");
    }
  }
  if (g.scene === "play" && currentPrompt(g)?.visible) {
    check(JSON.stringify(questionAt(before, g)) === JSON.stringify(questionAt(next, g)),
      "Retirer la question de l’antenne avant de la modifier.");
  }
  if (s.topic !== null && s.player && !(s.player in s.results)) {
    check(JSON.stringify(before.four.topics[s.topic]) === JSON.stringify(next.four.topics[s.topic]),
      "Libérer le thème ou terminer le passage avant de modifier ses fiches.");
  }
  if (s.player && !(s.player in s.results) && (s.clock.started !== null || s.clock.elapsed || s.cursor)) {
    check(before.rules.streakSeconds === next.rules.streakSeconds, "Réinitialiser le chrono avant de modifier sa durée.");
  }
  if (d.pair && !d.settled && (d.clock.started !== null || d.clock.elapsed || d.buzz !== null)) {
    check(String(before.rules.zones) === String(next.rules.zones), "Terminer la question avant de changer les zones.");
  }
  if (d.pair && next.rules.target !== before.rules.target) {
    check(d.scores.every(n => n < next.rules.target) && d.winner === null, "Corriger les scores ou recommencer avant de changer la cible.");
  }
  for (const key of a.done) check(next.players.some(p => key.startsWith(p.id + ":")), "Candidat déjà présenté.");
  checkGame(next, g);
}

function winner(game: Game, target: number) {
  const d = game.duel;
  const [lhs, rhs] = d.scores;
  d.winner = lhs === rhs || Math.max(lhs, rhs) < target ? null : lhs > rhs ? 0 : 1;
  if (d.winner !== null) {
    d.settled = true;
    d.clock.started = null;
    game.round = 5;
    game.scene = "winner";
    game.resumeClock = false;
  } else if (game.scene === "winner") game.scene = "play";
}

export function settleStreak(game: Game, bank: Bank, now: number) {
  const s = game.streak;
  check(s.player && s.topic !== null && !(s.player in s.results));
  s.used[s.player] = s.topic;
  stopClock(s.clock, now);
  s.clock.elapsed = Math.min(s.clock.elapsed, bank.rules.streakSeconds * 1000);
  s.results[s.player] = s.best;
  const points = bank.rules.streak[s.best];
  game.scores[s.player] += points;
  return `Série de ${s.best} · ${bank.players.find(p => p.id === s.player)?.name} ${signed(points)}`;
}

function stopExpired(g: Game, bank: Bank, now: number) {
  if (g.round === 4) return settleStreak(g, bank, now);
  g.duel.clock = { started: null, elapsed: timeLimit(5, bank.rules) };
  g.duel.settled = true;
  g.duel.last = "timeout";
  return "Face-à-face · temps écoulé";
}

// The projection also settles elapsed clocks without writing on an anonymous GET.
// Only the next authenticated command commits the result, once.
export function projectTime(g: Game, bank: Bank, now: number) {
  if (!isExpired(g, bank.rules, now)) return g;
  const copy = structuredClone(g);
  stopExpired(copy, bank, now);
  return copy;
}

export function play(bank: Bank, current: Game, command: Exclude<Command, { type: "undo" }>, now: number) {
  const g = structuredClone(current);
  const { introductions: a, board: b, music: m, streak: s, duel: d } = g;
  const { rules } = bank;
  const c = command;
  const expired = isExpired(g, rules, now);
  const result = (label: string, game = g, content = bank) => {
    if (game === g && !(expired && ["hit","buzz","timer"].includes(c.type))) automate(content, game, c, now);
    checkGame(content, game);
    return { label, game, bank: content };
  };
  const requirePlayer = (id: string) => {
    const p = candidates(bank).find(v => v.id === id);
    check(p, "Candidat inconnu.");
    return p;
  };
  const consume = (id: string, index: 0 | 1 | 2) => {
    check(b.used[id][index] < rules.jokers[index], `Joker ${jokers[index]} épuisé.`);
    b.used[id][index]++;
  };
  const activeClock = runningClock(g);
  const requireRound = (round: Game["round"]) => check(g.round === round, "Cette commande appartient à une autre manche.");
  const turn = b.turn;
  const p = currentPrompt(g);
  if ("player" in c && c.type !== "card") requirePlayer(c.player);

  if (expired) {
    const label = stopExpired(g, bank, now);
    if (c.type === "timer" || c.type === "hit" || c.type === "buzz") return result(label);
  }

  switch (c.type) {
    case "mix":
      Object.assign(g.mix, c.settings);
      return result("Réglages de la régie sonore");
    case "sound": {
      const key = c.key;
      if (!key) {
        g.mix.bed = g.mix.accent = g.mix.effect = null;
        g.mix.muteTimer = true;
        return result("Habillage sonore coupé");
      }
      if (c.stop) {
        const channel = soundLane(key);
        if (g.mix[channel]?.key === key) g.mix[channel] = null;
        if (key === "streak" || key === "duel") g.mix.muteTimer = true;
      } else {
        check(!g.card || soundLane(key) === "accent", "Terminer la révélation avant de lancer une autre musique.");
        check(g.paused || g.scene !== "play" || g.round !== 3 || soundLane(key) === "accent", "Le blind test est prioritaire.");
        check(soundLane(key) === "accent" || !audioPlan(bank,g).countdown, "Le décompte est prioritaire.");
        check(bank.sounds[key], "Ajouter ce fichier dans Contenu.");
        if (key === "streak" || key === "duel") g.mix.muteTimer = true;
        cueSound(bank, g, key, now);
      }
      return result(soundLabels[key] + (c.stop ? " · arrêt" : " · lecture"));
    }
    case "card": {
      const owner = bank.players.find(person => person.id === c.player);
      check(owner?.cards, "Préparer les cartes dans Contenu.");
      check(!g.card || (g.card.player === c.player && g.card.variant === c.variant), "Revenir au plateau avant de changer de carte.");
      check(!activeClock || activeClock.started === null, "Suspendre le chronomètre ou la lecture avant la révélation.");
      g.card = { player: c.player, variant: c.variant, at: Math.max(now, (g.card?.at ?? 0) + 1) };
      const seen = g.revealed[c.player] ??= [];
      if (!seen.includes(c.variant)) seen.push(c.variant);
      return result("Carte " + variants[c.variant] + " · " + owner.name);
    }
    case "skipCard":
      check(g.card);
      g.card.skippedAt ??= Math.min(now, g.card.at + film.duration * 1000);
      g.card.skipped = true;
      return result("Affichage direct de la carte");
    case "returnCard":
      check(g.card);
      g.card = null;
      return result("Fin de la révélation");
  }
  check(!g.card, "Quitter la révélation avant de modifier la partie.");
  switch (c.type) {
    case "reset": {
      const fresh = newGame(bank);
      fresh.mix = { ...g.mix, accent: null, effect: null, bed: null, muteTimer: false };
      // Restart the opening on both screens with a fresh playback timestamp.
      fresh.take = Math.max(now, g.take + 1, (g.mix.effect?.at ?? 0) + 1);
      if (fresh.mix.auto) cueSound(bank, fresh, "intro", fresh.take);
      return result("Nouvelle partie", fresh);
    }
    case "save":
      updateBank(bank, c.bank, g);
      for (const lane of ["bed","effect","accent"] as const) {
        const key = g.mix[lane]?.key;
        if (key && bank.sounds[key]?.id !== c.bank.sounds[key]?.id) g.mix[lane] = null;
      }
      return result("Contenu et réglages enregistrés", g, c.bank);
    case "import": return result("Import de la banque · nouvelle partie", newGame(c.bank), c.bank);
    case "restore": {
      checkGame(c.snapshot.bank, c.snapshot.game);
      const restored = structuredClone(projectTime(c.snapshot.game, c.snapshot.bank, c.snapshot.savedAt));
      freeze(restored, c.snapshot.savedAt);
      restored.streak.lastHit = 0;
      restored.paused = true;
      restored.mix.accent = restored.mix.effect = restored.mix.bed = null;
      return result("Sauvegarde restaurée en pause", restored, c.snapshot.bank);
    }
    case "pause":
      check(!g.paused);
      g.resumeClock = !!activeClock && activeClock.started !== null;
      if (activeClock) stopClock(activeClock, now);
      g.paused = true;
      return result("Émission suspendue");
    case "resume":
      check(g.paused);
      if (activeClock && g.resumeClock) activeClock.started = now;
      g.paused = g.resumeClock = false;
      return result("Retour à l’antenne");
    case "score": {
      const name = requirePlayer(c.player).name;
      if (c.final) {
        check(d.pair && d.pair.includes(c.player) && g.round === 5, "Finaliste absent du duel.");
        const side = d.pair.indexOf(c.player) as Side;
        d.scores[side] += c.delta;
        winner(g, rules.target);
      } else g.scores[c.player] += c.delta;
      return result(`Correction ${c.final ? "finale" : "classement"} · ${name} ${signed(c.delta)}`);
    }
  }

  check(!g.paused, "Reprendre l’émission avant de jouer.");
  if (c.type === "scene" || c.type === "round") {
    freeze(g, now);
    g.take = now;
    if (c.type === "round") {
      g.round = c.round;
      g.scene = "title";
      return result(`Manche ${c.round} · ${rounds[c.round - 1]}`);
    }
    if (c.scene === "winner") {
      check(d.winner !== null);
      g.round = 5;
    }
    g.scene = c.scene;
    return result(({ intro: "Générique", title: "Transition de manche", play: "Plateau", ranking: "Classement", winner: "Victoire" })[c.scene]);
  }
  check(g.scene === "play", "Afficher le plateau pour jouer.");

  switch (c.type) {
    case "present":
      requireRound(1);
      g.take = now;
      Object.assign(a, { player: c.player, slot: null, prompt: prompt() });
      return result(`Présentation · ${requirePlayer(c.player).name}`);
    case "pick":
      requireRound(1);
      check(a.player && !a.done.includes(keyFor(a.player, c.slot)), "Cette question a déjà été jouée.");
      a.slot = c.slot;
      a.prompt = prompt();
      return result(`Question personnelle ${c.slot + 1} préparée`);
    case "reveal":
      check(p && !p.visible && questionAt(bank, g));
      p.visible = true;
      return result("Question dévoilée");
    case "mode":
      check(p?.visible && !p.result && !p.choices);
      p.mode = c.mode;
      return result(`Mode ${modes[c.mode]}`);
    case "choices":
      check(p?.visible && p.mode !== null && p.mode !== 2 && !p.result && !p.choices);
      p.choices = true;
      return result("Propositions à l’antenne");
    case "judge": {
      check(p?.visible && p.mode !== null && !p.result);
      const player = g.round === 1 ? a.player : turn?.player;
      check(player);
      const giver = g.round === 2 ? turn?.giver : null;
      const transfer = turn?.joker === "double" && turn.reserve ? rules.secondTransfer : rules.transfer;
      const points = c.correct ? rules.modes[p.mode] : giver ? transfer : 0;
      const recipient = !c.correct && giver && points > 0 ? giver : player;
      g.scores[recipient] += points;
      p.result = { correct: c.correct, recipient, points };
      if (g.round === 1 && a.slot !== null) a.done.push(keyFor(player, a.slot));
      return result(`${c.correct ? "Bonne réponse" : "Erreur"} · ${requirePlayer(recipient).name} ${signed(points)}`);
    }
    case "solution":
      check(p?.result && !p.solution);
      p.solution = true;
      return result("Réponse diffusée");
    case "assign": {
      requireRound(2);
      check(!turn && !b.done.includes(c.index), "Thème indisponible.");
      if (c.giver) {
        requirePlayer(c.giver);
        check(c.giver !== c.player, "Donneur et destinataire doivent être distincts.");
        consume(c.giver, 0);
      }
      b.turn = { index: c.index, player: c.player, giver: c.giver, joker: null, reserve: false, first: null, prompt: prompt() };
      return result(`${bank.themes[c.index].name} · ${c.giver ? requirePlayer(c.giver).name + " → " : ""}${requirePlayer(c.player).name}`);
    }
    case "swap":
    case "double":
      requireRound(2);
      check(turn?.prompt.visible && !turn.joker && !turn.reserve);
      check(c.type === "double" || !turn.prompt.result, "La principale a déjà été notée.");
      consume(turn.player, c.type === "swap" ? 1 : 2);
      turn.joker = c.type;
      if (c.type === "swap") {
        turn.reserve = true;
        turn.prompt = prompt();
      }
      return result(`${jokers[c.type === "swap" ? 1 : 2]} · ${requirePlayer(turn.player).name}`);
    case "reserve":
      requireRound(2);
      check(turn?.joker === "double" && !turn.reserve && turn.prompt.result);
      turn.first = turn.prompt.result;
      turn.reserve = true;
      turn.prompt = prompt();
      return result("Deuxième chance · réserve préparée");
    case "close":
      requireRound(2);
      check(turn?.prompt.result && (turn.joker !== "double" || turn.reserve));
      b.done.push(turn.index);
      b.turn = null;
      return result(`${bank.themes[turn.index].name} terminé`);
    case "cancelTheme":
      requireRound(2);
      check(turn && !turn.prompt.visible && !turn.first && !turn.joker,
        "Ce thème a déjà été entendu. Utiliser l’annulation ou terminer le thème.");
      if (turn.giver) b.used[turn.giver][0]--;
      b.turn = null;
      return result(`Sélection annulée · ${bank.themes[turn.index].name}`);
    case "song":
      requireRound(3);
      check(bank.songs[c.song]?.tracks && !m.done.includes(c.song) && (m.song === null || m.solution),
        "Choisir un morceau avec cinq pistes importées et terminer le morceau en cours.");
      Object.assign(m, freshSong(c.song));
      return result(`Morceau ${c.song + 1} sélectionné`);
    case "layer":
      requireRound(3);
      check(m.song !== null && !m.solution && m.layer < 5);
      m.layer++;
      m.player = m.last = null;
      return result(`Piste ${m.layer} · ${layers[m.layer - 1]}`);
    case "respond":
      requireRound(3);
      check(m.song !== null && !m.solution && !(m.titleBy && m.artistBy) && !m.attempts.includes(keyFor(c.player, m.layer)));
      m.player = c.player;
      m.last = null;
      return result(`Réponse · ${requirePlayer(c.player).name}`);
    case "track": {
      requireRound(3);
      check(m.player && m.song !== null && !m.solution && !m.attempts.includes(keyFor(m.player, m.layer)));
      check((!c.title || !m.titleBy) && (!c.artist || !m.artistBy), "Ce bonus a déjà été accordé.");
      const points = (c.title ? rules.music[m.layer - 1] : 0) + (c.artist ? rules.artist : 0);
      if (c.title) m.titleBy = m.player;
      if (c.artist) m.artistBy = m.player;
      g.scores[m.player] += points;
      m.last = { correct: c.title || c.artist, recipient: m.player, points };
      // One component can be recognised a little later by the same person.
      // Only a miss locks their attempt until the next layer.
      if (!c.title && !c.artist) m.attempts.push(keyFor(m.player, m.layer));
      m.player = null;
      return result(`Blind test · ${requirePlayer(m.last.recipient).name} ${signed(points)}`);
    }
    case "answerSong":
      requireRound(3);
      check(m.song !== null && !m.solution);
      stopClock(m.clock, now);
      m.solution = true;
      m.done.push(m.song);
      return result("Morceau révélé et terminé");
    case "streakPlayer":
      requireRound(4);
      check(!(c.player in s.results), "Candidat déjà passé.");
      check(!s.player || s.player in s.results || (!s.clock.elapsed && s.clock.started === null && !s.cursor),
        "Réinitialiser ou terminer le passage en cours.");
      Object.assign(s, freshStreak(c.player));
      return result(`4 à la suite · ${requirePlayer(c.player).name}`);
    case "chooseTopic":
      requireRound(4);
      check(s.player && !(s.player in s.results) && s.clock.started === null && !s.cursor && !s.clock.elapsed,
        "Réinitialiser le passage avant de corriger le choix.");
      check(c.index === null || !Object.values(s.used).includes(c.index), "Thème déjà joué.");
      s.topic = c.index;
      return result(c.index === null ? "Retour au choix du thème" : "Thème validé · " + bank.four.topics[c.index].name);
    case "freeTopic": {
      requireRound(4);
      const owner = Object.keys(s.used).find(id => s.used[id] === c.index);
      check(owner, "Thème déjà disponible.");
      delete s.used[owner];
      if (s.player === owner) Object.assign(s, freshStreak(null));
      return result("Thème rouvert · score conservé · " + bank.four.topics[c.index].name);
    }
    case "hit":
      requireRound(4);
      check(s.clock.started !== null && s.player && s.topic !== null && !(s.player in s.results));
      check(!s.lastHit || now - s.lastHit >= 300, "Double validation ignorée.");
      const questionCount = bank.four.topics[s.topic].oral.length;
      const question = s.cursor < questionCount ? s.cursor : s.pending.shift();
      if (question === undefined) return result(settleStreak(g, bank, now));
      s.lastHit = now;
      s.last = c.hit;
      s.cursor++;
      if (c.hit === "pass") s.pending.push(question);
      s.current = c.hit === "good" ? s.current + 1 : 0;
      s.best = Math.max(s.current, s.best);
      if (s.current === 4 || (s.cursor >= questionCount && !s.pending.length)) return result(settleStreak(g, bank, now));
      return result(`${c.hit === "good" ? "Juste" : c.hit === "wrong" ? "Erreur" : "Passe"} · série ${s.current}/4`);
    case "pair":
      requireRound(5);
      check(c.pair[0] !== c.pair[1], "Sélectionner deux finalistes distincts.");
      check(!d.pair || (!d.cursor && !d.clock.elapsed && d.clock.started === null && d.buzz === null && !d.scores.some(Boolean)),
        "La finale a déjà commencé. Utiliser l’annulation pour revenir au choix des joueurs.");
      g.duel = freshDuel(c.pair);
      return result(`Finale · ${requirePlayer(c.pair[0]).name} contre ${requirePlayer(c.pair[1]).name}`);
    case "hand":
      requireRound(5);
      check(d.pair && !d.settled && d.buzz === null);
      d.hand = c.side;
      return result(`Main · ${requirePlayer(d.pair[c.side]).name}`);
    case "buzz":
      requireRound(5);
      check(d.pair && !d.settled && d.clock.started !== null && d.buzz === null);
      stopClock(d.clock, now);
      d.buzz = c.side;
      d.locked = zoneAt(rules.zones, d.clock.elapsed);
      check(d.locked > 0);
      d.last = null;
      return result(`Buzz · ${requirePlayer(d.pair[c.side]).name} · ${d.locked} pt`);
    case "decide": {
      requireRound(5);
      check(d.pair && !d.settled && d.buzz !== null && d.locked > 0);
      const side = d.buzz;
      const name = requirePlayer(d.pair[side]).name;
      if (c.correct) {
        d.scores[side] += d.locked;
        d.settled = true;
        d.last = "good";
        winner(g, rules.target);
        return result(`Finale · ${name} +${d.locked}`);
      }
      d.hand = opposite(side);
      d.buzz = null;
      d.locked = 0;
      d.last = "wrong";
      return result(`Erreur · ${name} donne la main`);
    }
    case "next":
      requireRound(5);
      check(d.pair && d.winner === null && (d.buzz === null || d.settled));
      Object.assign(d, { cursor: d.cursor + 1, hand: (d.cursor + 1) % 2, buzz: null, locked: 0,
        clock: clock(), settled: false, last: null });
      return result(`Finale · question ${d.cursor + 1}`);
    case "timer": {
      check(activeClock);
      check(c.action !== "expire", "Le temps n’est pas encore écoulé.");
      if (g.round === 3) check(m.song !== null && !m.solution);
      if (g.round === 4) check(s.player && s.topic !== null && !(s.player in s.results), "Valider le thème du candidat avant le départ.");
      if (g.round === 5) check(d.pair && !d.settled && d.buzz === null);
      if (c.action === "finish") {
        requireRound(4);
        return result(settleStreak(g, bank, now));
      }
      if (c.action === "reset" || c.action === "restart") {
        Object.assign(activeClock, clock());
        if (g.round === 4) Object.assign(s, freshStreak(s.player), { topic: s.topic });
        if (g.round === 5) d.last = null;
        if (c.action === "restart") {
          requireRound(3);
          activeClock.started = now;
        }
        return result(c.action === "restart" ? "Morceau relancé" : g.round === 3 ? "Arrêt du morceau" : "Chronomètre réinitialisé");
      }
      if (c.action === "start") {
        check(activeClock.started === null && elapsed(activeClock, now) < timeLimit(g.round, rules));
        activeClock.started = now;
        return result(g.round === 3 ? "Lecture" : "Chronomètre en marche");
      }
      check(activeClock.started !== null);
      stopClock(activeClock, now);
      return result(g.round === 3 ? "Lecture suspendue" : "Chronomètre suspendu");
    }
  }
}
