export type WaitingAudioSignal = {
  active: boolean;
  low: number;
  mid: number;
  high: number;
  energy: number;
  beat: number;
};

const listeners = new Set<(signal: WaitingAudioSignal) => void>();
const current: WaitingAudioSignal = { active: false, low: 0, mid: 0, high: 0, energy: 0, beat: 0 };

export function publishWaitingAudioSignal(signal: WaitingAudioSignal) {
  Object.assign(current, signal);
  listeners.forEach((listener) => listener(current));
}

export function subscribeWaitingAudioSignal(listener: (signal: WaitingAudioSignal) => void) {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}
