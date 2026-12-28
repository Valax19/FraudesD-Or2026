import assert from "node:assert/strict";
import { after, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import { createAuth } from "@/lib/auth-config";
import { hasPermissionInDatabase } from "@/lib/rbac";

process.env.BETTER_AUTH_URL = "http://localhost:3000";
process.env.BETTER_AUTH_SECRET = "test-only-secret-that-is-never-used-outside-tests-123456";

const client = new PGlite();
const testDb = drizzle(client, { schema });
const restrictedAuth = createAuth(testDb);
const baseURL = "http://localhost:3000";
const migrations = migrate(testDb, { migrationsFolder: "./drizzle" });
let nextTestIp = 10;

async function createUser(username: string, password: string) {
  const created = await restrictedAuth.api.createUser({
    body: {
      email: `${username}@accounts.fraudes.invalid`,
      name: username,
      password,
      data: { username },
    },
  });
  await testDb.insert(schema.profiles).values({ userId: created.user.id });
  return created.user.id;
}

async function signIn(username: string, password: string, ip?: string) {
  const clientIp = ip ?? `192.0.2.${nextTestIp++}`;
  const response = await restrictedAuth.handler(
    new Request(`${baseURL}/api/auth/sign-in/username`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL, "x-real-ip": clientIp },
      body: JSON.stringify({ username, password }),
    }),
  );
  const setCookies = response.headers.getSetCookie?.() ?? [response.headers.get("set-cookie") ?? ""];
  const cookie = setCookies
    .map((item) => item.split(";")[0])
    .filter(Boolean)
    .join("; ");
  return { response, cookie };
}

test("Better Auth pseudo/password, sessions, signup block, roles and account disable", async () => {
  await migrations;

  const adminId = await createUser("admin_test", "AdminPassword-12345");
  const memberId = await createUser("member_test", "MemberPassword-12345");
  await testDb.update(schema.users).set({ role: "admin", isPrimaryAdmin: true }).where(eq(schema.users.id, adminId));
  const memberCredential = (await testDb
    .select({ password: schema.accounts.password })
    .from(schema.accounts)
    .where(eq(schema.accounts.userId, memberId))
    .limit(1))[0];
  assert.ok(memberCredential?.password);
  assert.notEqual(memberCredential.password, "MemberPassword-12345", "passwords must not be stored in plaintext");

  await testDb.insert(schema.roles).values([
    { id: "role_admin", key: "admin", name: "Administrateur", isSystem: true },
    { id: "role_member", key: "member", name: "Membre", isSystem: true },
  ]);
  await testDb.insert(schema.permissions).values([
    { id: "perm_admin", key: "admin.test", description: "Accès admin de test." },
    { id: "perm_profile", key: "profile.read", description: "Lire son profil." },
  ]);
  await testDb.insert(schema.userRoles).values([
    { userId: adminId, roleId: "role_admin" },
    { userId: memberId, roleId: "role_member" },
  ]);
  await testDb.insert(schema.rolePermissions).values([
    { roleId: "role_admin", permissionId: "perm_admin" },
    { roleId: "role_member", permissionId: "perm_profile" },
  ]);

  const publicSignup = await restrictedAuth.handler(
    new Request(`${baseURL}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseURL },
      body: JSON.stringify({ email: "intruder@accounts.fraudes.invalid", name: "intruder", password: "IntruderPassword-123", username: "intruder" }),
    }),
  );
  assert.notEqual(publicSignup.status, 200, "public signup must be disabled");

  const badLogin = await signIn("member_test", "wrong-password");
  assert.ok(badLogin.response.status >= 400, "wrong password must fail");

  const memberLogin = await signIn("member_test", "MemberPassword-12345");
  assert.equal(memberLogin.response.status, 200);
  assert.ok(memberLogin.cookie.includes("session_token"), "login must set a session cookie");
  const memberSession = await restrictedAuth.api.getSession({ headers: new Headers({ cookie: memberLogin.cookie }) });
  assert.equal(memberSession?.user.id, memberId);
  assert.ok(memberSession && memberSession.session.expiresAt.getTime() > Date.now() + 13 * 24 * 60 * 60 * 1000);

  assert.equal(await hasPermissionInDatabase(testDb, memberId, "profile.read"), true);
  assert.equal(await hasPermissionInDatabase(testDb, memberId, "admin.test"), false);

  await assert.rejects(() =>
    restrictedAuth.api.createUser({
      headers: new Headers({ cookie: memberLogin.cookie }),
      body: {
        email: "blocked@accounts.fraudes.invalid",
        name: "blocked",
        password: "BlockedPassword-123",
        data: { username: "blocked" },
      },
    }),
  );

  await restrictedAuth.api.signOut({ headers: new Headers({ cookie: memberLogin.cookie }) });
  assert.equal(await restrictedAuth.api.getSession({ headers: new Headers({ cookie: memberLogin.cookie }) }), null);

  const adminLogin = await signIn("admin_test", "AdminPassword-12345");
  assert.equal(adminLogin.response.status, 200);
  await assert.rejects(() =>
    restrictedAuth.api.banUser({
      headers: new Headers({ cookie: adminLogin.cookie }),
      body: { userId: adminId, banReason: "Test protection administrateur principal" },
    }),
  );
  await assert.rejects(() =>
    restrictedAuth.api.removeUser({
      headers: new Headers({ cookie: adminLogin.cookie }),
      body: { userId: adminId },
    }),
  );
  assert.equal((await testDb.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.id, adminId)).limit(1)).length, 1);

  const resetTargetLogin = await signIn("member_test", "MemberPassword-12345");
  await restrictedAuth.api.setUserPassword({
    headers: new Headers({ cookie: adminLogin.cookie }),
    body: { userId: memberId, newPassword: "ResetMemberPassword-456" },
  });
  await restrictedAuth.api.revokeUserSessions({
    headers: new Headers({ cookie: adminLogin.cookie }),
    body: { userId: memberId },
  });
  assert.equal(await restrictedAuth.api.getSession({ headers: new Headers({ cookie: resetTargetLogin.cookie }) }), null);
  assert.ok((await signIn("member_test", "MemberPassword-12345")).response.status >= 400);
  const resetLogin = await signIn("member_test", "ResetMemberPassword-456");
  assert.equal(resetLogin.response.status, 200);
  const secondSession = await signIn("member_test", "ResetMemberPassword-456");
  assert.equal(secondSession.response.status, 200);

  await restrictedAuth.api.banUser({
    headers: new Headers({ cookie: adminLogin.cookie }),
    body: { userId: memberId, banReason: "Test désactivation" },
  });
  for (const login of [resetLogin, secondSession]) {
    assert.equal(await restrictedAuth.api.getSession({ headers: new Headers({ cookie: login.cookie }) }), null);
  }
  const disabledLogin = await signIn("member_test", "ResetMemberPassword-456");
  assert.ok(disabledLogin.response.status >= 400, "disabled accounts must not sign in");

  let limitedResponse: Response | undefined;
  for (let attempt = 0; attempt < 6; attempt++) {
    limitedResponse = (await signIn("member_test", "wrong-password", "203.0.113.99")).response;
  }
  assert.equal(limitedResponse?.status, 429, "username sign-in attempts must be rate limited in PostgreSQL");
});

test("expiration, permissions individuelles et isolation par événement", async () => {
  await migrations;
  const userId = await createUser("event_test", "EventPassword-12345");
  const login = await signIn("event_test", "EventPassword-12345");
  assert.equal(login.response.status, 200);
  await testDb.update(schema.sessions).set({ expiresAt: new Date(0) }).where(eq(schema.sessions.userId, userId));
  assert.equal(await restrictedAuth.api.getSession({ headers: new Headers({ cookie: login.cookie }) }), null);

  await testDb.insert(schema.events).values([
    { id: "event_a", slug: "event-a", name: "Événement A" },
    { id: "event_b", slug: "event-b", name: "Événement B" },
  ]);
  await testDb.insert(schema.roles).values({ id: "event_role", key: "organizer", name: "Organisation" });
  await testDb.insert(schema.permissions).values({ id: "event_perm", key: "event.read", description: "Accès à un événement." });
  await testDb.insert(schema.rolePermissions).values({ roleId: "event_role", permissionId: "event_perm" });
  await testDb.insert(schema.eventUserRoles).values({ eventId: "event_a", userId, roleId: "event_role" });
  assert.equal(await hasPermissionInDatabase(testDb, userId, "event.read"), false);
  assert.equal(await hasPermissionInDatabase(testDb, userId, "event.read", "event_a"), true);
  assert.equal(await hasPermissionInDatabase(testDb, userId, "event.read", "event_b"), false);

  await testDb.insert(schema.eventUserPermissions).values([
    { eventId: "event_a", userId, permissionId: "event_perm", granted: false },
    { eventId: "event_b", userId, permissionId: "event_perm" },
  ]);
  assert.equal(await hasPermissionInDatabase(testDb, userId, "event.read", "event_a"), false);
  assert.equal(await hasPermissionInDatabase(testDb, userId, "event.read", "event_b"), true);
  await testDb.insert(schema.userPermissions).values({ userId, permissionId: "event_perm" });
  assert.equal(await hasPermissionInDatabase(testDb, userId, "event.read"), true);
});

test("le bootstrap crée un administrateur sans URL de déploiement ni session", async () => {
  await migrations;
  const previousURL = process.env.BETTER_AUTH_URL;
  delete process.env.BETTER_AUTH_URL;
  try {
    const user = await testDb.transaction(async (tx) => {
      const bootstrapAuth = createAuth(tx, "bootstrap");
      const { user } = await bootstrapAuth.api.createUser({
        body: {
          email: "bootstrap_test@accounts.fraudes.invalid",
          name: "bootstrap_test",
          password: "BootstrapPassword-12345",
          role: "admin",
          data: { username: "bootstrap_test", displayUsername: "bootstrap_test" },
        },
      });
      return user;
    });
    const [credential] = await testDb.select({ password: schema.accounts.password })
      .from(schema.accounts).where(eq(schema.accounts.userId, user.id));
    const sessions = await testDb.select({ id: schema.sessions.id })
      .from(schema.sessions).where(eq(schema.sessions.userId, user.id));
    assert.equal(user.role, "admin");
    assert.ok(credential?.password);
    assert.notEqual(credential.password, "BootstrapPassword-12345");
    assert.equal(sessions.length, 0);
  } finally {
    if (previousURL === undefined) delete process.env.BETTER_AUTH_URL;
    else process.env.BETTER_AUTH_URL = previousURL;
  }
});

test("en Preview, seuls les clients de l’origine canonique obtiennent le cookie HTTPS", async () => {
  await migrations;
  const username = "preview_test";
  const password = "PreviewPassword-12345";
  const userId = await createUser(username, password);
  const previewURL = "https://fraudes-branch.example";
  process.env.BETTER_AUTH_URL = previewURL;
  const previousVercelEnv = process.env.VERCEL_ENV;
  process.env.VERCEL_ENV = "preview";
  try {
    const previewAuth = createAuth(testDb);
    const login = (origin: string) => previewAuth.handler(
      new Request(`${previewURL}/api/auth/sign-in/username`, {
        method: "POST",
        headers: { "content-type": "application/json", origin, "x-real-ip": "192.0.2.201" },
        body: JSON.stringify({ username, password }),
      }),
    );
    assert.equal((await login("https://fraudes-other.example")).status, 403);
    const response = await login(previewURL);
    assert.equal(response.status, 200);
    const cookie = response.headers.getSetCookie().find((item) => item.includes("session_token="));
    assert.ok(cookie);
    assert.ok(cookie.startsWith("__Secure-"));
    assert.match(cookie, /; Secure(?:;|$)/i);
    assert.match(cookie, /; HttpOnly(?:;|$)/i);
    assert.match(cookie, /; SameSite=Lax(?:;|$)/i);
    assert.doesNotMatch(cookie, /; Domain=/i);
    const headers = new Headers({ cookie: cookie.split(";")[0] });
    const session = await previewAuth.api.getSession({ headers });
    assert.equal(session?.user.id, userId);
  } finally {
    process.env.BETTER_AUTH_URL = baseURL;
    if (previousVercelEnv === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = previousVercelEnv;
  }
});

after(async () => {
  await client.close();
});
