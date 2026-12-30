import { maxUpload, sampleRate } from "./model";

// Fixed-format mono PCM. No filename, tags, cover art or artist metadata can be
// copied into the audio delivered to the audience.
export function header(samples: number) {
  const view = new DataView(new ArrayBuffer(44));
  const tag = (offset: number, name: string) => {
    for (let i = 0; i < name.length; i++) view.setUint8(offset + i, name.charCodeAt(i));
  };
  tag(0, "RIFF");
  view.setUint32(4, 36 + samples * 2, true);
  tag(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, samples * 2, true);
  return new Uint8Array(view.buffer);
}

export function validWave(bytes: Uint8Array) {
  if (bytes.length > maxUpload || bytes.length < sampleRate * 2 + 44 || bytes.length % 2 !== 0) return false;
  return header((bytes.length - 44) / 2).every((byte, i) => byte === bytes[i]);
}

export function wave(samples: Float32Array) {
  const value = new Uint8Array(44 + samples.length * 2);
  value.set(header(samples.length));
  const view = new DataView(value.buffer);
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), true);
  }
  return value;
}
