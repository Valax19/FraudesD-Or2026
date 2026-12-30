import Link from "next/link";
import { eq } from "drizzle-orm";
import { profiles } from "@/db/schema";
import { db } from "@/lib/db";
import { getUserRoleNames, requireUser, userHasPermission } from "@/lib/authorization";
import { signOut } from "@/app/profil/actions";
import { allowed } from "@/lib/quiz/access";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const session = await requireUser();
  const [[profile], roleNames, canOpenAdmin, canDirect, canWatch] = await Promise.all([
    db.select().from(profiles).where(eq(profiles.userId, session.user.id)).limit(1),
    getUserRoleNames(session.user.id),
    session.user.role === "admin" &&
      userHasPermission(session.user.id, "admin.test", undefined, Boolean(session.user.isPrimaryAdmin)),
    allowed(session, true),
    allowed(session, false),
  ]);

  return (
    <main className="min-h-screen bg-black px-5 py-12 text-white">
      <section className="mx-auto max-w-3xl rounded-2xl border border-white/15 bg-white/[0.04] p-8">
        <Link className="text-sm text-[#D6AF3E] hover:underline" href="/">← Fraudes</Link>
        <div className="mt-7 flex items-center gap-5">
          <div aria-hidden className="grid h-16 w-16 place-items-center rounded-full bg-[#D6AF3E]/15 text-2xl text-[#D6AF3E]">{session.user.name.slice(0, 1).toUpperCase()}</div>
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[#D6AF3E]">Profil</p>
            <h1 className="mt-1 text-3xl font-semibold">{session.user.name}</h1>
          </div>
        </div>
        <dl className="mt-8 grid gap-4 border-t border-white/10 pt-6 sm:grid-cols-2">
          <div><dt className="text-xs uppercase tracking-wider text-white/45">Pseudo</dt><dd className="mt-1">{session.user.username}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-white/45">Rôle(s)</dt><dd className="mt-1">{roleNames.join(", ") || "Membre"}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-white/45">Membre depuis</dt><dd className="mt-1">{new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" }).format(session.user.createdAt)}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-white/45">Profil</dt><dd className="mt-1">{profile?.bio || "Aucune information supplémentaire."}</dd></div>
        </dl>
        {canWatch && <div className="mt-7 border-y border-[#D6AF3E]/30 py-6">
          <p className="text-xs uppercase tracking-[0.24em] text-[#D6AF3E]">31 décembre 2026</p>
          <h2 className="my-3 text-2xl font-semibold">Questions pour une Fraude</h2>
          <nav className="flex flex-wrap gap-3 text-sm" aria-label="Questions pour une Fraude">
            {canDirect && <Link href="/quiz/regie" className="rounded-lg bg-[#D6AF3E] px-4 py-2 font-semibold text-black">Régie</Link>}
            <Link href="/quiz" className="rounded-lg border border-white/25 px-4 py-2">Écran de diffusion</Link>
            {canDirect && <Link href="/quiz/contenu" className="rounded-lg border border-white/25 px-4 py-2">Contenu</Link>}
            <Link href="/quiz/cartes" className="rounded-lg border border-white/25 px-4 py-2">Cartes Fraudes</Link>
          </nav>
        </div>}
        <div className="mt-8 flex flex-wrap gap-3">
          <form action={signOut}><button className="rounded-lg border border-white/20 px-4 py-2 text-sm hover:border-[#D6AF3E]">Se déconnecter</button></form>
          {canOpenAdmin && <Link href="/admin/test" className="rounded-lg bg-[#D6AF3E] px-4 py-2 text-sm font-medium text-black">Administration test</Link>}
        </div>
      </section>
    </main>
  );
}
