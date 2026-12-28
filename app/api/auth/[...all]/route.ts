import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = toNextJsHandler(auth);

type AuthRouteContext = { params: Promise<{ all: string[] }> };

function withClientIp(request: Request) {
  if (process.env.VERCEL === "1") return request;

  // The local Next.js server has no trusted proxy that sets the real client IP.
  const headers = new Headers(request.headers);
  headers.set("x-real-ip", "127.0.0.1");
  return new Request(request, { headers });
}

export async function GET(request: Request, { params }: AuthRouteContext) {
  const { all } = await params;
  if (all.join("/") !== "get-session") return new Response(null, { status: 404 });
  return handler.GET(withClientIp(request));
}

export async function POST(request: Request, { params }: AuthRouteContext) {
  const { all } = await params;
  const endpoint = all.join("/");
  if (endpoint !== "sign-in/username" && endpoint !== "sign-out") {
    return new Response(null, { status: 404 });
  }

  return handler.POST(withClientIp(request));
}
