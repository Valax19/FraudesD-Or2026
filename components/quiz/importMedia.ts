import { layers, sampleRate, type Song } from "@/lib/quiz/model";
import { wave } from "@/lib/quiz/wave";

async function upload(body: Blob, logo = false): Promise<string> {
  const response = await fetch(logo ? "/api/quiz/media?logo" : "/api/quiz/media", {
    method: "POST", headers: { "Content-Type": body.type }, body,
    signal: AbortSignal.timeout(60000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.id) throw new Error(result?.error ?? "Envoi interrompu.");
  return result.id;
}

export function uploadLogo(file: File) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 12_000_000)
    throw new Error("Choisir un fichier JPEG, PNG ou WebP de 12 Mo maximum.");
  return upload(file, true);
}

export async function uploadPortrait(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12_000_000)
    throw new Error("Choisir un fichier JPEG, PNG ou WebP de moins de 12 Mo.");
  const source = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  const side = Math.min(source.width, source.height);
  canvas.width = canvas.height = Math.min(800, side);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Impossible de convertir l’image.");
  ctx.drawImage(source, (source.width-side)/2, (source.height-side)/2, side, side, 0, 0, canvas.width, canvas.height);
  source.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", .95));
  if (!blob) throw new Error("Portrait illisible.");
  return upload(blob);
}

export async function uploadSound(file: File) {
  if (!file.size || file.size > 95_000_000) throw new Error("Choisir un fichier de moins de 95 Mo.");
  const decoder = new OfflineAudioContext(1, 1, sampleRate);
  const buffer = await decoder.decodeAudioData(await file.arrayBuffer()).catch(() => null);
  if (!buffer || buffer.duration < .05 || buffer.duration > 60.05)
    throw new Error("Fournir un son décodable de 0,05 à 60 secondes. Découper les longues ambiances en boucles.");
  const frames = Math.min(buffer.length, sampleRate * 60);
  // Preserve the media API's one-second minimum by padding short effects with silence.
  const pcm = new Float32Array(Math.max(sampleRate, frames));
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    for (let n = 0; n < frames; n++) pcm[n] += data[n] / buffer.numberOfChannels;
  }
  const id = await upload(new Blob([wave(pcm)], { type: "audio/wav" }));
  return { id, ms: Math.round(pcm.length / 32), name: file.name.slice(-180) };
}

export async function uploadTracks(files: File[], start: number, length: number, notify: (message: string) => void) {
  if (files.length !== 5 || files.some(f => !f?.size || f.size > 95_000_000))
    throw new Error("Choisir les cinq pistes, de 95 Mo maximum chacune.");
  if (new Set(files.map(f => [f.name, f.lastModified, f.size].join("/"))).size !== 5)
    throw new Error("Une même piste a été sélectionnée plusieurs fois.");
  if (!Number.isFinite(start) || start < 0 || !Number.isFinite(length) || length < 1 || length > 60)
    throw new Error("La durée doit être comprise entre 1 et 60 secondes.");
  const clips: Float32Array[] = [];
  let frames = Math.round(length * sampleRate);
  const begin = Math.round(start * sampleRate);
  for (const [i, file] of files.entries()) {
    notify(`Décodage · ${layers[i]}`);
    const decoder = new OfflineAudioContext(1, 1, sampleRate);
    const decoded = await decoder.decodeAudioData(await file.arrayBuffer()).catch(() => null);
    if (!decoded) throw new Error(`${layers[i]} · format audio non reconnu par ce navigateur.`);
    const count = Math.min(frames, decoded.length - begin);
    if (count < sampleRate) throw new Error(`${layers[i]} · moins d’une seconde après le point de départ.`);
    const samples = new Float32Array(count);
    for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
      const values = decoded.getChannelData(channel);
      for (let n = 0; n < count; n++) samples[n] += values[begin + n] / decoded.numberOfChannels;
    }
    clips.push(samples);
    frames = count;
  }
  const ids = [];
  for (const [i, clip] of clips.entries()) {
    notify(`Envoi · ${layers[i]} · ${i + 1}/5`);
    ids.push(await upload(new Blob([wave(clip.subarray(0, frames))], { type: "audio/wav" })));
  }
  if (new Set(ids).size < 5) throw new Error("Deux des extraits sont identiques. Vérifier les fichiers et le point de départ.");
  return ids as Extract<Song["tracks"], string[]>;
}
