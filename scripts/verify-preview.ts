import { getTableName } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { connectDatabase } from "@/db/client";
import { getPreviewDatabaseConnection } from "@/db/connection-options";
import * as schema from "@/db/schema";
import { MaintenanceError, withMaintenanceDatabase } from "@/scripts/db";

void withMaintenanceDatabase(async ({ sql }, preview) => {
  if (!preview) throw new MaintenanceError("Utilise npm run db:verify:preview.");

  const expected = readMigrationFiles({ migrationsFolder: "./drizzle" });
  const applied = await sql<{ hash: string; created_at: string }[]>`
    SELECT hash, created_at FROM drizzle.__drizzle_migrations ORDER BY created_at
  `;
  if (applied.length !== expected.length || expected.some((migration, index) =>
    migration.hash !== applied[index].hash || migration.folderMillis !== Number(applied[index].created_at)
  )) {
    throw new MaintenanceError("Les migrations appliquées ne correspondent pas au journal du dépôt.");
  }

  const tableNames = Object.values(schema).map(getTableName);
  const [bootstrap] = await sql<{ seeded: boolean; initial_admin: boolean }[]>`
    SELECT (SELECT count(*) = 3 FROM public.roles WHERE key IN ('admin', 'member', 'participant_31_dec')) AS seeded,
           EXISTS (
             SELECT 1 FROM public."user" u
             JOIN public.profiles p ON p.user_id = u.id
             JOIN public.user_roles ur ON ur.user_id = u.id
             JOIN public.roles r ON r.id = ur.role_id
             WHERE u."isPrimaryAdmin" AND NOT coalesce(u.banned, false)
               AND u.role = 'admin' AND r.key = 'admin'
           ) AS initial_admin
  `;
  if (!bootstrap.seeded || !bootstrap.initial_admin) {
    throw new MaintenanceError("Vérifie l’initialisation des rôles et du premier administrateur Preview.");
  }

  const { sql: appSql } = connectDatabase(getPreviewDatabaseConnection("application"));
  try {
    const [access] = await appSql<{ limited: boolean; app_access: boolean; no_api_access: boolean }[]>`
      SELECT current_user = 'fraudes_preview_app'
               AND NOT has_schema_privilege(current_user, 'public', 'CREATE') AS limited,
             bool_and(has_table_privilege(current_user, format('public.%I', table_name), privilege) =
               CASE
                 WHEN table_name = 'quiz_shows' THEN privilege IN ('SELECT', 'INSERT', 'UPDATE')
                 WHEN table_name IN ('quiz_actions', 'quiz_media') THEN privilege IN ('SELECT', 'INSERT')
                 ELSE true
               END) AS app_access,
             bool_and(NOT has_table_privilege(api_role, format('public.%I', table_name), privilege)) AS no_api_access
      FROM jsonb_array_elements_text(${JSON.stringify(tableNames)}::jsonb) AS names(table_name)
      CROSS JOIN unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE']) AS privileges(privilege)
      CROSS JOIN unnest(ARRAY['anon', 'authenticated', 'service_role']) AS api_roles(api_role)
    `;
    if (!access.limited || !access.app_access || !access.no_api_access) {
      throw new MaintenanceError("Les privilèges SQL Preview ne correspondent pas à la configuration attendue.");
    }
  } finally {
    await appSql.end();
  }

  console.log(`Preview vérifiée. ${expected.length} migrations, ${tableNames.length} tables, rôles, administrateur et privilèges.`);
});
