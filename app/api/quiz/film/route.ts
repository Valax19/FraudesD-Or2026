import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { authorize, fail, privateHeaders } from "@/lib/quiz/access";
import { filmAssets, loops } from "@/lib/quiz/film";
import { countries } from "@/lib/quiz/countries";

export async function GET(request: Request) {
  try {
    const session = await authorize(request, false);
    if (session instanceof Response) return session;
    const asset = new URL(request.url).searchParams.get("asset") ?? "";
    const flag = countries.includes(asset);
    if (!flag && !filmAssets.includes(asset)) return fail("Ressource inconnue.", 404);
    const path = flag ? join(process.cwd(), "node_modules/flag-icons/flags/4x3", asset.toLowerCase() + ".svg")
      : join(process.cwd(), "private-quiz", asset + (loops.includes(asset) ? ".flac" : ".mp3"));
    return new Response(new Uint8Array(await readFile(path)), {
      headers: { ...privateHeaders, "Content-Type": flag ? "image/svg+xml" : loops.includes(asset) ? "audio/flac" : "audio/mpeg",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
    });
  } catch {
    return fail("Lecture impossible.", 503);
  }
}
