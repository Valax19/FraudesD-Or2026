import type { Page } from "playwright-core";

export async function observeAudio(page: Page) {
  await page.addInitScript(() => {
    const calls: { when: number; offset: number; hz: number; length: number; rms: number; state: string }[] = [];
    const outputs = new Map<BaseAudioContext, AnalyserNode>();
    Object.assign(window, { calls, signalLevel() {
      let peak = 0;
      for (const meter of outputs.values()) {
        const samples = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        for (const x of samples) peak = Math.max(peak,Math.abs(x));
      }
      return peak;
    } });
    // Measure the actual Web Audio output graph just upstream of the device.
    // No recording is retained and the browser's autoplay setting is enforced.
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function(this: AudioNode, ...args: unknown[]) {
      if (args[0] === this.context.destination) {
        let meter = outputs.get(this.context);
        if (!meter) {
          meter = this.context.createAnalyser();
          outputs.set(this.context, meter);
        }
        Reflect.apply(connect, this, [meter]);
      }
      return Reflect.apply(connect, this, args);
    } as typeof connect;
    const native = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, duration?: number) {
      const data = this.buffer?.getChannelData(0);
      if (data) {
        let power = 0;
        for (const sample of data) power += sample * sample;
        calls.push({ when, offset, length: data.length, hz: this.context.sampleRate, state: this.context.state,
          rms: Math.sqrt(power / data.length) });
      }
      native.call(this, when, offset, duration);
    };
  });
}
