import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { setTimeout as wait } from "node:timers/promises";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium, type Browser, type Page } from "playwright-core";
import { getLocalMaintenanceUrl } from "@/db/connection-options";
import { connectDatabase } from "@/db/client";
import { profiles, userRoles } from "@/db/schema";
import { createAuth } from "@/lib/auth-config";

export const origin = "http://localhost:3106";
export const folder = join(tmpdir(), "fraudes-quiz-checks");

export function testServer() {
  let child: ChildProcess | undefined;
  const available = () => fetch(origin + "/login", { signal: AbortSignal.timeout(1500) }).then(() => true).catch(() => false);
  return {
    async start() {
      assert.equal(new URL(getLocalMaintenanceUrl()).pathname, "/fraudes_quiz_test");
      assert.equal(process.env.BETTER_AUTH_URL, origin);
      assert(!await available(), "Le port de recette 3106 doit être libre.");
      child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3106"],
        { windowsHide: true, stdio: "ignore", env: { ...process.env, NODE_ENV: "production" } });
      for (let attempt = 0; attempt < 80 && child.exitCode === null; attempt++) {
        await wait(200);
        if (await available()) return;
      }
      throw new Error("Serveur de test inaccessible. Lancer le build local avant ce test.");
    },
    async stop() {
      if (!child || child.exitCode !== null || child.signalCode !== null) return;
      const closed = once(child, "exit");
      child.kill();
      await closed;
      child = undefined;
    },
  };
}
export async function makeFixture() {
  if (process.env.QUIZ_TEST_ENV) process.loadEnvFile(process.env.QUIZ_TEST_ENV);
  assert(!process.env.VERCEL && !process.env.VERCEL_ENV && !process.env.FRAUDES_PREVIEW_PROJECT_REF);
  const local = new URL(getLocalMaintenanceUrl());
  assert.equal(local.pathname, "/fraudes_quiz_test");
  assert.equal(process.env.BETTER_AUTH_URL, origin);
  const { db, sql } = connectDatabase();
  async function create(role: "admin" | "member") {
    const username = `quiz_${role}_${randomBytes(4).toString("hex")}`;
    const password = randomBytes(28).toString("hex");
    await db.transaction(async tx => {
      const auth = createAuth(tx, "bootstrap");
      const { user } = await auth.api.createUser({ body: {
        role: role === "admin" ? "admin" : "user",
        name: username, email: username + "@accounts.fraudes.invalid", password, data: { username },
      } });
      await tx.insert(profiles).values({ userId: user.id });
      await tx.insert(userRoles).values({ userId: user.id, roleId: "role_" + role });
    });
    return { username, password };
  }
  try {
    return { admin: await create("admin"), member: await create("member") };
  } finally { await sql.end(); }
}

export function launch() {
  const local = process.env.QUIZ_CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  return chromium.launch({
    ...(existsSync(local) ? { executablePath: local } : { channel: "chrome" }),
    headless: true, args: ["--autoplay-policy=user-gesture-required"],
  });
}

export async function signIn(browser: Browser, credentials: {username: string; password: string}) {
  const session = await browser.newContext({ baseURL: origin, viewport: { width: 1920, height: 1080 }, locale: "fr-FR" });
  const [a, b] = randomBytes(2);
  await session.route("**/api/auth/sign-in/username", route =>
    route.continue({ headers: { ...route.request().headers(), "x-real-ip": `198.18.${a}.${b}` } }));
  const page = await session.newPage();
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.locator("#username").fill(credentials.username);
  await page.locator("#password").fill(credentials.password);
  const response = page.waitForResponse(r => r.url().endsWith("/api/auth/sign-in/username") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Se connecter" }).click();
  assert.equal((await response).status(), 200, "Connexion Better Auth de recette refusée.");
  await page.waitForURL("**/profil");
  await page.getByRole("link", { name: "Écran de diffusion" }).waitFor();
  return { session, page };
}

export async function capture(page: Page, name: string) {
  mkdirSync(folder, { recursive: true });
  await page.screenshot({ path: join(folder, name + ".png"), animations: "allow" });
}
