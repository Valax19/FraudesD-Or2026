import { APIError } from "better-auth/api";
import { accountOperation, manageAccount } from "@/lib/admin-accounts";
import { getAuthBaseURL } from "@/lib/auth-config";

export const runtime = "nodejs";

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(getAuthBaseURL()).origin) {
    return new Response(null, { status: 403, headers });
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return new Response(null, { status: 415, headers });
  }
  const input = accountOperation.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400, headers });

  try {
    const account = await manageAccount(input.data, request.headers);
    if (account) return Response.json(account, { status: 201, headers });
    return new Response(null, { status: 204, headers });
  } catch (error) {
    if (error instanceof APIError && error.statusCode < 500) {
      return new Response(null, { status: error.statusCode, headers });
    }
    throw error;
  }
}
