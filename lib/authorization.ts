import "server-only";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getActiveSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  roles,
  userRoles,
} from "@/db/schema";
import { hasPermissionInDatabase } from "@/lib/rbac";

export class AuthorizationError extends Error {
  constructor(message = "Accès refusé.") {
    super(message);
    this.name = "AuthorizationError";
  }
}

export async function getServerSession() {
  return getActiveSession(await headers());
}

export async function requireUser() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  return session;
}

export async function userHasPermission(
  userId: string,
  permissionKey: string,
  eventId?: string,
  isPrimaryAdmin = false,
) {
  return hasPermissionInDatabase(db, userId, permissionKey, eventId, isPrimaryAdmin);
}

export async function requirePermission(permissionKey: string, eventId?: string) {
  const session = await requireUser();
  const allowed = await userHasPermission(
    session.user.id,
    permissionKey,
    eventId,
    Boolean(session.user.isPrimaryAdmin),
  );
  if (!allowed) throw new AuthorizationError();
  return session;
}

export async function getUserRoleNames(userId: string) {
  const assigned = await db
    .select({ name: roles.name, key: roles.key })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, userId));
  return assigned.map((role) => role.name);
}
