import { useEffect, useRef, useState, useCallback } from 'react';

export type AcousticWakeGesture = 'clap' | 'flick' | 'combo';

export interface ClapDetectorOptions {
  enabled: boolean;
  paused: boolean;
  sensitivity: number; // 0.25 (strict) to 0.90 (high sensitivity)
  mode: 'any' | 'combo' | 'double';
  onClapDetected: (gesture: AcousticWakeGesture) => void;
}

export function playJarvisWakeChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number, gainPeak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    // Crisp dual-tone futuristic wake chime
    playTone(659.25, 0, 0.1, 0.16);
    playTone(987.77, 0.07, 0.14, 0.18);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 320);
  } catch {
    // Ignore audio context autoplay restrictions if browser blocks chime
  }
}

export function useClapDetector({
  enabled,
  paused,
  sensitivity,
  mode,
  onClapDetected,
}: ClapDetectorOptions) {
  const [supported, setSupported] = useState(false);
  const [isArmed, setIsArmed] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [clapError, setClapError] = useState<string | null>(null);
  const [lastDetectedGesture, setLastDetectedGesture] = useState<AcousticWakeGesture | null>(null);
  const [comboAwaitingFlick, setComboAwaitingFlick] = useState(false);

  const onClapRef = useRef(onClapDetected);
  onClapRef.current = onClapDetected;

  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  const sensitivityRef = useRef(sensitivity);
  sensitivityRef.current = sensitivity;

  const modeRef = useRef(mode);
  modeRef.current = mode;

  // Threshold maps sensitivity [0.25 .. 0.90] -> clap peak threshold [0.46 .. 0.15]
  const computeClapThreshold = useCallback((sens: number) => {
    const clamped = Math.min(0.92, Math.max(0.2, sens));
    return 0.56 - clamped * 0.44;
  }, []);

  // Finger flicks/snaps are sharper and quieter than claps, so use ~62% of clap amplitude threshold
  // paired with a strict high-frequency crispness filter (2kHz - 8kHz).
  const computeFlickThreshold = useCallback(
    (sens: number) => Math.max(0.09, computeClapThreshold(sens) * 0.62),
    [computeClapThreshold]
  );

  useEffect(() => {
    setSupported(
      typeof navigator !== 'undefined' &&
        Boolean(navigator.mediaDevices?.getUserMedia) &&
        typeof window !== 'undefined' &&
        Boolean(
          window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        )
    );
  }, []);

  useEffect(() => {
    if (!enabled) {
      setIsArmed(false);
      setAudioLevel(0);
      setClapError(null);
      setComboAwaitingFlick(false);
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    let audioCtx: AudioContext | null = null;
    let intervalId: number | null = null;

    const cleanup = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
        stream = null;
      }
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
        audioCtx = null;
      }
      setIsArmed(false);
      setAudioLevel(0);
      setComboAwaitingFlick(false);
    };

    const startMonitoring = async () => {
      try {
        setClapError(null);
        if (!navigator.mediaDevices?.getUserMedia) {
          setClapError('Microphone audio access is unavailable in this browser.');
          return;
        }

        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });

        if (cancelled) {
          cleanup();
          return;
        }

        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          setClapError('Web Audio API is unavailable in this browser.');
          cleanup();
          return;
        }

        audioCtx = new AudioCtx();
        if (audioCtx.state === 'suspended') {
          await audioCtx.resume();
        }

        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        // 1024 samples @ 48kHz ~= 21.3ms window; polling every 12ms guarantees zero missed 10ms finger flicks!
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.08;
        source.connect(analyser);

        const timeData = new Uint8Array(analyser.fftSize);
        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const sampleRate = audioCtx.sampleRate;
        const binHz = sampleRate / analyser.fftSize;

        // Frequency bands:
        // Low rumble / voice fundamental: 80Hz - 600Hz
        // Clap mid-high body: 1000Hz - 5000Hz
        // Finger flick / snap sharp transient: 2000Hz - 8500Hz
        const lowEndBin = Math.max(1, Math.floor(600 / binHz));
        const clapStartBin = Math.max(2, Math.floor(1000 / binHz));
        const clapEndBin = Math.min(freqData.length - 1, Math.floor(5000 / binHz));
        const flickStartBin = Math.max(3, Math.floor(2000 / binHz));
        const flickEndBin = Math.min(freqData.length - 1, Math.floor(8500 / binHz));

        let ambientFloor = 0.035;
        let lastImpulseTime = 0;
        let firstImpulseTime = 0;
        let firstImpulseType: 'clap' | 'flick' | null = null;
        let lastTriggerTime = 0;
        let highFramesStreak = 0;
        let meterTick = 0;

        setIsArmed(true);

        intervalId = window.setInterval(() => {
          if (cancelled || !analyser) return;

          const now = Date.now();

          // Reset pending combo state if 1.6s elapsed without second gesture
          if (firstImpulseTime > 0 && now - firstImpulseTime > 1600) {
            firstImpulseTime = 0;
            firstImpulseType = null;
            setComboAwaitingFlick(false);
          }

          if (pausedRef.current) {
            highFramesStreak = 0;
            firstImpulseTime = 0;
            firstImpulseType = null;
            setComboAwaitingFlick(false);
            setAudioLevel(0);
            return;
          }

          analyser.getByteTimeDomainData(timeData);
          let peak = 0;
          for (let i = 0; i < timeData.length; i++) {
            const amp = Math.abs(timeData[i] - 128) / 128;
            if (amp > peak) peak = amp;
          }

          // Smooth ~16fps meter updates
          meterTick = (meterTick + 1) % 5;
          if (meterTick === 0) {
            setAudioLevel(Math.min(100, Math.round(peak * 130)));
          }

          const clapThreshold = computeClapThreshold(sensitivityRef.current);
          const flickThreshold = computeFlickThreshold(sensitivityRef.current);

          // Update ambient noise floor slowly when quiet
          if (peak < flickThreshold * 0.85) {
            ambientFloor = ambientFloor * 0.95 + peak * 0.05;
            highFramesStreak = 0;
            return;
          }

          highFramesStreak += 1;

          // Ignore sustained loud speech or continuous background noise (> ~190ms)
          if (highFramesStreak > 16) {
            return;
          }

          // Refractory period between discrete impulses (130ms) and after full wake (1700ms)
          if (now - lastImpulseTime < 130 || now - lastTriggerTime < 1700) {
            return;
          }

          const dynamicRatio = peak / Math.max(0.02, ambientFloor);
          if (dynamicRatio < 2.1) {
            return;
          }

          // Inspect frequency spectrum to distinguish crisp claps & finger flicks from low bumps/vowels
          analyser.getByteFrequencyData(freqData);

          let lowSum = 0;
          for (let i = 1; i <= lowEndBin; i++) lowSum += freqData[i];
          const lowAvg = lowSum / Math.max(1, lowEndBin);

          let clapSum = 0;
          for (let i = clapStartBin; i <= clapEndBin; i++) clapSum += freqData[i];
          const clapAvg = clapSum / Math.max(1, clapEndBin - clapStartBin + 1);

          let flickSum = 0;
          for (let i = flickStartBin; i <= flickEndBin; i++) flickSum += freqData[i];
          const flickAvg = flickSum / Math.max(1, flickEndBin - flickStartBin + 1);

          // Classify impulse:
          // 1. Hand Clap: higher amplitude + strong broadband 1-5kHz energy
          const isClap =
            peak >= clapThreshold && clapAvg > 20 && clapAvg >= lowAvg * 0.3;

          // 2. Finger Flick / Snap: ultra-crisp short transient with high 2-8.5kHz ratio over low rumble
          const isFlick =
            !isClap &&
            highFramesStreak <= 9 &&
            peak >= flickThreshold &&
            dynamicRatio >= 2.25 &&
            flickAvg > 12 &&
            flickAvg >= lowAvg * 0.45;

          if (!isClap && !isFlick) {
            return;
          }

          const detectedType: 'clap' | 'flick' = isClap ? 'clap' : 'flick';
          lastImpulseTime = now;

          if (modeRef.current === 'any') {
            lastTriggerTime = now;
            setLastDetectedGesture(detectedType);
            onClapRef.current(detectedType);
          } else if (modeRef.current === 'combo') {
            // Clap + Finger Flick (or Flick + Clap) within 1.6s triggers immediately
            if (firstImpulseTime > 0 && now - firstImpulseTime <= 1600) {
              const isMixedCombo = firstImpulseType !== detectedType;
              // Trigger on clap+flick (or allow a crisp second flick/clap if the mic classified both similarly)
              if (isMixedCombo || now - firstImpulseTime >= 160) {
                firstImpulseTime = 0;
                firstImpulseType = null;
                setComboAwaitingFlick(false);
                lastTriggerTime = now;
                setLastDetectedGesture('combo');
                onClapRef.current('combo');
              }
            } else {
              firstImpulseTime = now;
              firstImpulseType = detectedType;
              setComboAwaitingFlick(true);
            }
          } else {
            // Double clap or double finger flick within 950ms
            if (firstImpulseTime > 0 && now - firstImpulseTime <= 950) {
              firstImpulseTime = 0;
              firstImpulseType = null;
              setComboAwaitingFlick(false);
              lastTriggerTime = now;
              setLastDetectedGesture(detectedType);
              onClapRef.current(detectedType);
            } else {
              firstImpulseTime = now;
              firstImpulseType = detectedType;
            }
          }
        }, 12);
      } catch (err) {
        if (cancelled) return;
        const name = (err as { name?: string })?.name;
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setClapError(
            'Microphone access was denied. Allow microphone permission in Chrome to enable Clap & Finger Flick Wake.'
          );
        } else {
          setClapError('Could not start Clap & Finger Flick listener. Please check your microphone.');
        }
        cleanup();
      }
    };

    void startMonitoring();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [enabled, computeClapThreshold, computeFlickThreshold]);

  // Show the finger flick threshold marker (the lower trigger boundary) so users see both flicks & claps cross it
  const thresholdPercent = Math.min(
    95,
    Math.round(computeFlickThreshold(sensitivity) * 130)
  );

  return {
    supported,
    isArmed,
    audioLevel,
    thresholdPercent,
    clapError,
    lastDetectedGesture,
    comboAwaitingFlick,
  };
}
