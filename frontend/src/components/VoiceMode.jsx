import React, { useEffect, useState, useRef } from "react";
import { Mic, MicOff, Volume2, VolumeX, X, Sparkles } from "lucide-react";

export default function VoiceMode({
  isActive,
  onClose,
  speechState,
  isListening,
  isSpeaking,
  isStreaming,
  interimText,
  assistantReply,
  onMicToggle,
  speakEnabled,
  onSpeakToggle,
  settings,
  micVolume = 0,
  ttsVolume = 0,
}) {
  const [dots, setDots] = useState(Array(24).fill(0));
  const requestRef = useRef(null);

  // Derive visual state
  let currentState = "idle";
  if (speechState === "listening_command" || isListening) {
    currentState = "listening";
  } else if (isStreaming) {
    currentState = "processing";
  } else if (isSpeaking) {
    currentState = "speaking";
  } else if (speechState === "siri_activated") {
    currentState = "activated";
  }

  const activeVolume = currentState === "listening" ? micVolume : currentState === "speaking" ? ttsVolume : 0;

  // Animate waveform dots in real time based on active volume
  useEffect(() => {
    let phase = 0;
    const animate = () => {
      phase += 0.15;
      setDots((prev) =>
        prev.map((_, i) => {
          if (currentState === "listening" || currentState === "speaking") {
            const factor = Math.sin(i * 0.4 + phase) * 0.4 + 0.6;
            const targetHeight = 6 + activeVolume * 65 * factor;
            return targetHeight;
          } else if (currentState === "processing") {
            // Rhythmic cycle when processing
            const factor = Math.sin(i * 0.8 + phase * 2) * 0.5 + 0.5;
            return 8 + factor * 25;
          } else {
            // Calm breathing pattern when idle
            const breathe = Math.sin(phase * 0.5) * 0.5 + 0.5;
            const factor = Math.sin(i * 0.3) * 0.3 + 0.7;
            return 4 + breathe * 6 * factor;
          }
        })
      );
      requestRef.current = requestAnimationFrame(animate);
    };

    requestRef.current = requestAnimationFrame(animate);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [currentState, activeVolume]);

  if (!isActive) return null;

  // Render appropriate visual labels and gradients
  let stateLabel = "Siri is Ready";
  let stateSubtitle = "Click to talk or say 'Hey Siri'";
  let orbClass = "orb-idle";

  if (currentState === "listening") {
    stateLabel = "Siri is Listening";
    stateSubtitle = "Go ahead, speak naturally";
    orbClass = "orb-listening";
  } else if (currentState === "activated") {
    stateLabel = "Siri Activated";
    stateSubtitle = "Initializing session...";
    orbClass = "orb-activated";
  } else if (currentState === "processing") {
    stateLabel = "Siri is Thinking";
    stateSubtitle = "Processing request...";
    orbClass = "orb-processing";
  } else if (currentState === "speaking") {
    stateLabel = "Siri is Speaking";
    stateSubtitle = "Streaming response...";
    orbClass = "orb-speaking";
  }

  return (
    <div className={`fixed inset-0 z-40 bg-[#020205] flex flex-col items-center justify-between p-6 sm:p-8 animate-fade-in font-sans theme-${settings.accent}`}>
      {/* Ambient background glows */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[60%] h-[60%] rounded-full bg-accent-dim blur-[140px] opacity-25 animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full bg-purple-900/20 blur-[140px] opacity-25" />
      </div>

      {/* Header */}
      <div className="w-full flex items-center justify-between relative z-10 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-3.5 h-3.5 rounded-full bg-accent-gradient animate-pulse" />
          <span className="text-xs font-bold uppercase tracking-widest text-slate-500">Voice Mode</span>
        </div>
        <button
          onClick={onClose}
          className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-white transition-all cursor-pointer hover:scale-105"
          title="Exit voice mode"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Center AI Orb & Ripples */}
      <div className="flex-grow flex flex-col items-center justify-center w-full max-w-lg relative z-10 py-4 select-none">
        <div className="relative w-64 h-64 flex items-center justify-center">
          {/* Ripple Rings in listening state */}
          {currentState === "listening" && (
            <>
              <div
                className="absolute inset-0 rounded-full border border-red-500/20 scale-110 animate-ping"
                style={{ animationDuration: "2.4s" }}
              />
              <div
                className="absolute inset-0 rounded-full border border-red-500/10 scale-125 animate-ping"
                style={{ animationDuration: "1.8s", animationDelay: "0.6s" }}
              />
              <div
                className="absolute w-72 h-72 rounded-full bg-red-500/5 blur-md scale-105 transition-all duration-300"
                style={{ transform: `scale(${1 + activeVolume * 0.4})` }}
              />
            </>
          )}

          {/* Glowing animated AI Orb */}
          <div
            className={`w-44 h-44 rounded-full flex items-center justify-center relative shadow-accent shadow-2xl transition-all duration-300 ${orbClass}`}
            style={{
              transform: `scale(${1 + activeVolume * 0.25})`,
            }}
          >
            {currentState === "listening" && <Mic className="w-12 h-12 text-white animate-pulse" />}
            {currentState === "speaking" && <Volume2 className="w-12 h-12 text-white animate-pulse" />}
            {currentState === "processing" && <Sparkles className="w-12 h-12 text-white animate-spin-slow" />}
            {currentState === "idle" && <div className="w-8 h-8 rounded-full bg-white/20 animate-pulse" />}
            {currentState === "activated" && <div className="w-10 h-10 rounded-full bg-purple-200 animate-ping" />}
          </div>
        </div>

        {/* State Label Text */}
        <div className="text-center mt-8 space-y-1">
          <h3 className="text-xl font-bold text-slate-100 tracking-wide">{stateLabel}</h3>
          <p className="text-xs text-slate-500 tracking-wide font-medium">{stateSubtitle}</p>
        </div>
      </div>

      {/* Transcription Screen */}
      <div className="w-full max-w-2xl bg-white/[0.02] border border-white/5 rounded-2xl p-5 mb-6 relative z-10 shrink-0 glass shadow-2xl">
        <div className="h-28 overflow-y-auto pr-1 flex flex-col justify-end text-center">
          {currentState === "listening" && interimText ? (
            <p className="text-base text-accent font-medium italic animate-fade-in leading-relaxed">
              "{interimText}"
            </p>
          ) : currentState === "speaking" && assistantReply ? (
            <p className="text-sm sm:text-base text-slate-200 font-medium leading-relaxed max-w-xl mx-auto overflow-hidden">
              {assistantReply}
            </p>
          ) : currentState === "processing" ? (
            <div className="flex items-center justify-center gap-1 py-4">
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce" style={{ animationDelay: "0ms" }} />
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce" style={{ animationDelay: "150ms" }} />
              <span className="w-2 h-2 rounded-full bg-accent animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          ) : (
            <p className="text-sm text-slate-500 italic">
              {currentState === "listening" ? "Say something..." : "Ready to speak"}
            </p>
          )}
        </div>
      </div>

      {/* Equalizer Waveform */}
      <div className="w-full flex justify-center items-end gap-1 h-20 mb-8 relative z-10 shrink-0 select-none">
        {dots.map((h, i) => (
          <div
            key={i}
            className="waveform-bar"
            style={{
              height: `${h}px`,
              animation: "none", // Override default CSS animation to use JS real-time heights
              opacity: currentState === "idle" ? 0.3 : 1,
            }}
          />
        ))}
      </div>

      {/* Control Buttons */}
      <div className="w-full max-w-sm flex items-center justify-center gap-6 relative z-10 shrink-0">
        {/* Toggle Mute microphone */}
        <button
          onClick={onMicToggle}
          className={`p-4 rounded-full border transition-all cursor-pointer hover:scale-110 ${
            currentState === "listening"
              ? "bg-red-500/20 border-red-500/30 text-red-400"
              : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
          }`}
          title={isListening ? "Mute mic" : "Unmute mic"}
        >
          {isListening ? <Mic className="w-6 h-6" /> : <MicOff className="w-6 h-6 text-red-400" />}
        </button>

        {/* Exit fullscreen voice mode */}
        <button
          onClick={onClose}
          className="px-6 py-3.5 bg-accent-gradient rounded-2xl text-xs font-bold text-white shadow-accent hover:opacity-90 hover:scale-105 transition-all cursor-pointer"
        >
          Close Voice Mode
        </button>

        {/* Mute speaker audio output */}
        <button
          onClick={onSpeakToggle}
          className={`p-4 rounded-full border transition-all cursor-pointer hover:scale-110 ${
            speakEnabled
              ? "bg-white/5 border-white/10 text-slate-450 hover:text-white"
              : "bg-red-500/10 border-red-500/20 text-red-400"
          }`}
          title={speakEnabled ? "Mute output" : "Unmute output"}
        >
          {speakEnabled ? <Volume2 className="w-6 h-6" /> : <VolumeX className="w-6 h-6" />}
        </button>
      </div>
    </div>
  );
}
