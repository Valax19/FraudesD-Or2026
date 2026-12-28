import { createInterface } from "node:readline/promises";
import { eq, sql as query } from "drizzle-orm";
import { createAuth } from "@/lib/auth-config";
import { profiles, roles, userRoles, users } from "@/db/schema";
import { seedRbac } from "@/scripts/seed-rbac";
import { MaintenanceError, withMaintenanceDatabase } from "@/scripts/db";

function promptSecret(label: string) {
  return new Promise<string>((resolve, reject) => {
    const input = process.stdin;
    process.stdout.write(label);
    input.setEncoding("utf8");
    input.setRawMode(true);
    let value = "";
    const finish = () => {
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stdout.write("\n");
    };
    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === "\u0003") {
          finish();
          reject(new MaintenanceError("Bootstrap annulé."));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish();
          resolve(value);
          return;
        }
        if (character === "\b" || character === "\u007f") {
          const lastCharacter = Array.from(value).at(-1);
          if (lastCharacter) value = value.slice(0, -lastCharacter.length);
        } else if (character >= " ") {
          value += character;
        }
      }
    };
    input.on("data", onData);
    input.resume();
  });
}

void withMaintenanceDatabase(async ({ db }) => {
  if (!process.stdin.isTTY) throw new MaintenanceError("Le bootstrap doit être lancé dans un terminal interactif.");
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  let username: string;
  try {
    username = (await terminal.question("Pseudo administrateur (3–30 caractères, lettres/chiffres/_) : ")).trim().toLowerCase();
  } finally {
    terminal.close();
  }
  if (!/^[a-z0-9_]{3,30}$/.test(username)) throw new MaintenanceError("Pseudo invalide.");
  const password = await promptSecret("Mot de passe (12 caractères minimum, saisie masquée): ");
  if (password.length < 12 || password.length > 128) throw new MaintenanceError("Mot de passe invalide.");

  await db.transaction(async (tx) => {
    await tx.execute(query`SELECT pg_advisory_xact_lock(4620261228)`);
    const existing = await tx.select({ id: users.id }).from(users).limit(1);
    if (existing.length) throw new MaintenanceError("Le bootstrap est réservé à une base vide.");

    await seedRbac(tx);
    const [adminRole] = await tx.select({ id: roles.id }).from(roles).where(eq(roles.key, "admin")).limit(1);
    if (!adminRole) throw new MaintenanceError("Rôle administrateur manquant.");

    const auth = createAuth(tx, "bootstrap");
    const created = await auth.api.createUser({
      body: {
        email: `${username}@accounts.fraudes.invalid`,
        name: username,
        password,
        role: "admin",
        data: { username, displayUsername: username },
      },
    });
    if (!created.user?.id) throw new Error("Better Auth n’a pas renvoyé le compte créé.");

    await tx.update(users)
      .set({ isPrimaryAdmin: true, emailVerified: true, updatedAt: new Date() })
      .where(eq(users.id, created.user.id));
    await tx.insert(profiles).values({ userId: created.user.id });
    await tx.insert(userRoles).values({ userId: created.user.id, roleId: adminRole.id });
  });
  console.log("Compte administrateur principal créé.");
});
