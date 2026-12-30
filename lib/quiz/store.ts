import "server-only";
import { createHash } from "node:crypto";
import { and, desc, eq, inArray, ne, lte } from "drizzle-orm";
import { db } from "@/lib/db";
import { quizActions, quizMedia, quizShows } from "@/db/schema";
import { demoBank } from "./demo";
import { checkGame, newGame, play, projectTime, RuleError } from "./engine";
import { displayData } from "./display";
import { bankSchema, upgradeGame, showId, type Bank, type Command, type Control, type Packet } from "./model";
import { freeze } from "./time";

type Show = typeof quizShows.$inferSelect;
type Reader = Pick<typeof db, "select">;
export class Stale extends Error {}

function bankToken(bank: Bank) {
  const normalized = bankSchema.parse(bank);
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

function initial(): Show {
  const bank = demoBank();
  return { id: showId, revision: 0, bank, game: newGame(bank), undoHead: null, updatedAt: new Date() };
}

function normalize(row: Show) {
  row.bank = bankSchema.parse(row.bank);
  row.game = upgradeGame(row.bank, row.game);
  return row;
}

export async function readShow(since?: number) {
  const [row] = await db.select().from(quizShows)
    .where(and(eq(quizShows.id, showId), since === undefined ? undefined : ne(quizShows.revision, since)));
  if (!row && since !== undefined) return null;
  return row ? normalize(row) : initial();
}

export async function operatorPacket(reader: Reader, row: Show): Promise<Packet<Control>> {
  const { bank, game, revision, undoHead } = row;
  const entries = await reader.select({ label: quizActions.label, revision: quizActions.revision, at: quizActions.createdAt })
    .from(quizActions).where(and(eq(quizActions.show, showId), lte(quizActions.revision, revision)))
    .orderBy(desc(quizActions.revision)).limit(40);
  return { revision, time: Date.now(), data: { bank, game, bankToken: bankToken(bank), canUndo: undoHead !== null,
    log: entries.map(entry => ({ ...entry, at: entry.at.getTime() })) } };
}

export function screenPacket(row: Show) {
  const time = Date.now();
  return { time, revision: row.revision, data: displayData(row.bank, projectTime(row.game, row.bank, time)) };
}

async function checkMedia(reader: Reader, bank: Bank) {
  const photos = bank.players.flatMap(p => [p.photo, p.regionLogo, p.clubLogo].filter((id): id is string => !!id));
  const tracks = bank.songs.flatMap(s => Array.isArray(s.tracks) ? s.tracks : []);
  const sounds = Object.values(bank.sounds);
  const ids = [...new Set([...photos, ...tracks, ...sounds.map(file => file.id)])];
  if (!ids.length) return;
  const media = await reader.select({ id: quizMedia.id, kind: quizMedia.kind, size: quizMedia.size })
    .from(quizMedia).where(inArray(quizMedia.id, ids));
  const map = new Map(media.map(entry => [entry.id, entry]));
  if (photos.some(id => map.get(id)?.kind !== "photo") || tracks.some(id => map.get(id)?.kind !== "audio")) {
    throw new RuleError("Média manquant dans cette base. Réimporter les fichiers locaux ou leurs références.");
  }
  for (const sound of sounds) {
    const file = map.get(sound.id);
    if (!file || file.kind !== "audio" || Math.round((file.size - 44) / 64) !== sound.ms || tracks.includes(sound.id))
      throw new RuleError("Son introuvable, durée invalide ou piste réservée au blind test.");
  }
  for (const { tracks: group } of bank.songs) {
    if (Array.isArray(group) && new Set(group.map(id => map.get(id)?.size)).size > 1)
      throw new RuleError("Les cinq pistes d’un morceau doivent avoir la même durée.");
  }
}

export function applyCommand(revision: number, command: Command, author: string, received: number) {
  return db.transaction(async tx => {
    if (revision === 0) await tx.insert(quizShows).values(initial()).onConflictDoNothing();
    const [row] = await tx.select().from(quizShows).where(eq(quizShows.id, showId)).for("update");
    if (!row || row.revision !== revision) throw new Stale();
    const legacy = !("four" in row.bank);
    normalize(row);
    if (command.type === "save" && command.expectedBank && command.expectedBank !== bankToken(row.bank)) {
      throw new Stale("La banque a été modifiée. Exporter le brouillon, puis recharger avant de continuer.");
    }
    // Use the time at the server entrance, before RBAC/database latency, for
    // the two time-sensitive verdicts. Never trust a client-supplied clock.
    const now = command.type === "buzz" || command.type === "hit"
      ? Math.max(row.updatedAt.getTime(), received) : Date.now();
    const next = { ...row, revision: revision + 1, updatedAt: new Date(now), undoHead: revision + 1 as number | null };
    let label: string;
    if (command.type === "undo") {
      if (row.undoHead === null) throw new RuleError("Aucune action à annuler.");
      const [entry] = await tx.select().from(quizActions)
        .where(and(eq(quizActions.show, showId), eq(quizActions.revision, row.undoHead)));
      if (!entry?.before) throw new RuleError("Sauvegarde introuvable.");
      next.bank = entry.previousBank ? bankSchema.parse(entry.previousBank) : row.bank;
      next.game = upgradeGame(next.bank, entry.before);
      next.undoHead = entry.previous;
      freeze(next.game, entry.createdAt.getTime());
      next.game.streak.lastHit = 0;
      checkGame(next.bank, next.game);
      label = `Annulé · ${entry.label}`;
    } else {
      const outcome = play(row.bank, row.game, command, now);
      next.bank = outcome.bank;
      next.game = outcome.game;
      label = outcome.label;
      if (next.bank !== row.bank) await checkMedia(tx, next.bank);
    }
    await tx.insert(quizActions).values({
      show: showId, revision: next.revision, previous: row.undoHead, author, label,
      before: command.type === "undo" ? null : row.game,
      previousBank: command.type !== "undo" && next.bank !== row.bank ? row.bank : null,
      createdAt: next.updatedAt,
    });
    await tx.update(quizShows).set({
      game: next.game, bank: !legacy && next.bank === row.bank ? undefined : next.bank, revision: next.revision,
      undoHead: next.undoHead, updatedAt: next.updatedAt,
    }).where(eq(quizShows.id, showId));
    return operatorPacket(tx, next);
  });
}
