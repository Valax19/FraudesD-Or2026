import type { Screen } from "@/lib/quiz/display";
import { scoreId, crowdId, loopId, filmAssets } from "@/lib/quiz/film";
import { StemBus } from "./StemBus";

type Plan = Screen["audio"];
const lanes = ["bed", "effect", "countdown", "accent", "crowd", "finale"] as const;
type Lane = typeof lanes[number];
type Voice = { source: AudioBufferSourceNode; gain: GainNode; token: string; start: number; ended: boolean };

function ramp(param: AudioParam, now: number, target: number, seconds: number) {
  const level = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(level, now);
  param.linearRampToValueAtTime(target, now + seconds);
}

// Only instantiated by the broadcast after a local user gesture. All voices,
// including the original blind-test mixer, share one AudioContext.
export class ShowAudio extends StemBus {
  private voices = new Map<Lane, Voice>();
  private cache = new Map<string, Promise<AudioBuffer>>();
  private request = new AbortController();
  private version = 0;
  private effectsOut = this.context.createGain();
  private bedsOut = this.context.createGain();
  private masked = false;

  constructor() {
    super();
    this.effectsOut.connect(this.context.destination);
    this.bedsOut.connect(this.musicOut);
    // Warm up both film buffers after the TV's audio gesture.
    for (const id of [scoreId, crowdId, loopId]) void this.buffer(id).catch(() => undefined);
  }

  private buffer(id: string) {
    const cached = this.cache.get(id);
    if (cached) return cached;
    const path = filmAssets.includes(id) ? "/api/quiz/film?asset=" : "/api/quiz/media/";
    const promise = fetch(path + id, { cache: "no-store", signal: this.request.signal })
      .then(res => { if (!res.ok) throw new Error("Son indisponible"); return res.arrayBuffer(); })
      .then(bytes => this.context.decodeAudioData(bytes));
    this.cache.set(id, promise);
    promise.catch(() => { if (this.cache.get(id) === promise) this.cache.delete(id); });
    // Keep a small decoded cache even when a show uses many long cues.
    if (this.cache.size > 6) this.cache.delete(this.cache.keys().next().value!);
    return promise;
  }

  private maskBed() {
    const active = (lane: Lane) => this.voices.get(lane)?.ended === false;
    const mask = active("effect") || active("crowd") || active("finale");
    if (mask === this.masked) return;
    this.masked = mask;
    ramp(this.bedsOut.gain, this.context.currentTime, mask ? 0 : 1, mask ? .35 : .72);
  }

  private fade(lane: Lane, seconds: number) {
    const voice = this.voices.get(lane);
    if (!voice) return;
    this.voices.delete(lane);
    voice.source.onended = null;
    if (voice.ended) return;
    const now = this.context.currentTime;
    // A scheduled cheer must never begin during the outgoing fade.
    if (now <= voice.start) {
      voice.source.stop(now);
      return;
    }
    ramp(voice.gain.gain, now, 0, seconds);
    voice.source.stop(now + seconds);
  }

  private async voice(lane: Lane, plan: Plan, offset: number, version: number, exit: number) {
    const clip = plan[lane];
    const token = JSON.stringify(clip);
    if (this.voices.get(lane)?.token === token) return;
    this.fade(lane, lane === "accent" ? .055 : lane === "countdown" ? .09 : lane === "finale" ? .62 : exit);
    if (!clip) return;
    const age = () => (Date.now() + offset - clip.at) / 1000;
    if (clip.limit !== null && age() >= clip.limit / 1000) return;
    const buffer = await this.buffer(clip.id);
    const ctx = this.context;
    if (this.version !== version || ctx.state !== "running") return;
    const time = age();
    const start = ctx.currentTime + Math.max(.012, -time);
    const position = lane === "accent" && time < .8 ? 0 : Math.max(0, time + .012);
    const limit = clip.limit === null ? Infinity : clip.limit / 1000;
    const remaining = (clip.loop ? limit : Math.min(limit, buffer.duration)) - position;
    if (remaining <= 0) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = clip.loop;
    const gain = ctx.createGain();
    const fade = Math.min(remaining / 3, lane === "finale" ? (clip.id === loopId ? 1.15 : .24) : lane === "bed" ? .55 : lane === "effect" ? .18 : .01);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(1, start + fade);
    const out = lane === "bed" ? this.bedsOut : lane === "accent" || lane === "crowd" ? this.effectsOut : this.musicOut;
    source.connect(gain).connect(out);
    const voice = { source, gain, token, start, ended: false };
    this.voices.set(lane, voice);
    source.onended = () => {
      voice.ended = true;
      this.maskBed();
    };
    this.maskBed();
    source.start(start, position % buffer.duration);
    if (Number.isFinite(remaining)) {
      gain.gain.setValueAtTime(1, start + remaining - fade);
      gain.gain.linearRampToValueAtTime(0, start + remaining);
      source.stop(start + remaining);
    }
  }

  async render(screen: Screen, offset: number) {
    const version = ++this.version;
    const plan = screen.audio;
    const now = this.context.currentTime;
    const music = plan.master * plan.music / 10000;
    this.musicOut.gain.setTargetAtTime(music, now, .025);
    this.effectsOut.gain.setTargetAtTime(plan.master * plan.effects / 10000, now, .025);
    const filmExit = this.voices.has("crowd") && !plan.crowd;
    const exit = screen.music || plan.countdown ? .12 : filmExit ? .16 : screen.card ? .26 : .42;
    try {
      await Promise.all([this.sync(screen.music, offset, screen.paused),
        ...lanes.map(lane => this.voice(lane, plan, offset, version, exit))]);
    } finally {
      if (version === this.version) this.maskBed();
    }
  }

  override dispose() {
    this.version++;
    this.request.abort();
    lanes.forEach(lane => this.fade(lane, .02));
    this.cache.clear();
    super.dispose();
  }
}
