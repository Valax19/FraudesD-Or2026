import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "@/db/schema";
import { getRuntimeDatabaseConnection } from "@/db/connection-options";

type DatabaseConnection = {
  url: string;
  options?: Pick<postgres.Options, "ssl" | "max" | "max_pipeline">;
};

export function connectDatabase(connection: DatabaseConnection = getRuntimeDatabaseConnection()) {
  const sql = postgres(connection.url, {
    max: process.env.VERCEL === "1" || process.env.NODE_ENV === "production" ? 1 : 5,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: false,
    debug: false,
    ...connection.options,
  });
  return { db: drizzle(sql, { schema }), sql };
}
