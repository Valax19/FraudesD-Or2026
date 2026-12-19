"use client";

import { useEffect, useRef } from "react";
import { publishWaitingAudioSignal } from "./sequence/audio-signal";

export default function WaitingAmbience({
  src,
  volume,
  onEnded,
  onFailure,
  onPlaying,
}: {
  src: string;
  volume: number;
  onEnded: () => void;
  onFailure: () => void;
  onPlaying: () => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const element = audioRef.current;
    if (!element) return;
    const activeElement: HTMLAudioElement = element;

    const targetVolume = Math.max(0, Math.min(1, volume));
    activeElement.volume = 0;
    let disposed = false;
    let audioContext: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaElementAudioSourceNode | null = null;
    let animationFrame = 0;
    let volumeFrame = 0;
    let previousLow = 0;
    let smoothedLow = 0;
    let smoothedMid = 0;
    let smoothedHigh = 0;
    let smoothedEnergy = 0;
    let frequencyData: Uint8Array<ArrayBuffer> | null = null;

    function handleEnded() {
      if (disposed) return;
      publishWaitingAudioSignal({ active: false, low: 0, mid: 0, high: 0, energy: 0, beat: 0 });
      onEnded();
    }

    function handleError() {
      if (disposed) return;
      publishWaitingAudioSignal({ active: false, low: 0, mid: 0, high: 0, energy: 0, beat: 0 });
      onFailure();
    }

    function removeGestureListeners() {
      window.removeEventListener("pointerdown", startFromGesture);
      window.removeEventListener("keydown", startFromGesture);
    }

    function startAnalysis() {
      if (disposed || animationFrame || !window.AudioContext) return;
      try {
        audioContext ??= new window.AudioContext();
        analyser ??= audioContext.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        if (!source) {
          source = audioContext.createMediaElementSource(activeElement);
          source.connect(analyser);
          analyser.connect(audioContext.destination);
        }
        if (audioContext.state === "suspended") void audioContext.resume();
        frequencyData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      } catch {
        publishWaitingAudioSignal({ active: false, low: 0, mid: 0, high: 0, energy: 0, beat: 0 });
        return;
      }

      const sample = () => {
        if (disposed || !analyser || !frequencyData || activeElement.paused || activeElement.ended) {
          animationFrame = 0;
          return;
        }
        analyser.getByteFrequencyData(frequencyData);
        const average = (from: number, to: number) => {
          let sum = 0;
          for (let index = from; index < to; index += 1) sum += (frequencyData?.[index] ?? 0) / 255;
          return sum / Math.max(1, to - from);
        };
        const low = average(2, 9);
        const mid = average(9, 36);
        const high = average(36, 96);
        const energy = low * 0.48 + mid * 0.34 + high * 0.18;
        smoothedLow += (low - smoothedLow) * 0.42;
        smoothedMid += (mid - smoothedMid) * 0.32;
        smoothedHigh += (high - smoothedHigh) * 0.24;
        smoothedEnergy += (energy - smoothedEnergy) * 0.28;
        const beat = Math.max(0, (smoothedLow - previousLow) * 2.8);
        previousLow = smoothedLow;
        publishWaitingAudioSignal({ active: true, low: smoothedLow, mid: smoothedMid, high: smoothedHigh, energy: smoothedEnergy, beat });
        animationFrame = window.requestAnimationFrame(sample);
      };
      animationFrame = window.requestAnimationFrame(sample);
    }

    function startPlayback() {
      if (disposed || !activeElement.paused) return;
      void activeElement.play().then(
        () => {
          removeGestureListeners();
          onPlaying();
          const startedAt = performance.now();
          const fadeDurationMs = 700;
          const fadeTailMs = 900;
          const rampVolume = () => {
            if (disposed || activeElement.paused || activeElement.ended) {
              volumeFrame = 0;
              return;
            }
            const elapsed = performance.now() - startedAt;
            const fadeIn = Math.min(1, elapsed / fadeDurationMs);
            const remaining = Number.isFinite(activeElement.duration)
              ? Math.max(0, activeElement.duration - activeElement.currentTime) * 1_000
              : Number.POSITIVE_INFINITY;
            const fadeOut = Math.min(1, remaining / fadeTailMs);
            activeElement.volume = targetVolume * fadeIn * fadeOut;
            volumeFrame = window.requestAnimationFrame(rampVolume);
          };
          volumeFrame = window.requestAnimationFrame(rampVolume);
          startAnalysis();
        },
        () => onFailure(),
      );
    }

    function startFromGesture() {
      startPlayback();
    }

    activeElement.addEventListener("ended", handleEnded);
    activeElement.addEventListener("error", handleError);
    window.addEventListener("pointerdown", startFromGesture);
    window.addEventListener("keydown", startFromGesture);
    startPlayback();

    return () => {
      disposed = true;
      removeGestureListeners();
      activeElement.removeEventListener("ended", handleEnded);
      activeElement.removeEventListener("error", handleError);
      activeElement.pause();
      window.cancelAnimationFrame(animationFrame);
      window.cancelAnimationFrame(volumeFrame);
      publishWaitingAudioSignal({ active: false, low: 0, mid: 0, high: 0, energy: 0, beat: 0 });
      source?.disconnect();
      analyser?.disconnect();
      if (audioContext && audioContext.state !== "closed") void audioContext.close();
    };
  }, [src, volume, onEnded, onFailure, onPlaying]);

  return (
    <audio
      ref={audioRef}
      className="waiting-ambience"
      src={src}
      autoPlay
      preload="auto"
      playsInline
      aria-hidden="true"
    />
  );
}
