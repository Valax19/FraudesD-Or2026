"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function LoginForm() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const result = await authClient.signIn.username({
        username: String(form.get("username") ?? "").trim(),
        password: String(form.get("password") ?? ""),
      });
      if (result.error) {
        setError(result.error.status === 429
          ? "Trop de tentatives. Réessaie dans une minute."
          : "Pseudo ou mot de passe incorrect.");
        return;
      }
      router.replace("/profil");
      router.refresh();
    } catch {
      setError("La connexion a échoué. Réessaie dans un instant.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={submit}>
      <label className="block text-sm text-white/80" htmlFor="username">Pseudo
        <input id="username" name="username" autoComplete="username" required minLength={3} maxLength={30} pattern="[A-Za-z0-9_]+" className="mt-2 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-3 text-white outline-none focus:border-[#D6AF3E]" />
      </label>
      <label className="block text-sm text-white/80" htmlFor="password">Mot de passe
        <input id="password" name="password" type="password" autoComplete="current-password" required minLength={12} maxLength={128} className="mt-2 w-full rounded-lg border border-white/15 bg-black/50 px-3 py-3 text-white outline-none focus:border-[#D6AF3E]" />
      </label>
      {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <button disabled={pending} className="w-full rounded-lg bg-[#D6AF3E] px-4 py-3 font-semibold text-black transition hover:brightness-110 disabled:opacity-60">
        {pending ? "Connexion…" : "Se connecter"}
      </button>
      <p className="text-xs leading-relaxed text-white/45">Les comptes sont créés par l’administrateur. Il n’y a pas d’inscription publique.</p>
    </form>
  );
}
