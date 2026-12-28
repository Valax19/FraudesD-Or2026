import { loadEnvConfig } from "@next/env";
import { connectDatabase } from "@/db/client";
import { getLocalMaintenanceUrl, getPreviewDatabaseConnection, getPreviewProjectRef } from "@/db/connection-options";

type Connection = ReturnType<typeof connectDatabase>;
export type MaintenanceDatabase = Connection["db"];

export class MaintenanceError extends Error {}

export async function withMaintenanceDatabase(run: (connection: Connection, preview: boolean) => Promise<void>) {
  const preview = process.argv.includes("--preview");
  if (process.env.VERCEL === "1" ||
      ["preview", "production"].includes(process.env.VERCEL_ENV ?? "") ||
      process.env.NODE_ENV === "test") {
    console.error("La maintenance s’exécute depuis un terminal opérateur, hors de Vercel et des tests.");
    process.exitCode = 1;
    return;
  }

  let connection: Connection;
  try {
    if (!preview) loadEnvConfig(process.cwd(), !process.env.NODE_ENV || process.env.NODE_ENV === "development");
    const options = preview ? getPreviewDatabaseConnection("maintenance") : { url: getLocalMaintenanceUrl() };
    connection = connectDatabase(options);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Configuration PostgreSQL invalide.");
    process.exitCode = 1;
    return;
  }

  try {
    if (preview) {
      const { sql } = connection;
      const [marker] = await sql<{ exists: boolean }[]>`
        SELECT to_regclass('fraudes_infra.preview_target') IS NOT NULL AS "exists"
      `;
      if (!marker.exists) throw new MaintenanceError("Le marqueur Supabase Preview manque. Commande interrompue.");
      const [target] = await sql<{ project_ref: string }[]>`
        SELECT project_ref FROM fraudes_infra.preview_target WHERE singleton
      `;
      if (target?.project_ref !== getPreviewProjectRef()) {
        throw new MaintenanceError("Le marqueur PostgreSQL ne correspond pas au projet Preview attendu.");
      }
    }
    await run(connection, preview);
  } catch (error) {
    if (error instanceof MaintenanceError) {
      console.error(error.message);
    } else {
      console.error("La commande PostgreSQL a échoué. Vérifie la connexion, le certificat, les droits et l’état des migrations.");
    }
    process.exitCode = 1;
  } finally {
    await connection.sql.end();
  }
}
