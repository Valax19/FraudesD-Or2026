import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { inArray, eq } from "drizzle-orm";
import { z } from "zod";
import { quizMedia, quizShows } from "@/db/schema";
import { checkGame, projectTime } from "@/lib/quiz/engine";
import { bankSchema, commandSchema, maxUpload, showId, upgradeGame, type Bank } from "@/lib/quiz/model";
import { validWave } from "@/lib/quiz/wave";
import { MaintenanceError, withMaintenanceDatabase } from "@/scripts/db";

function references(bank: Bank) {
  const images = bank.players.flatMap(p => [p.photo, p.regionLogo, p.clubLogo].filter((id): id is string => !!id));
  const audio = [
    ...bank.songs.flatMap(s => Array.isArray(s.tracks) ? s.tracks : []),
    ...Object.values(bank.sounds).map(file => file.id),
  ];
  const kinds = new Map<string, "photo" | "audio">();
  for (const id of images) kinds.set(id, "photo");
  for (const id of audio) {
    if (kinds.has(id)) throw new MaintenanceError("Un identifiant désigne à la fois une image et un son.");
    kinds.set(id, "audio");
  }
  return kinds;
}

const manifestSchema = z.strictObject({
  version: z.literal(1),
  files: z.array(z.strictObject({
    id: z.uuid(), type: z.enum(["photo","audio"]), sha256: z.string().regex(/^[0-9a-f]{64}$/),
    size: z.number().int().positive().max(maxUpload),
  })).max(570),
});

function digest(bytes: Uint8Array) {
  return createHash("sha256").update(bytes).digest("hex");
}

function mediaMatches(id: string, sha256: string) {
  const bytes = Buffer.from(sha256.slice(0,32),"hex");
  bytes[6] = (bytes[6] & 15) | 128;
  bytes[8] = (bytes[8] & 63) | 128;
  return id.replaceAll("-","") === bytes.toString("hex");
}

const [action, path] = process.argv.slice(2).filter(arg => arg !== "--preview");
if (!path || !["export","check","stage"].includes(action)) {
  console.error("Usage : tsx scripts/quiz-transfer.ts [--preview] export|check|stage <dossier privé>");
  process.exitCode = 1;
} else {
  const folder = resolve(path);
  const parse = async (name: string): Promise<unknown> => JSON.parse(await readFile(join(folder,name),"utf8"));
  const write = (name: string, value: unknown) =>
    writeFile(join(folder,name), JSON.stringify(value,null,2)+"\n", { flag:"wx", mode:0o600 });

  void withMaintenanceDatabase(async ({db}) => {
    if (action === "export") {
      const transfer = await db.transaction(async tx => {
        const [row] = await tx.select().from(quizShows).where(eq(quizShows.id,showId));
        if (!row) throw new MaintenanceError("Aucune partie enregistrée dans cette base.");
        const bank = bankSchema.parse(row.bank);
        const savedAt = Date.now();
        const game = projectTime(upgradeGame(bank,row.game),bank,savedAt);
        checkGame(bank,game);
        const refs = references(bank);
        const media = refs.size
          ? await tx.select().from(quizMedia).where(inArray(quizMedia.id,[...refs.keys()]))
          : [];
        if (media.length !== refs.size || media.some(file => refs.get(file.id) !== file.kind))
          throw new MaintenanceError("La banque référence un média absent ou incompatible.");
        return { bank, game, savedAt, media };
      }, { isolationLevel:"repeatable read", accessMode:"read only" });
      const {bank,game,savedAt,media} = transfer;
      await mkdir(folder,{mode:0o700});
      await mkdir(join(folder,"media"),{mode:0o700});
      await write("banque.json",bank);
      await write("partie.json",{format:"fraudes-quiz-v1",bank,game,savedAt});
      const files = media.map(file => {
        const sha256 = digest(file.bytes);
        if (!z.uuid().safeParse(file.id).success || !mediaMatches(file.id,sha256) || file.bytes.length !== file.size)
          throw new MaintenanceError("Intégrité d’un média source invalide.");
        return { id:file.id, type:file.kind, size:file.size, sha256 };
      });
      for (const file of media) {
        await writeFile(join(folder,"media",file.id),file.bytes,{flag:"wx",mode:0o600});
      }
      await write("manifest.json",manifestSchema.parse({version:1,files}));
      console.log(`Banque, partie et ${files.length} médias exportés.`);
      return;
    }

    const bank = bankSchema.parse(await parse("banque.json"));
    const command = commandSchema.parse({type:"restore",snapshot:await parse("partie.json")});
    if (command.type !== "restore" || JSON.stringify(command.snapshot.bank) !== JSON.stringify(bank))
      throw new MaintenanceError("La banque de la sauvegarde ne correspond pas à la banque exportée.");
    checkGame(bank,command.snapshot.game);
    const refs = references(bank);
    const {files} = manifestSchema.parse(await parse("manifest.json"));
    if (files.length !== refs.size || new Set(files.map(f=>f.id)).size !== refs.size)
      throw new MaintenanceError("Le manifeste ne couvre pas exactement les références de la banque.");
    const media: (typeof quizMedia.$inferInsert)[] = [];
    for (const file of files) {
      const bytes = await readFile(join(folder,"media",file.id));
      const image = bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
        || (bytes[0] === 255 && bytes[1] === 216);
      if (refs.get(file.id) !== file.type || bytes.length !== file.size || digest(bytes) !== file.sha256
        || !mediaMatches(file.id,file.sha256) || (file.type === "audio" ? !validWave(bytes) : !image))
        throw new MaintenanceError("Un fichier ne correspond pas au manifeste ou au format du quiz.");
      media.push({id:file.id,kind:file.type,size:file.size,bytes});
    }

    if (action === "stage" && media.length) {
      await db.transaction(async tx => {
        for (const file of media) {
          await tx.insert(quizMedia).values(file).onConflictDoNothing();
          const [current] = await tx.select().from(quizMedia).where(eq(quizMedia.id,file.id));
          if (!current || current.kind !== file.kind || current.size !== file.size || !current.bytes.equals(file.bytes))
            throw new MaintenanceError("Un média différent possède déjà cet identifiant. Ajouts annulés.");
        }
      });
    }
    console.log(`${media.length} médias vérifiés${action === "stage" ? " et disponibles en base" : ""}. Banque et partie inchangées en base.`);
  });
}
