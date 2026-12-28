import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, userHasPermission } from "@/lib/authorization";

export const dynamic = "force-dynamic";

export default async function AdminTestPage() {
  const session = await requireUser();
  if (session.user.role !== "admin") notFound();
  const allowed = await userHasPermission(
    session.user.id,
    "admin.test",
    undefined,
    Boolean(session.user.isPrimaryAdmin),
  );
  if (!allowed) notFound();

  return (
    <main className="min-h-screen bg-black px-5 py-12 text-white">
      <section className="mx-auto max-w-2xl rounded-2xl border border-[#D6AF3E]/35 bg-white/[0.04] p-8">
        <Link href="/profil" className="text-sm text-[#D6AF3E] hover:underline">← Profil</Link>
        <p className="mt-7 text-xs uppercase tracking-[0.25em] text-[#D6AF3E]">Accès administrateur vérifié côté serveur</p>
        <h1 className="mt-2 text-3xl font-semibold">Zone de test</h1>
        <p className="mt-3 text-sm text-white/65">Cette page confirme le contrôle de permission <code>admin.test</code> sur le serveur. Elle n’expose aucune opération de gestion.</p>
      </section>
    </main>
  );
}
