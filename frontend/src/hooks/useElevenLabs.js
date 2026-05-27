import { useRef, useState, useCallback, useEffect } from "react";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

/**
 * useElevenLabs — ElevenLabs TTS via backend proxy.
 * Falls back to browser SpeechSynthesis if ElevenLabs is unavailable.
 * Prevents duplicate speech, supports settings-driven rate/pitch/volume.
 */
export function useElevenLabs({ voiceId, onStart, onEnd } = {}) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState("");
  const [volume, setVolume] = useState(0);

  // Audio refs
  const audioRef = useRef(null);
  const currentUrlRef = useRef(null);
  const isSpeakingRef = useRef(false); // sync ref to prevent duplicate speech

  // Web Audio API refs for volume analysis
  const audioContextRef = useRef(null);
  const animationFrameRef = useRef(null);
  const simulationTimerRef = useRef(null);

  const synth = typeof window !== "undefined" ? window.speechSynthesis : null;

  // ── Stop all speech ─────────────────────────────────────
  const stop = useCallback(() => {
    console.log("🗣️ [TTS] Stopping all speech.");

    isSpeakingRef.current = false;

    // Cancel animation frames
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (simulationTimerRef.current) {
      clearTimeout(simulationTimerRef.current);
      simulationTimerRef.current = null;
    }

    // Stop ElevenLabs audio element
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioRef.current.onplay = null;
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
      } catch (_) {}
      audioRef.current = null;
    }

    // Revoke blob URL
    if (currentUrlRef.current) {
      try { URL.revokeObjectURL(currentUrlRef.current); } catch (_) {}
      currentUrlRef.current = null;
    }

    // Cancel browser synthesis
    if (synth) {
      try { synth.cancel(); } catch (_) {}
    }

    setIsSpeaking(false);
    setVolume(0);
  }, [synth]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stop();
      if (audioContextRef.current) {
        try { audioContextRef.current.close(); } catch (_) {}
      }
    };
  }, [stop]);

  // ── Volume analyser for ElevenLabs audio ────────────────
  const startVolumeAnalysis = useCallback((audioElement) => {
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!audioContextRef.current || audioContextRef.current.state === "closed") {
        audioContextRef.current = new AudioContextClass();
      }
      const audioCtx = audioContextRef.current;
      if (audioCtx.state === "suspended") audioCtx.resume();

      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 32;

      const source = audioCtx.createMediaElementSource(audioElement);
      source.connect(analyser);
      analyser.connect(audioCtx.destination);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (!audioRef.current || audioRef.current.paused) {
          setVolume(0);
          return;
        }
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setVolume(Math.min(1, avg / 100));
        animationFrameRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch (_) {
      // Fallback simulated volume
      const simulate = () => {
        if (!audioRef.current || audioRef.current.paused) { setVolume(0); return; }
        setVolume(0.2 + Math.random() * 0.65);
        simulationTimerRef.current = setTimeout(simulate, 80);
      };
      simulate();
    }
  }, []);

  // ── Browser SpeechSynthesis fallback ────────────────────
  const browserFallback = useCallback((text, settings = {}) => {
    if (!synth) {
      console.warn("🗣️ [TTS] SpeechSynthesis not available in this browser.");
      return;
    }
    if (isSpeakingRef.current) {
      console.log("🗣️ [TTS] Already speaking — skipping duplicate browserFallback call.");
      return;
    }

    console.log(`🗣️ [TTS] Browser SpeechSynthesis fallback: "${text.slice(0, 60)}..."`);

    try { synth.cancel(); } catch (_) {}

    const speak = () => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = settings.voiceRate ?? 1.0;
      utterance.pitch = settings.voicePitch ?? 1.1;
      utterance.volume = settings.voiceVolume ?? 1.0;

      // Try to select an English voice
      const voices = synth.getVoices();
      console.log(`🗣️ [TTS] Available voices: ${voices.length}`);

      const preferredVoice =
        voices.find(v => v.name === settings.voiceName) ||
        voices.find(v => v.name.includes("Samantha")) ||
        voices.find(v => v.name.includes("Karen")) ||
        voices.find(v => v.name.includes("Victoria")) ||
        voices.find(v => v.lang === "en-US" && !v.name.includes("Google")) ||
        voices.find(v => v.lang?.startsWith("en")) ||
        null;

      if (preferredVoice) {
        utterance.voice = preferredVoice;
        console.log(`🗣️ [TTS] Selected voice: ${preferredVoice.name}`);
      } else {
        console.warn("🗣️ [TTS] No preferred voice found — using browser default.");
      }

      utterance.onstart = () => {
        console.log("🗣️ [TTS] Browser speech started.");
        isSpeakingRef.current = true;
        setIsSpeaking(true);
        onStart?.();
        // Simulate volume for waveform visualizer
        const simulate = () => {
          if (!synth.speaking) { setVolume(0); return; }
          setVolume(0.2 + Math.random() * 0.7);
          simulationTimerRef.current = setTimeout(simulate, 80);
        };
        simulate();
      };

      utterance.onend = () => {
        console.log("🗣️ [TTS] Browser speech ended.");
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        setVolume(0);
        if (simulationTimerRef.current) clearTimeout(simulationTimerRef.current);
        onEnd?.();
      };

      utterance.onerror = (e) => {
        // "interrupted" and "canceled" are expected when stop() is called
        if (e.error !== "interrupted" && e.error !== "canceled") {
          console.error("🗣️ [TTS] SpeechSynthesis error:", e.error);
        }
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        setVolume(0);
        if (simulationTimerRef.current) clearTimeout(simulationTimerRef.current);
        onEnd?.();
      };

      synth.speak(utterance);
    };

    // If voices aren't loaded yet, wait for the event
    if (synth.getVoices().length === 0) {
      console.log("🗣️ [TTS] Voices not loaded yet — waiting for voiceschanged...");
      const handler = () => {
        synth.removeEventListener("voiceschanged", handler);
        speak();
      };
      synth.addEventListener("voiceschanged", handler);
      // Also try immediately after a tick (some browsers fire synchronously)
      setTimeout(speak, 100);
    } else {
      speak();
    }
  }, [synth, onStart, onEnd]);

  // ── Main speak function ──────────────────────────────────
  const speak = useCallback(async (text, settings = {}) => {
    if (!text?.trim()) return;

    // Prevent duplicate speech calls
    if (isSpeakingRef.current) {
      console.log("🗣️ [TTS] speak() called while already speaking — stopping first.");
      stop();
      // Small delay to let the stop settle
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // Clean text for TTS
    const clean = text
      .replace(/\[TASK_ADD:[^\]]*\]/gi, "")
      .replace(/\[TASK_COMPLETE:[^\]]*\]/gi, "")
      .replace(/\[TASK_SHOW\]/gi, "")
      .replace(/#{1,6}\s/g, "")
      .replace(/[*`_~]/g, "")
      .replace(/\n+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim()
      .slice(0, 800);

    if (!clean) {
      console.warn("🗣️ [TTS] Nothing to speak after cleaning.");
      return;
    }

    setError("");
    console.log(`🗣️ [TTS] Speaking: "${clean.slice(0, 80)}..." (${clean.length} chars)`);

    try {
      console.log(`🗣️ [TTS] Requesting ElevenLabs TTS from backend...`);
      const response = await fetch(`${BACKEND_URL}/api/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean, voiceId }),
      });

      if (!response.ok) {
        let msg = `TTS server responded with ${response.status}`;
        try { const j = await response.json(); msg = j.error || msg; } catch (_) {}
        console.warn(`🗣️ [TTS] ElevenLabs unavailable (${msg}) — falling back to browser TTS.`);
        return browserFallback(clean, settings);
      }

      const blob = await response.blob();
      if (blob.size === 0) {
        console.warn("🗣️ [TTS] ElevenLabs returned empty audio blob — falling back.");
        return browserFallback(clean, settings);
      }

      const url = URL.createObjectURL(blob);
      currentUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;

      audio.volume = settings.voiceVolume ?? 1.0;

      audio.onplay = () => {
        console.log("🗣️ [TTS] ElevenLabs audio playing.");
        isSpeakingRef.current = true;
        setIsSpeaking(true);
        onStart?.();
        startVolumeAnalysis(audio);
      };

      audio.onended = () => {
        console.log("🗣️ [TTS] ElevenLabs audio ended.");
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        setVolume(0);
        if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
        try { URL.revokeObjectURL(url); } catch (_) {}
        currentUrlRef.current = null;
        audioRef.current = null;
        onEnd?.();
      };

      audio.onerror = () => {
        console.warn("🗣️ [TTS] ElevenLabs audio playback failed — falling back to browser TTS.");
        isSpeakingRef.current = false;
        setIsSpeaking(false);
        setVolume(0);
        onEnd?.();
        browserFallback(clean, settings);
      };

      await audio.play();

    } catch (err) {
      console.warn(`🗣️ [TTS] ElevenLabs fetch failed: ${err.message} — falling back to browser TTS.`);
      setError(err.message);
      browserFallback(clean, settings);
    }
  }, [voiceId, stop, onStart, onEnd, startVolumeAnalysis, browserFallback]);

  return { isSpeaking, error, speak, stop, volume };
}
