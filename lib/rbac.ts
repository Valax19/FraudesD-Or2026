import { and, eq } from "drizzle-orm";
import type { db } from "@/lib/db";
import {
  eventUserRoles,
  eventUserPermissions,
  permissions,
  rolePermissions,
  userPermissions,
  userRoles,
} from "@/db/schema";

type PermissionDatabase = Pick<typeof db, "select">;

export async function hasPermissionInDatabase(
  database: PermissionDatabase,
  userId: string,
  permissionKey: string,
  eventId?: string,
  isPrimaryAdmin = false,
) {
  if (isPrimaryAdmin) return true;

  const directGrant = await database
    .select({ granted: userPermissions.granted })
    .from(userPermissions)
    .innerJoin(permissions, eq(userPermissions.permissionId, permissions.id))
    .where(and(eq(userPermissions.userId, userId), eq(permissions.key, permissionKey)))
    .limit(1);
  if (directGrant[0]) return directGrant[0].granted;

  const platformGrant = await database
    .select({ roleId: rolePermissions.roleId })
    .from(userRoles)
    .innerJoin(rolePermissions, eq(userRoles.roleId, rolePermissions.roleId))
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(and(eq(userRoles.userId, userId), eq(permissions.key, permissionKey)))
    .limit(1);
  if (platformGrant.length > 0) return true;

  if (!eventId) return false;
  const eventDirectGrant = await database
    .select({ granted: eventUserPermissions.granted })
    .from(eventUserPermissions)
    .innerJoin(permissions, eq(eventUserPermissions.permissionId, permissions.id))
    .where(
      and(
        eq(eventUserPermissions.userId, userId),
        eq(eventUserPermissions.eventId, eventId),
        eq(permissions.key, permissionKey),
      ),
    )
    .limit(1);
  if (eventDirectGrant[0]) return eventDirectGrant[0].granted;

  const eventGrant = await database
    .select({ roleId: eventUserRoles.roleId })
    .from(eventUserRoles)
    .innerJoin(rolePermissions, eq(eventUserRoles.roleId, rolePermissions.roleId))
    .innerJoin(permissions, eq(rolePermissions.permissionId, permissions.id))
    .where(
      and(
        eq(eventUserRoles.userId, userId),
        eq(eventUserRoles.eventId, eventId),
        eq(permissions.key, permissionKey),
      ),
    )
    .limit(1);
  return eventGrant.length > 0;
}
