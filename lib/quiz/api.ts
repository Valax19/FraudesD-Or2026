import "server-only";
import { db } from "@/lib/db";
import { authorize, fail, privateHeaders, readBytes } from "./access";
import { RuleError } from "./engine";
import { requestSchema } from "./model";
import { applyCommand, operatorPacket, readShow, screenPacket, Stale } from "./store";

export async function getPacket(request: Request, admin: boolean) {
  try {
    const session = await authorize(request, admin);
    if (session instanceof Response) return session;
    const value = new URL(request.url).searchParams.get("since");
    const since = value && /^\d{1,10}$/.test(value) ? Number(value) : undefined;
    const row = await readShow(since);
    if (!row) return new Response(null, { status: 204, headers: { ...privateHeaders, "X-Quiz-Time": String(Date.now()) } });
    return Response.json(admin ? await operatorPacket(db, row) : screenPacket(row), { headers: privateHeaders });
  } catch {
    return fail("Plateau indisponible. Vérifier la connexion et les migrations.", 503);
  }
}

export async function postCommand(request: Request) {
  const received = Date.now();
  try {
    const admin = await authorize(request, true);
    if (admin instanceof Response) return admin;
    if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return fail("JSON requis.", 415);
    const bytes = await readBytes(request, 3_900_000);
    if (!bytes) return fail("Import trop volumineux.", 413);
    let value;
    try { value = JSON.parse(bytes.toString("utf8")); } catch { return fail("JSON invalide."); }
    const input = requestSchema.safeParse(value);
    if (!input.success) {
      const issue = input.error.issues[0];
      return fail(`${issue.path.join(".")} · ${issue.message}`);
    }
    const packet = await applyCommand(input.data.revision, input.data.command, admin.user.id, received);
    return Response.json(packet, { headers: privateHeaders });
  } catch (error) {
    if (error instanceof Stale) return fail(error.message || "Partie modifiée sur un autre écran. Vérifier l’état avant de rejouer.", 409);
    if (error instanceof RuleError) return fail(error.message, 422);
    return fail("Enregistrement interrompu. Vérifier la dernière action avant de continuer.", 503);
  }
}
