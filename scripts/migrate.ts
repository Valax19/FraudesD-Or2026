import { migrate } from "drizzle-orm/postgres-js/migrator";
import { withMaintenanceDatabase } from "@/scripts/db";

void withMaintenanceDatabase(async ({ db }) => {
  await migrate(db, { migrationsFolder: "./drizzle" });
  console.log("Migrations Drizzle appliquées.");
});
