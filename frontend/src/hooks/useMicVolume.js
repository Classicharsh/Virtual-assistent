import { useState, useEffect, useRef } from "react";

/**
 * useMicVolume — Real-time microphone volume levels using AudioContext
 * Tracks average signal amplitude when isActive is true.
 */
export function useMicVolume(isActive) {
  const [volume, setVolume] = useState(0);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const streamRef = useRef(null);
  const animationFrameRef = useRef(null);

  useEffect(() => {
    if (!isActive) {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }
      setVolume(0);
      return;
    }

    let isCancelled = false;

    async function initAudio() {
      try {
        console.log("[MicVolume] Starting mic analyser stream...");
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (isCancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;

        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        const audioCtx = new AudioContextClass();
        audioContextRef.current = audioCtx;

        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 32;
        analyserRef.current = analyser;

        const source = audioCtx.createMediaStreamSource(stream);
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        function updateVolume() {
          if (isCancelled) return;
          analyser.getByteFrequencyData(dataArray);

          let sum = 0;
          for (let i = 0; i < dataArray.length; i++) {
            sum += dataArray[i];
          }
          const average = sum / dataArray.length;
          // Normalize volume to a 0..1 scale (byte values are 0..255)
          const normalized = Math.min(1, average / 110); // 110 matches typical conversational volume
          setVolume(normalized);

          animationFrameRef.current = requestAnimationFrame(updateVolume);
        }

        updateVolume();
      } catch (err) {
        console.warn("[MicVolume] Failed to start microphone volume tracking:", err);
      }
    }

    initAudio();

    return () => {
      isCancelled = true;
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioContextRef.current) {
        try {
          audioContextRef.current.close();
        } catch (e) {}
      }
    };
  }, [isActive]);

  return volume;
}
