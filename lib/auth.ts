import "server-only";
import { createAuth } from "@/lib/auth-config";
import { db } from "@/lib/db";

export const auth = createAuth(db);
export type AuthSession = typeof auth.$Infer.Session;

export async function getActiveSession(headers: Headers) {
  const session = await auth.api.getSession({ headers });
  return session?.user.banned ? null : session;
}
