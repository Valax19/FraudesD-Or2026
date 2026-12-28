import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { getActiveSession } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AUDIO_FILES: Record<string, { file: string; type: string }> = {
  "7f2a9c": { file: "a_91d4f7.m4a", type: "audio/mp4" },
  "0a51e6": { file: "a_250b8c.mp3", type: "audio/mpeg" },
  "31bd8f": { file: "a_47ce20.mp3", type: "audio/mpeg" },
  "e2d11c": { file: "a_384fac.mp3", type: "audio/mpeg" },
  "93b57a": { file: "a_7b1d03.mp3", type: "audio/mpeg" },
  "56ce20": { file: "a_f05c71.mp3", type: "audio/mpeg" },
  "8814a3": { file: "a_62e9a1.mp3", type: "audio/mpeg" },
  "3f2a6d": { file: "a_8fc1d2.mp3", type: "audio/mpeg" },
  "c0925e": { file: "a_e86b40.mp3", type: "audio/mpeg" },
  "4d183b": { file: "a_3d57a9.mp3", type: "audio/mpeg" },
  "ad61f2": { file: "a_9c52b4.mp3", type: "audio/mpeg" },
  "c7e402": { file: "a_0d5f31.mp3", type: "audio/mpeg" },
  "8b03dd": { file: "a_6a09ce.mp3", type: "audio/mpeg" },
  "d4901a": { file: "a_74c0d8.mp3", type: "audio/mpeg" },
  "6fbb28": { file: "a_b19e62.mp3", type: "audio/mpeg" },
};

function rangeNotSatisfiable(size: number) {
  return new Response(null, {
    status: 416,
    headers: { "Content-Range": "bytes */" + size, "Accept-Ranges": "bytes" },
  });
}

async function serveAudio(request: Request, id: string, headOnly = false) {
  const session = await getActiveSession(request.headers);
  if (!session) {
    return new Response(null, {
      status: 401,
      headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  }

  if (!Object.hasOwn(AUDIO_FILES, id)) return new Response(null, { status: 404 });
  const asset = AUDIO_FILES[id];

  const filePath = path.join(process.cwd(), "private-audio", asset.file);
  let size: number;
  try {
    size = (await stat(filePath)).size;
  } catch {
    return new Response(null, { status: 404 });
  }

  const requestedRange = request.headers.get("range");
  let start = 0;
  let end = size - 1;
  let status = 200;
  if (requestedRange) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(requestedRange);
    if (!match || (!match[1] && !match[2])) return rangeNotSatisfiable(size);
    if (!match[1]) {
      const suffixLength = Number(match[2]);
      if (!Number.isFinite(suffixLength) || suffixLength <= 0) return rangeNotSatisfiable(size);
      start = Math.max(0, size - suffixLength);
    } else {
      start = Number(match[1]);
      if (match[2]) end = Number(match[2]);
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start >= size || start > end) {
      return rangeNotSatisfiable(size);
    }
    end = Math.min(end, size - 1);
    status = 206;
  }

  const headers = new Headers({
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "Content-Length": String(end - start + 1),
    "Content-Type": asset.type,
    "X-Content-Type-Options": "nosniff",
  });
  if (status === 206) headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
  if (headOnly) return new Response(null, { status, headers });

  const file = createReadStream(filePath, { start, end });
  return new Response(Readable.toWeb(file) as ReadableStream, { status, headers });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return serveAudio(request, id);
}

export async function HEAD(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return serveAudio(request, id, true);
}
