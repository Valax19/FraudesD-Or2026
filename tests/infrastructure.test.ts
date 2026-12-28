import assert from "node:assert/strict";
import { test } from "node:test";
import { getLocalMaintenanceUrl, getPreviewDatabaseConnection, getRuntimeDatabaseConnection } from "@/db/connection-options";
import { getAuthBaseURL } from "@/lib/auth-config";

const ref = "abcdefghijk123456789";
const pooler = "aws-0-eu-west-3.pooler.supabase.com";
const env = {
  VERCEL_ENV: "preview",
  FRAUDES_PREVIEW_PROJECT_REF: ref,
  DATABASE_URL: `postgresql://fraudes_preview_app.${ref}:fixture@${pooler}:6543/postgres`,
  DATABASE_MIGRATION_URL: `postgresql://postgres.${ref}:fixture@${pooler}:5432/postgres`,
};

test("Preview sépare les connexions applicative et opérateur avec TLS vérifié", () => {
  const application = getPreviewDatabaseConnection("application", env);
  const maintenance = getPreviewDatabaseConnection("maintenance", env);
  assert.equal(application.url, env.DATABASE_URL);
  assert.equal(maintenance.url, env.DATABASE_MIGRATION_URL);
  assert.equal(application.options.max_pipeline, 1);
  assert.equal(application.options.max, 1);
  assert.equal(application.options.ssl.rejectUnauthorized, true);
  assert.equal(maintenance.options.ssl.rejectUnauthorized, true);
  assert.throws(() => getPreviewDatabaseConnection("maintenance", { ...env, DATABASE_MIGRATION_URL: env.DATABASE_URL }));
  assert.throws(() => getPreviewDatabaseConnection("application", { ...env, DATABASE_URL: env.DATABASE_MIGRATION_URL }));
});

test("les URL de maintenance et de runtime sont limitées à leur environnement", () => {
  assert.throws(() => getLocalMaintenanceUrl(env), /loopback/);
  assert.throws(() => getLocalMaintenanceUrl({ DATABASE_URL: "postgres://localhost:5432/postgres" }), /base dédiée/);
  assert.equal(getLocalMaintenanceUrl({ DATABASE_URL: "postgres://localhost:5432/fraudes_dev" }),
    "postgres://localhost:5432/fraudes_dev");
  assert.throws(() => getPreviewDatabaseConnection("maintenance", {
    ...env, DATABASE_MIGRATION_URL: env.DATABASE_MIGRATION_URL.replace(ref, "z".repeat(20)),
  }));
  assert.throws(() => getPreviewDatabaseConnection("application", { ...env, DATABASE_URL: `${env.DATABASE_URL}?sslmode=disable` }));
  assert.throws(() => getRuntimeDatabaseConnection({ ...env, VERCEL_ENV: "production" }));
  assert.throws(() => getRuntimeDatabaseConnection({ VERCEL_ENV: "preview", DATABASE_URL: env.DATABASE_URL }));
  assert.throws(() => getRuntimeDatabaseConnection({ ...env, VERCEL_ENV: undefined }));
});

test("Better Auth choisit une seule origine HTTPS de Preview", () => {
  const preview = {
    VERCEL_ENV: "preview",
    VERCEL_BRANCH_URL: "fraudes-git-feat-base-site.vercel.app",
    VERCEL_URL: "fraudes-this-deployment.vercel.app",
    VERCEL_PROJECT_PRODUCTION_URL: "fraudes.vercel.app",
  };
  assert.equal(getAuthBaseURL(preview), "https://fraudes-git-feat-base-site.vercel.app");
  assert.equal(getAuthBaseURL({ ...preview, VERCEL_BRANCH_URL: undefined }), "https://fraudes-this-deployment.vercel.app");
  assert.throws(() => getAuthBaseURL({ ...preview, BETTER_AUTH_URL: "http://fraudes.example" }), /HTTPS/);
  assert.throws(() => getAuthBaseURL({ ...preview, BETTER_AUTH_URL: "https://fraudes.vercel.app" }), /dédiée/);
  assert.throws(() => getAuthBaseURL({ ...preview, BETTER_AUTH_TRUSTED_ORIGINS: "https://*.vercel.app" }), /supplémentaires/);
  assert.throws(() => getAuthBaseURL({ ...preview, BETTER_AUTH_URL: "https://fraudes.example/update" }), /sans chemin/);
});
