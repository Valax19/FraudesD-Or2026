import type { Screen } from "@/lib/quiz/display";
import { elapsed } from "@/lib/quiz/time";

type Channel = { source: AudioBufferSourceNode; gain: GainNode };

// Five deterministic, original metronome/test signals on one sample grid.
// Layer 5 uses vowel-like formants. There are no recorded stems or song samples.
function testSignal(ctx: BaseAudioContext, layer: number) {
  const hz = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, hz * 8, hz);
  const x = buffer.getChannelData(0);
  const tau = Math.PI * 2;
  let noise = 137;
  for (let i = 0; i < x.length; i++) {
    const t = i / hz;
    const beat = t % .5;
    const u = t % 2;
    const sine = (f: number) => Math.sin(tau * f * t);
    if (layer === 0) {
      noise = (noise * 16807) % 2147483647;
      const click = (noise / 1073741824 - 1) * Math.exp(-65 * (t % .25));
      x[i] = .25 * Math.sin(tau * (50 * beat + 1.9 * (1 - Math.exp(-40 * beat)))) * Math.exp(-14 * beat)
        + (t % 1 >= .5 ? .23 : .09) * click;
    } else if (layer === 1) {
      x[i] = .18 * (sine(82) + .25 * sine(164)) * Math.pow(Math.sin(Math.PI * beat * 2), 2);
    } else if (layer === 2) {
      x[i] = .07 * (sine(246) + sine(328) + sine(492)) * Math.sin(Math.PI * u / 2);
    } else if (layer === 3) {
      const bell = (t + .25) % .5;
      x[i] = .12 * (sine(656) + .4 * sine(1314)) * Math.exp(-7 * bell) * Math.min(1, bell * 150);
    } else {
      const vowel = Math.sin(tau * 164 * t + .17 * sine(5));
      const formants = sine(492) + .65 * sine(820) + .4 * sine(1148);
      x[i] = (.085 * vowel + .052 * formants) * Math.pow(Math.sin(Math.PI * u), 4);
    }
  }
  return buffer;
}

export class StemBus {
  private buffers = new Map<string, Promise<AudioBuffer>>();
  private sources = new Map<string, Channel>();
  private epoch: number | null = null;
  private transport = "";
  private generation = 0;
  private clips = "";
  private controller = new AbortController();
  readonly context = new AudioContext({ latencyHint: "interactive" });

  readonly musicOut = this.context.createGain();

  constructor() {
    this.musicOut.connect(this.context.destination);
  }

  private load(id: string, index: number) {
    const cached = this.buffers.get(id);
    if (cached) return cached;
    const promise = id.startsWith("test-")
      ? Promise.resolve(testSignal(this.context, index))
      : fetch("/api/quiz/media/" + id, { cache: "no-store", signal: this.controller.signal })
        .then(res => { if (!res.ok) throw new Error("Piste indisponible."); return res.arrayBuffer(); })
        .then(bytes => this.context.decodeAudioData(bytes));
    this.buffers.set(id, promise);
    promise.catch(() => { if (this.buffers.get(id) === promise) this.buffers.delete(id); });
    return promise;
  }

  private silence() {
    this.sources.forEach(({ source, gain }) => {
      const now = this.context.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0, now, .003);
      source.stop(now + .02);
    });
    this.sources.clear();
    this.epoch = null;
    this.transport = "";
  }

  async sync(music: Pick<NonNullable<Screen["music"]>, "tracks" | "layer" | "clock"> | null, offset: number, paused: boolean) {
    const request = ++this.generation;
    const ids = music?.tracks === "demo"
      ? Array.from({ length: music.layer }, (_, i) => "test-" + i)
      : music?.tracks ?? [];
    const key = ids[0] ?? "";
    if (this.clips !== key) {
      this.silence();
      this.controller.abort();
      this.controller = new AbortController();
      this.buffers.clear();
      this.clips = key;
    }
    const clock = music?.clock;
    const transport = clock && !paused && clock.started !== null ? [clock.started, clock.elapsed].join("/") : "";
    if (!transport || this.transport !== transport || Array.from(this.sources.keys()).some(id => !ids.includes(id))) this.silence();
    if (!music || !clock || !ids.length) return;
    const buffers = await Promise.all(ids.map((id, i) => this.load(id, i)));
    if (this.generation !== request || !transport || this.context.state !== "running") return;
    const ctx = this.context;
    // Schedule all new stems on the exact same Web Audio sample frame. A late
    // layer seeks against the original epoch even if its network fetch was slow.
    const when = Math.ceil((ctx.currentTime + .055) * ctx.sampleRate) / ctx.sampleRate;
    if (this.epoch === null) this.epoch = ctx.currentTime - elapsed(clock, Date.now() + offset) / 1000;
    this.transport = transport;
    const base = this.epoch;
    ids.forEach((id, i) => {
      if (this.sources.has(id)) return;
      const buffer = buffers[i];
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(music.tracks === "demo" ? .75 : .38, when + .018);
      source.connect(gain).connect(this.musicOut);
      const frame = Math.round((when - base) * ctx.sampleRate) % buffer.length;
      source.start(when, frame / ctx.sampleRate);
      this.sources.set(id, { source, gain });
    });
  }

  dispose() {
    this.generation++;
    this.controller.abort();
    this.silence();
    this.context.onstatechange = null;
    void this.context.close();
  }
}
