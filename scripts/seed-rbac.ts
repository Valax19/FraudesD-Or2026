import { eq } from "drizzle-orm";
import { type MaintenanceDatabase, withMaintenanceDatabase } from "@/scripts/db";
import { permissions, rolePermissions, roles } from "@/db/schema";

const roleDefinitions = [
  { key: "admin", name: "Administrateur", description: "Administration complète.", isSystem: true },
  { key: "participant_31_dec", name: "Participant du 31 décembre", description: "Accès aux fonctionnalités de l’événement du 31 décembre.", isSystem: true },
  { key: "member", name: "Membre", description: "Accès classique à la plateforme.", isSystem: true },
] as const;

const permissionDefinitions = [
  ["platform.access", "Accéder aux pages privées de la plateforme."],
  ["profile.read", "Consulter son profil."],
  ["admin.test", "Accéder à la page d’administration de test."],
  ["users.create", "Créer des comptes utilisateurs."],
  ["users.disable", "Désactiver et réactiver des comptes."],
  ["users.delete", "Supprimer des comptes utilisateurs."],
  ["users.password.reset", "Réinitialiser les mots de passe des comptes."],
  ["users.sessions.revoke", "Révoquer les sessions des comptes."],
  ["roles.manage", "Gérer les rôles et les permissions."],
  ["archives.manage", "Gérer les archives et leurs participants."],
  ["events.manage", "Gérer les événements."],
  ["content.manage", "Gérer les contenus du site."],
  ["events.participate", "Accéder aux fonctionnalités privées d’un événement."],
  ["events.2026-12-31.participate", "Participer à l’événement du 31 décembre 2026."],
] as const;

export async function seedRbac(database: Pick<MaintenanceDatabase, "insert" | "select">) {
  for (const role of roleDefinitions) {
    await database.insert(roles).values({ id: `role_${role.key}`, ...role }).onConflictDoNothing();
  }
  for (const [key, description] of permissionDefinitions) {
    await database.insert(permissions).values({ id: `permission_${key}`, key, description }).onConflictDoNothing();
  }

  const permissionRows = await database.select({ id: permissions.id, key: permissions.key }).from(permissions);
  const permissionIdByKey = new Map(permissionRows.map((permission) => [permission.key, permission.id]));
  const assignments: Record<string, string[]> = {
    admin: permissionDefinitions.map(([key]) => key),
    participant_31_dec: ["platform.access", "profile.read", "events.2026-12-31.participate"],
    member: ["platform.access", "profile.read"],
  };

  for (const [roleKey, permissionKeys] of Object.entries(assignments)) {
    const roleRow = await database.select({ id: roles.id }).from(roles).where(eq(roles.key, roleKey)).limit(1);
    if (!roleRow[0]) throw new Error(`Rôle ${roleKey} absent après initialisation.`);
    for (const key of permissionKeys) {
      const permissionId = permissionIdByKey.get(key);
      if (permissionId) {
        await database.insert(rolePermissions).values({ roleId: roleRow[0].id, permissionId }).onConflictDoNothing();
      }
    }
  }
}

if (process.argv[1]?.replaceAll("\\", "/").endsWith("scripts/seed-rbac.ts")) {
  void withMaintenanceDatabase(async ({ db }) => {
    await db.transaction(seedRbac);
    console.log("Rôles et permissions initialisés.");
  });
}
