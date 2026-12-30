import { z } from "zod";
import { streakSet, cardsSchema, player, playerId, question, songMeta, theme, type Bank, type Question } from "./model";

const envelope = { version: z.literal(1) };
const personalQuestions = z.tuple([question, question, question]);
export const sections = z.discriminatedUnion("section", [
  z.strictObject({ ...envelope, section: z.literal("candidats"),
    players: z.array(player.omit({ questions: true, cards: true })).min(1).max(16) }),
  z.strictObject({ ...envelope, section: z.literal("questions-manche-1"),
    players: z.array(z.strictObject({ id: playerId, questions: personalQuestions })).min(1).max(16) }),
  z.strictObject({ ...envelope, section: z.literal("4-a-la-suite"), four: streakSet }),
  z.strictObject({ ...envelope, section: z.literal("themes"), themes: z.array(theme).length(31) }),
  z.strictObject({ ...envelope, section: z.literal("musiques"), songs: z.array(songMeta).max(100) }),
  z.strictObject({ ...envelope, section: z.literal("cartes"),
    players: z.array(z.strictObject({ id: playerId, cards: cardsSchema })).min(1).max(16) }),
]);
export type Section = z.infer<typeof sections>;

export function blankQuestion(): Question {
  return { text: "", answer: "", gorgée: ["", ""], shot: ["", "", "", ""] };
}

function requireUnique(labels: string[], message: string) {
  if (new Set(labels.map(label => label.toLocaleLowerCase("fr"))).size !== labels.length) throw new Error(message);
}

export function mergeSection(bank: Bank, part: Section) {
  const draft = structuredClone(bank);
  if ("players" in part) requireUnique(part.players.map(p => p.id), "Identifiant de candidat en double.");
  switch (part.section) {
    case "candidats":
      for (const profile of part.players) {
        const existing = draft.players.find(p => p.id === profile.id);
        if (existing) Object.assign(existing, profile);
        else draft.players.push({ ...profile, questions: [blankQuestion(), blankQuestion(), blankQuestion()] });
      }
      if (draft.players.length > 16) throw new Error("La banque dépasserait 16 candidats. Retirer les profils de démonstration.");
      requireUnique(draft.players.map(p => p.name), "Deux candidats ont le même pseudo.");
      break;
    case "questions-manche-1":
    case "cartes":
      for (const entry of part.players) {
        const who = draft.players.find(p => p.id === entry.id);
        if (!who) throw new Error(`Candidat inconnu (${entry.id}). Importer d’abord le fichier candidats.`);
        if ("questions" in entry) who.questions = entry.questions;
        else who.cards = entry.cards;
      }
      break;
    case "4-a-la-suite":
      draft.four = part.four;
      break;
    case "themes":
      requireUnique(part.themes.map(t => t.name), "Deux thèmes portent le même nom.");
      draft.themes = part.themes;
      break;
    case "musiques":
      requireUnique(part.songs.map(s => s.title + " / " + s.artist), "Morceau en double.");
      draft.songs = part.songs.map(({ title, artist, ...source }) => {
        const existing = bank.songs.find(s => s.title === title && s.artist === artist);
        const sameSource = existing?.source?.start === source.start && existing.source.length === source.length &&
          existing.source.files.every((file, i) => file === source.files[i]);
        return { title, artist, source, tracks: sameSource ? existing.tracks : null };
      });
      break;
  }
  return draft;
}
