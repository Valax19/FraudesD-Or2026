import { betterAuth } from "better-auth/minimal";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { admin } from "better-auth/plugins/admin";
import { username } from "better-auth/plugins/username";
import { nextCookies } from "better-auth/next-js";
import * as schema from "@/db/schema";
import { users } from "@/db/schema";
import type { db as appDatabase } from "@/lib/db";
import { eq } from "drizzle-orm";

type AuthDatabase = Parameters<typeof drizzleAdapter>[0];

export function getAuthBaseURL(env: NodeJS.Dict<string> = process.env) {
  const preview = env.VERCEL_ENV === "preview";
  const previewHost = preview ? env.VERCEL_BRANCH_URL || env.VERCEL_URL : undefined;
  const baseURL = env.BETTER_AUTH_URL ?? (
    previewHost
      ? `https://${previewHost}`
      : !preview && env.NODE_ENV === "development"
        ? "http://localhost:3000"
        : undefined
  );
  if (!baseURL) throw new Error("BETTER_AUTH_URL is required for authentication.");
  let url: URL;
  try {
    url = new URL(baseURL);
  } catch {
    throw new Error("BETTER_AUTH_URL doit être une origine HTTP ou HTTPS valide.");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.hostname.includes("*") || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash) {
    throw new Error("BETTER_AUTH_URL doit être une origine HTTP ou HTTPS sans chemin.");
  }
  if (preview && (url.protocol !== "https:" ||
      url.hostname === env.VERCEL_PROJECT_PRODUCTION_URL ||
      env.BETTER_AUTH_TRUSTED_ORIGINS)) {
    throw new Error("Better Auth Preview exige une origine HTTPS dédiée sans origines supplémentaires.");
  }
  return url.origin;
}

export function createAuth(database: AuthDatabase, mode: "web" | "bootstrap" = "web") {
  const baseURL = mode === "bootstrap" ? "https://fraudes-bootstrap.invalid" : getAuthBaseURL();
  const preview = process.env.VERCEL_ENV === "preview";
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("BETTER_AUTH_SECRET must be set to a random value of at least 32 characters.");
  }
  const typedDatabase = database as typeof appDatabase;

  return betterAuth({
    appName: "Fraudes",
    baseURL,
    secret,
    trustedOrigins: [baseURL],
    advanced: {
      ipAddress: {
        ipAddressHeaders: ["x-real-ip"],
      },
    },
    database: drizzleAdapter(database, {
      provider: "pg",
      schema: {
        ...schema,
        user: schema.users,
        session: schema.sessions,
        account: schema.accounts,
        verification: schema.verifications,
        rateLimit: schema.rateLimits,
      },
    }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      autoSignIn: false,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 14,
      updateAge: 60 * 60 * 24,
      freshAge: 60 * 10,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      customRules: {
        "/sign-in/username": { window: 60, max: 5 },
      },
    },
    disabledPaths: ["/sign-up/email", "/sign-in/email", "/forget-password", "/reset-password"],
    user: {
      additionalFields: {
        isPrimaryAdmin: {
          type: "boolean",
          required: false,
          defaultValue: false,
          input: false,
        },
      },
    },
    databaseHooks: {
      user: {
        delete: {
          before: async (user) => !Boolean(user.isPrimaryAdmin),
        },
        update: {
          before: async (data, context) => {
            const body = context?.body as Record<string, unknown> | undefined;
            const nestedData = body?.data && typeof body.data === "object"
              ? (body.data as Record<string, unknown>)
              : undefined;
            const userId = typeof body?.userId === "string"
              ? body.userId
              : typeof data.id === "string"
                ? data.id
                : undefined;
            const requestsDisable = data.banned === true || nestedData?.banned === true;
            const requestedRole = data.role ?? nestedData?.role ?? body?.role;
            if (!userId || (!requestsDisable && (requestedRole === undefined || requestedRole === "admin"))) {
              return { data };
            }
            const [target] = await typedDatabase
              .select({ isPrimaryAdmin: users.isPrimaryAdmin })
              .from(users)
              .where(eq(users.id, userId))
              .limit(1);
            if (target?.isPrimaryAdmin && (requestsDisable || requestedRole !== "admin")) return false;
            return { data };
          },
        },
      },
    },
    plugins: [
      {
        id: "fraudes-preview-origin",
        async onRequest(request: Request) {
          if (preview && request.method === "POST" && request.headers.get("origin") !== baseURL) {
            return { response: new Response(null, { status: 403 }) };
          }
        },
      },
      username({
        minUsernameLength: 3,
        maxUsernameLength: 30,
        usernameNormalization: (value) => value.toLowerCase(),
        usernameValidator: (value) => /^[a-zA-Z0-9_]{3,30}$/.test(value),
      }),
      admin({ defaultRole: "user", adminRoles: ["admin"] }),
      nextCookies(),
    ],
  });
}
