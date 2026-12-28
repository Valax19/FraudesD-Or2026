import { rootCertificates } from "node:tls";

type Environment = NodeJS.Dict<string>;
type PreviewConnection = "application" | "maintenance";

function parseDatabaseUrl(value: string | undefined) {
  if (!value) throw new Error("Une URL PostgreSQL est requise.");
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("L’URL PostgreSQL est invalide.");
  }
  if (!["postgres:", "postgresql:"].includes(url.protocol)) {
    throw new Error("L’URL doit utiliser le protocole PostgreSQL.");
  }
  return url;
}

export function getPreviewProjectRef(env: Environment = process.env) {
  const projectRef = env.FRAUDES_PREVIEW_PROJECT_REF;
  if (!projectRef || !/^[a-z0-9]{20}$/.test(projectRef)) {
    throw new Error("FRAUDES_PREVIEW_PROJECT_REF doit contenir la référence du projet Supabase Preview.");
  }
  return projectRef;
}

export function getPreviewDatabaseConnection(mode: PreviewConnection, env: Environment = process.env) {
  const projectRef = getPreviewProjectRef(env);
  const isApplication = mode === "application";
  const url = parseDatabaseUrl(isApplication ? env.DATABASE_URL : env.DATABASE_MIGRATION_URL);
  const expectedUser = isApplication ? `fraudes_preview_app.${projectRef}` : `postgres.${projectRef}`;
  if (!/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname) ||
      url.port !== (isApplication ? "6543" : "5432") ||
      url.username !== expectedUser || !url.password ||
      url.pathname !== "/postgres" || url.search || url.hash) {
    throw new Error(isApplication
      ? "DATABASE_URL doit utiliser le Transaction pooler et le rôle applicatif du projet Preview."
      : "DATABASE_MIGRATION_URL doit utiliser le Session pooler et le rôle postgres du projet Preview.");
  }

  const ca = env.DATABASE_SSL_CA?.replaceAll("\\n", "\n").trim();
  if (ca && (!ca.startsWith("-----BEGIN CERTIFICATE-----") || !ca.endsWith("-----END CERTIFICATE-----"))) {
    throw new Error("DATABASE_SSL_CA doit contenir un certificat racine au format PEM.");
  }
  const ssl = {
    rejectUnauthorized: true,
    ...(ca && { ca: [...rootCertificates, ca] }),
  };
  return { url: url.href, options: { ssl, max: 1, ...(isApplication && { max_pipeline: 1 }) } };
}

export function getLocalMaintenanceUrl(env: Environment = process.env) {
  const url = parseDatabaseUrl(env.DATABASE_URL);
  if (!["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
      !url.pathname.slice(1) || ["/postgres", "/template0", "/template1"].includes(url.pathname) ||
      url.search || url.hash) {
    throw new Error("La maintenance locale exige une base dédiée sur une adresse loopback et une URL sans paramètres.");
  }
  return url.href;
}

export function getRuntimeDatabaseConnection(env: Environment = process.env) {
  if (env.VERCEL_ENV === "preview") return getPreviewDatabaseConnection("application", env);
  if (env.FRAUDES_PREVIEW_PROJECT_REF || env.DATABASE_URL?.includes("fraudes_preview_app.")) {
    throw new Error("Les paramètres PostgreSQL Preview exigent VERCEL_ENV=preview.");
  }
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is required for server database access.");
  return { url: env.DATABASE_URL };
}
