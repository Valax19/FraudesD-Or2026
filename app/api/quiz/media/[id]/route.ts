import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/lib/db";
import { quizMedia } from "@/db/schema";
import { allowed, authorize, fail, privateHeaders } from "@/lib/quiz/access";
import { readShow, screenPacket } from "@/lib/quiz/store";

export const runtime = "nodejs";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const session = await authorize(request, false);
    if (session instanceof Response) return session;
    const { id } = await ctx.params;
    if (!z.uuid().safeParse(id).success) return fail("Média inconnu.", 404);
    if (!await allowed(session, true)) {
      const row = await readShow();
      if (!row) return fail("Partie introuvable.", 404);
      const screen = screenPacket(row).data;
      const tracks = screen.music?.tracks;
      const { bed, effect, accent, countdown } = screen.audio;
      const onAir = [bed, effect, accent, countdown].some(clip => clip?.id === id);
      const logo = screen.card?.regionLogo === id || screen.card?.clubLogo === id;
      if (!logo && screen.card?.face.photo !== id && !onAir && !screen.players.some(p => p.photo === id) && !(Array.isArray(tracks) && tracks.includes(id))) {
        return fail("Média indisponible.", 404);
      }
    }
    const [file] = await db.select().from(quizMedia).where(eq(quizMedia.id, id));
    if (!file) return fail("Média inconnu.", 404);
    return new Response(new Uint8Array(file.bytes), {
      headers: { ...privateHeaders, "Content-Type": file.kind === "audio" ? "audio/wav" : file.bytes[0] === 137 ? "image/png" : "image/jpeg",
        "Content-Length": String(file.size), "Content-Security-Policy": "default-src 'none'; sandbox" },
    });
  } catch {
    return fail("Lecture impossible.", 503);
  }
}
