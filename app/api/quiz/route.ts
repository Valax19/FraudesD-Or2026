import { getPacket } from "@/lib/quiz/api";

export const runtime = "nodejs";
export function GET(request: Request) {
  return getPacket(request, false);
}
