import { createHash } from "node:crypto";
import sharp from "sharp";
import { db } from "@/lib/db";
import { quizMedia } from "@/db/schema";
import { authorize, fail, privateHeaders, readBytes } from "@/lib/quiz/access";
import { maxUpload } from "@/lib/quiz/model";
import { validWave } from "@/lib/quiz/wave";

export const runtime = "nodejs";

// Content-derived UUIDv8. A retried upload or a reused stem occupies one row.
// The id is never an access token – the GET still checks the current show.
function mediaId(bytes: Buffer) {
  const raw = createHash("sha256").update(bytes).digest().subarray(0, 16);
  raw[6] = (raw[6] & 15) | 128;
  raw[8] = (raw[8] & 63) | 128;
  const hex = raw.toString("hex");
  return [hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join("-");
}

export async function POST(request: Request) {
  try {
    const admin = await authorize(request, true);
    if (admin instanceof Response) return admin;
    const type = request.headers.get("content-type");
    const logo = new URL(request.url).searchParams.has("logo");
    if (logo ? !["image/png","image/webp","image/jpeg"].includes(type ?? "") : type !== "image/jpeg" && type !== "audio/wav")
      return fail(logo ? "PNG, WebP ou JPEG requis." : "JPEG ou WAV requis.", 415);
    const kind = type === "audio/wav" ? "audio" : "photo";
    let bytes = await readBytes(request, logo ? 12_000_000 : maxUpload);
    if (!bytes) return fail("Fichier trop volumineux.", 413);
    if (logo) {
      try {
        const image = sharp(bytes, { limitInputPixels: 24_000_000 });
        const { format, pages } = await image.metadata();
        if (type !== "image/" + format || (pages ?? 1) !== 1) return fail("Choisir une image fixe PNG, WebP ou JPEG.");
        bytes = await image.autoOrient().resize(800, 800, { fit:"inside", withoutEnlargement:true }).png().toBuffer();
      } catch {
        return fail("Logo illisible ou trop grand (24 mégapixels maximum).");
      }
    } else if (kind === "photo") {
      if (bytes[0] !== 255 || bytes[1] !== 216) return fail("Photo JPEG invalide.");
      try {
        bytes = await sharp(bytes, { limitInputPixels: 16_000_000 })
          .autoOrient().resize(800, 800, { fit: "cover", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer();
      } catch {
        return fail("Impossible de décoder le portrait.");
      }
    } else if (!validWave(bytes)) return fail("Extrait WAV mono 32 kHz de 1 à 60 secondes attendu.");
    const id = mediaId(bytes);
    await db.insert(quizMedia).values({ id, bytes, kind, size: bytes.length }).onConflictDoNothing();
    return Response.json({ id }, { status: 201, headers: privateHeaders });
  } catch {
    return fail("Impossible d’enregistrer le média.", 503);
  }
}
