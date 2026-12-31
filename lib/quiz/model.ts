import { countries } from "./countries";
import { z } from "zod";

export const rounds = ["Les présentations", "Les 31 thèmes", "Blind test évolutif", "Le 4 à la suite", "Le face-à-face"] as const;
export const modes = ["Gorgée", "Shot", "Cul sec"] as const;
export const layers = ["Batterie", "Basse", "Instruments de fond", "Mélodie principale", "Voix"] as const;
export const jokers = ["Attribution", "Changement", "Deuxième chance"] as const;
export const variants = ["Classique", "Gaming", "Soirée"] as const;
export const showId = "reveillon-2026";
export const maxUpload = 3_840_044;
export const sampleRate = 32_000;

const text = (length: number) => z.string().trim().min(1).max(length).refine(v => !v.includes("\0"));
const count = (max: number, min = 0) => z.int().min(min).max(max);
const points = count(100);
export const playerId = z.string().regex(/^p-[a-zA-Z0-9_-]{1,48}$/);
const id = z.uuid();
const side = z.union([z.literal(0), z.literal(1)]);
const mode = z.union([side, z.literal(2)]);
const round = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);
const option = text(65);
const unique = (values: string[]) => new Set(values.map(v => v.toLocaleLowerCase("fr"))).size === values.length;
export const question = z.strictObject({
  text: text(240),
  visual: z.enum(["01", "02"]).optional(),
  answer: option,
  gorgée: z.tuple([option, option]),
  shot: z.tuple([option, option, option, option]),
}).superRefine((value, ctx) => {
  for (const key of ["gorgée", "shot"] as const) {
    if (!unique(value[key]) || !value[key].includes(value.answer)) {
      ctx.addIssue({ code: "custom", path: [key], message: "Propositions distinctes, avec la bonne réponse écrite à l’identique." });
    }
  }
});
const oral = z.strictObject({ text: text(1200), answer: text(250) });
const rating = count(99);
export const cardLabels = [
  [["INT", "Intelligence"], ["SAL", "Salaire"], ["MOT", "Motivation"], ["RIG", "Rigueur / Habitudes"]],
  [["AIM", "Visée"], ["HAB", "Habileté"], ["REF", "Réflexes / Réflexion"], ["TAL", "Talent / Clutch factor"]],
  [["ALC", "Alcool"], ["DRA", "Drague"], ["MUS", "Musique"], ["CHA", "Charisme"]],
] as const;
export const cardsSchema = z.strictObject({
  classique: z.strictObject({ general: rating, INT: rating, SAL: rating, MOT: rating, RIG: rating }),
  gaming: z.strictObject({ general: rating, AIM: rating, HAB: rating, REF: rating, TAL: rating }),
  soiree: z.strictObject({ general: rating, ALC: rating, DRA: rating, MUS: rating, CHA: rating }),
});
export const cardKeys = ["classique", "gaming", "soiree"] as const;
export type Cards = z.infer<typeof cardsSchema>;
export const player = z.strictObject({
  id: playerId, name: text(22), photo: id.nullable(), portrait: count(7),
  bio: text(300), theme: text(48),
  questions: z.tuple([question, question, question]),
  cards: cardsSchema.optional(),
  role: z.enum(["candidate", "presenter"]).optional(),
  country: z.string().refine(code => countries.includes(code), "Code pays ISO à deux lettres majuscules.").optional(),
  region: text(40).optional(), club: text(40).optional(),
  regionLogo: id.optional(), clubLogo: id.optional(),
});
export const theme = z.strictObject({ name: text(32), questions: z.tuple([question, question]) });
const filename = text(180).refine(name => !/[\\/]/.test(name) && name !== "." && name !== "..", "Nom de fichier seul attendu.");
export const trackFiles = z.tuple([filename, filename, filename, filename, filename]).refine(unique, "Cinq noms distincts sont requis.");
export const songMeta = z.strictObject({
  title: text(80), artist: text(80),
  files: trackFiles, start: z.number().min(0).max(7200), length: z.number().min(1).max(60),
});
const song = z.strictObject({
  title: text(80), artist: text(80),
  tracks: z.union([z.literal("demo"), z.tuple([id, id, id, id, id]), z.null()]),
  source: songMeta.omit({ title: true, artist: true }).optional(),
}).refine(v => v.tracks === null ? !!v.source : v.tracks === "demo" || unique(v.tracks), "Indiquer cinq fichiers ou cinq pistes distinctes.");
const six = count(5);
export const streakSet = z.strictObject({
  mystery: six,
  topics: z.array(z.strictObject({ name: text(48), oral: z.array(oral).max(100) })).length(6),
}).refine(v => unique(v.topics.map(t => t.name)), "Six thèmes distincts sont requis.");

export const soundLabels = {
  intro: "Générique", ambience: "Ambiance générale", entrance: "Présentation", transition: "Transition",
  streak1: "Série · 1 bonne réponse", streak2: "Série · 2 bonnes réponses",
  streak3: "Série · 3 bonnes réponses", streak4: "Série · 4 bonnes réponses",
  selection: "Sélection des thèmes", suspense: "Suspense", good: "Bonne réponse", wrong: "Mauvaise réponse",
  streak: "Décompte du 4", duel: "Décompte de finale", victory: "Victoire", card: "Révélation de carte", break: "Intermède",
} as const;
export type Sound = keyof typeof soundLabels;
export const soundKeys = Object.keys(soundLabels) as Sound[];
export const isBed = (key: Sound) => key === "ambience" || key === "break";
export const soundLane = (key: Sound) => isBed(key) ? "bed" : key === "good" || key === "wrong" || /^streak[1-4]$/.test(key) ? "accent" : "effect";
const sound = z.enum(soundKeys);
const soundFile = z.strictObject({ id, name: filename, ms: count(60000, 1) });
const seconds = count(300, 1);
const rules = z.strictObject({
  modes: z.tuple([points, points, points]),
  jokers: z.tuple([count(31), count(31), count(31)]),
  transfer: points, secondTransfer: points,
  music: z.tuple([points, points, points, points, points]), artist: points,
  streakSeconds: seconds, streak: z.tuple([points, points, points, points, points]),
  zones: z.tuple([seconds, seconds, seconds, seconds]), target: count(999, 1),
});
// Old v1 exports kept oral cards on profiles. Lift those into shared slots on
// read, including old undo entries. Never overwrite the original JSON on GET.
const legacyProfiles = z.array(player.extend({ streakTheme: text(48), oral: z.array(oral).max(100) })).min(2).max(16);
function liftProfiles(input: unknown) {
  if (!input || typeof input !== "object" || "four" in input || !("players" in input)) return input;
  const legacy = legacyProfiles.safeParse(input.players);
  if (!legacy.success) return input;
  const topics = legacy.data.map(({ streakTheme, oral }) => ({ name: streakTheme, oral }));
  const overflow = topics.splice(6);
  const names = new Set<string>();
  for (let i = 0; i < 6; i++) {
    const item = topics[i] ??= { name: "Thème " + (i + 1), oral: [] };
    const base = item.name.slice(0, 42);
    for (let n = 2; names.has(item.name.toLowerCase()); n++) item.name = base + " · " + n;
    names.add(item.name.toLowerCase());
  }
  return { ...input, players: legacy.data.map(p => player.parse({
    id:p.id, name:p.name, photo:p.photo, portrait:p.portrait, bio:p.bio, theme:p.theme, questions:p.questions, cards:p.cards, role:p.role,
    country:p.country, region:p.region, club:p.club, regionLogo:p.regionLogo, clubLogo:p.clubLogo,
  })), four: { mystery: 5, topics }, ...(overflow.length ? { archivedTopics: overflow } : {}) };
}
export const bankSchema = z.preprocess(liftProfiles, z.strictObject({
  version: z.literal(1),
  players: z.array(player).min(2).max(16).refine(players => players.filter(p => p.role !== "presenter").length >= 2, "Il faut au moins deux candidats."),
  themes: z.array(theme).length(31),
  songs: z.array(song).max(100),
  four: streakSet,
  archivedTopics: z.array(z.strictObject({ name: text(48), oral: z.array(oral).max(100) })).max(10).optional(),
  sounds: z.partialRecord(sound, soundFile).default({}),
  final: z.array(oral).max(200),
  rules,
})).superRefine((value, ctx) => {
  if (!unique(value.players.map(p => p.id)) || !unique(value.players.map(p => p.name))) {
    ctx.addIssue({ code: "custom", path: ["players"], message: "Chaque pseudo et identifiant doit être unique." });
  }
  if (!unique(value.themes.map(t => t.name))) {
    ctx.addIssue({ code: "custom", path: ["themes"], message: "Les noms des 31 thèmes doivent être distincts." });
  }
});
export type Bank = z.infer<typeof bankSchema>;
export type Player = Bank["players"][number];
export type Question = z.infer<typeof question>;
export type Song = z.infer<typeof song>;
export type Rules = Bank["rules"];
export type Round = z.infer<typeof round>;
export type Mode = z.infer<typeof mode>;
export type Side = z.infer<typeof side>;

const timestamp = count(9_000_000_000_000);
const clock = z.strictObject({ elapsed: timestamp, started: timestamp.nullable() });
const result = z.strictObject({ correct: z.boolean(), recipient: playerId, points: count(200) });
const prompt = z.strictObject({
  visible: z.boolean(), mode: mode.nullable(), choices: z.boolean(),
  result: result.nullable(), solution: z.boolean(),
});
const themeIndex = count(30);
const pair = z.tuple([playerId, playerId]);
const score = count(99999, -99999);
const slot = mode;
const quota = z.tuple([count(31), count(31), count(31)]);
const cue = z.enum(["intro", "title", "play", "ranking", "winner"]);
const playing = z.strictObject({ key: sound, at: timestamp }).nullable();
const mixSettings = z.strictObject({ master: points, music: points, effects: points, auto: z.boolean(), loop: z.boolean() });
export const initialMix = () => ({ master: 85, music: 70, effects: 80, auto: true, loop: true, bed: null, effect: null, accent: null, muteTimer: false });
const mix = mixSettings.extend({ bed: playing, effect: playing, accent: playing.default(null), muteTimer: z.boolean() });
const reveal = z.strictObject({ player: playerId, variant: mode, at: timestamp, skipped: z.boolean().optional(), skippedAt: timestamp.optional() });
export const gameSchema = z.strictObject({
  mix: mix.default(initialMix),
  card: reveal.nullable().default(null),
  revealed: z.record(playerId, z.array(mode).max(3)).default({}),
  take: timestamp,
  scene: cue,
  round,
  paused: z.boolean(),
  resumeClock: z.boolean(),
  scores: z.record(playerId, score),
  introductions: z.strictObject({
    player: playerId.nullable(), slot: slot.nullable(), prompt, done: z.array(z.string().regex(/^p-[\w-]{1,48}:[012]$/)).max(48),
  }),
  board: z.strictObject({
    used: z.record(playerId, quota),
    done: z.array(themeIndex).max(31),
    turn: z.strictObject({
      index: themeIndex, player: playerId, giver: playerId.nullable(),
      joker: z.enum(["swap", "double"]).nullable(), reserve: z.boolean(),
      first: result.nullable(), prompt,
    }).nullable(),
  }),
  music: z.strictObject({
    song: count(99).nullable(), layer: count(5, 1), clock, player: playerId.nullable(),
    titleBy: playerId.nullable(), artistBy: playerId.nullable(),
    done: z.array(count(99)).max(100), solution: z.boolean(),
    last: result.nullable(), attempts: z.array(z.string().max(55)).max(80),
  }),
  streak: z.strictObject({
    pending: z.array(count(99)).max(100).default([]), cursor: count(1000),
    player: playerId.nullable(), clock, current: count(4), best: count(4),
    lastHit: timestamp, last: z.enum(["good", "wrong", "pass"]).nullable(),
    topic: six.nullable().default(null), used: z.record(playerId, six).default({}),
    results: z.record(playerId, count(4)),
  }),
  duel: z.strictObject({
    pair: pair.nullable(), scores: z.tuple([score, score]), clock, cursor: count(1000),
    hand: side, buzz: side.nullable(), locked: count(4), settled: z.boolean(),
    last: z.enum(["good", "wrong", "timeout"]).nullable(), winner: side.nullable(),
  }),
});
export type Game = z.infer<typeof gameSchema>;
export type Clock = Game["music"]["clock"];
export type Prompt = z.infer<typeof prompt>;

const plain = <T extends string>(type: T) => z.strictObject({ type: z.literal(type) });
const withPlayer = <T extends string>(type: T) => plain(type).extend({ player: playerId });
export function upgradeGame(bank: Bank, value: unknown): Game {
  const game = gameSchema.parse(value);
  const s = game.streak;
  if (value && typeof value === "object" && "streak" in value && value.streak &&
    typeof value.streak === "object" && !("topic" in value.streak)) {
    bank.players.slice(0,6).forEach(({ id }, index) => {
      if (id in s.results) s.used[id] = index;
      if (id === s.player) s.topic = index;
    });
  }
  return game;
}
const snapshot = z.preprocess(value => {
  if (!value || typeof value !== "object" || !("bank" in value) || !("game" in value)) return value;
  const bank = bankSchema.safeParse(value.bank);
  if (!bank.success || !gameSchema.safeParse(value.game).success) return value;
  return { ...value, bank: bank.data, game: upgradeGame(bank.data, value.game) };
}, z.strictObject({ bank: bankSchema, game: gameSchema, savedAt: timestamp, format: z.literal("fraudes-quiz-v1") }));
export type Snapshot = z.infer<typeof snapshot>;
export const commandSchema = z.discriminatedUnion("type", [
  plain("scene").extend({ scene: cue }),
  plain("round").extend({ round }),
  plain("pause"), plain("resume"), plain("undo"), plain("reset"),
  plain("save").extend({ bank: bankSchema, expectedBank: z.string().regex(/^[0-9a-f]{64}$/).optional() }),
  plain("import").extend({ bank: bankSchema }),
  plain("restore").extend({ snapshot }),
  withPlayer("score").extend({ delta: count(999, -999).refine(n => n !== 0), final: z.boolean() }),
  withPlayer("present"), plain("pick").extend({ slot }),
  plain("reveal"), plain("mode").extend({ mode }), plain("choices"),
  plain("judge").extend({ correct: z.boolean() }), plain("solution"),
  withPlayer("assign").extend({ index: themeIndex, giver: playerId.nullable() }),
  plain("swap"), plain("double"), plain("reserve"), plain("close"), plain("cancelTheme"),
  plain("song").extend({ song: count(99) }),
  withPlayer("respond"), plain("layer"), plain("track").extend({ title: z.boolean(), artist: z.boolean() }),
  plain("answerSong"),
  plain("timer").extend({ action: z.enum(["start", "pause", "reset", "restart", "finish", "expire"]) }),
  plain("mix").extend({ settings: mixSettings.partial() }),
  plain("sound").extend({ key: sound.nullable(), stop: z.boolean().optional() }),
  withPlayer("card").extend({ variant: mode }), plain("skipCard"), plain("returnCard"),
  plain("chooseTopic").extend({ index: six.nullable() }), plain("freeTopic").extend({ index: six }),
  withPlayer("streakPlayer"), plain("hit").extend({ hit: z.enum(["good", "wrong", "pass"]) }),
  plain("pair").extend({ pair }), plain("hand").extend({ side }), plain("buzz").extend({ side }),
  plain("decide").extend({ correct: z.boolean() }), plain("next"),
]);
export type Command = z.infer<typeof commandSchema>;
export const requestSchema = z.strictObject({ revision: count(2_000_000_000), command: commandSchema });
export type LogEntry = { revision: number; label: string; at: number };
export type Control = { game: Game; bank: Bank; bankToken: string; log: LogEntry[]; canUndo: boolean };
export type Packet<T> = { revision: number; time: number; data: T };
export type Send = (command: Command) => Promise<boolean>;
