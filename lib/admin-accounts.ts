import "server-only";
import { APIError } from "better-auth/api";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { profiles, roles, userRoles, users } from "@/db/schema";
import { getActiveSession } from "@/lib/auth";
import { createAuth } from "@/lib/auth-config";
import { userHasPermission } from "@/lib/authorization";
import { db } from "@/lib/db";

const username = z.string().trim().min(3).max(30).regex(/^[A-Za-z0-9_]+$/);
const password = z.string().min(12).max(128);
const userId = z.string().trim().min(1).max(128);

export const accountOperation = z.discriminatedUnion("operation", [
  z.strictObject({
    operation: z.literal("create"),
    username,
    password,
    roleKey: z.enum(["member", "participant_31_dec"]),
  }),
  z.strictObject({ operation: z.literal("setDisabled"), userId, disabled: z.boolean() }),
  z.strictObject({ operation: z.literal("resetPassword"), userId, password }),
  z.strictObject({ operation: z.literal("revokeSessions"), userId }),
  z.strictObject({ operation: z.literal("delete"), userId }),
]);

const permissions = {
  create: "users.create",
  setDisabled: "users.disable",
  resetPassword: "users.password.reset",
  revokeSessions: "users.sessions.revoke",
  delete: "users.delete",
} as const;

export async function manageAccount(input: z.infer<typeof accountOperation>, headers: Headers) {
  const session = await getActiveSession(headers);
  if (!session) throw new APIError("UNAUTHORIZED");
  if (session.user.role !== "admin" || !await userHasPermission(
    session.user.id,
    permissions[input.operation],
    undefined,
    Boolean(session.user.isPrimaryAdmin),
  )) {
    throw new APIError("FORBIDDEN");
  }

  return db.transaction(async (tx) => {
    const auth = createAuth(tx);
    if (input.operation === "create") {
      const username = input.username.toLowerCase();
      const [role] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, input.roleKey));
      if (!role) throw new APIError("CONFLICT", { message: "Initialise les rôles avec npm run db:seed." });

      const { user } = await auth.api.createUser({
        headers,
        body: {
          email: `${username}@accounts.fraudes.invalid`,
          name: input.username,
          password: input.password,
          role: "user",
          data: { username, displayUsername: input.username },
        },
      });
      await tx.insert(profiles).values({ userId: user.id });
      await tx.insert(userRoles).values({ userId: user.id, roleId: role.id, grantedBy: session.user.id });
      return { id: user.id, username };
    }

    const [target] = await tx.select({ isPrimaryAdmin: users.isPrimaryAdmin })
      .from(users).where(eq(users.id, input.userId)).for("update");
    if (!target) throw new APIError("NOT_FOUND");
    if (target.isPrimaryAdmin) {
      throw new APIError("FORBIDDEN", { message: "Le compte administrateur principal est protégé." });
    }
    const body = { userId: input.userId };

    switch (input.operation) {
      case "setDisabled":
        if (input.disabled) {
          await auth.api.banUser({ headers, body: { ...body, banReason: "Compte désactivé par l’administrateur." } });
        } else {
          await auth.api.unbanUser({ headers, body });
        }
        break;
      case "resetPassword":
        await auth.api.setUserPassword({ headers, body: { ...body, newPassword: input.password } });
        await auth.api.revokeUserSessions({ headers, body });
        break;
      case "revokeSessions":
        await auth.api.revokeUserSessions({ headers, body });
        break;
      case "delete":
        await tx.delete(users).where(and(eq(users.id, input.userId), eq(users.isPrimaryAdmin, false)));
        break;
    }
    return null;
  });
}
