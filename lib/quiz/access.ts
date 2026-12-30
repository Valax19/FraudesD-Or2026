import "server-only";
import { notFound } from "next/navigation";
import { getActiveSession, type AuthSession } from "@/lib/auth";
import { getAuthBaseURL } from "@/lib/auth-config";
import { requireUser, userHasPermission } from "@/lib/authorization";

export const privateHeaders = {
  "Cache-Control": "private, no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
  "Cross-Origin-Resource-Policy": "same-origin",
};

export function fail(message: string, status = 400) {
  return Response.json({ error: message }, { status, headers: privateHeaders });
}

export async function allowed(session: AuthSession, admin: boolean) {
  const user = session.user;
  if (admin && user.role !== "admin") return false;
  const has = (permission: string) => userHasPermission(user.id, permission, undefined, !!user.isPrimaryAdmin);
  return admin ? (await has("events.manage")) && (await has("content.manage")) : has("platform.access");
}

export async function requireQuiz(admin: boolean) {
  const session = await requireUser();
  if (!await allowed(session, admin)) notFound();
  return session;
}

export async function authorize(request: Request, admin: boolean) {
  if (request.method === "POST" && request.headers.get("origin") !== getAuthBaseURL()) return fail("Origine refusée.", 403);
  const session = await getActiveSession(request.headers);
  if (!session) return fail("Se reconnecter pour continuer.", 401);
  if (!await allowed(session, admin)) return fail("Accès refusé.", 403);
  return session;
}

// Also cap requests without Content-Length. Do not retain oversized imports.
export async function readBytes(req: Request, max: number) {
  if (Number(req.headers.get("content-length")) > max || !req.body) return null;
  const reader = req.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(parts, size);
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
}
