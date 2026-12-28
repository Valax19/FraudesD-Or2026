import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/authorization";
import LoginForm from "@/components/auth/LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await getServerSession()) redirect("/profil");
  return (
    <main className="min-h-screen grid place-items-center bg-black px-5 py-12 text-white">
      <section className="w-full max-w-md rounded-2xl border border-white/15 bg-white/[0.04] p-8 shadow-2xl shadow-black/40">
        <p className="text-xs uppercase tracking-[0.3em] text-[#D6AF3E]">Fraudes</p>
        <h1 className="mt-3 text-3xl font-semibold">Connexion</h1>
        <p className="mt-2 text-sm text-white/60">Connecte-toi avec le pseudo fourni par l’administrateur.</p>
        <div className="mt-7"><LoginForm /></div>
      </section>
    </main>
  );
}
