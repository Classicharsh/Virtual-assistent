import React, { useState, useEffect, useRef } from "react";
import { X, Sliders, Volume2, Mic, Palette, Brain, Key } from "lucide-react";

const ACCENT_OPTIONS = [
  { key: "cyan",    label: "Cyan",    color: "#06b6d4" },
  { key: "purple",  label: "Purple",  color: "#a855f7" },
  { key: "emerald", label: "Emerald", color: "#10b981" },
  { key: "rose",    label: "Rose",    color: "#f43f5e" },
];

export default function SettingsModal({
  settings, handleSettingChange, availableVoices,
  setShowSettings, resetSettings,
  micPermission, requestMicPermission,
}) {
  const [tab, setTab] = useState("voice");
  const isSpeechRecSupported = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  const isSpeechSynthSupported = !!window.speechSynthesis;
  const [testText, setTestText] = useState("");
  const [isTestingMic, setIsTestingMic] = useState(false);
  const testRecognitionRef = useRef(null);

  const startMicTest = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setTestText("Speech recognition unsupported in this browser.");
      return;
    }
    
    setTestText("Listening... Speak into your mic.");
    setIsTestingMic(true);

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";

    rec.onresult = (event) => {
      let interim = "";
      let final = "";
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) final += event.results[i][0].transcript;
        else interim += event.results[i][0].transcript;
      }
      setTestText((final ? `Final: "${final}"` : "") + (interim ? ` (Interim: "${interim}")` : ""));
    };

    rec.onerror = (e) => {
      setTestText(`Error: ${e.error}`);
      setIsTestingMic(false);
    };

    rec.onend = () => {
      setIsTestingMic(false);
    };

    testRecognitionRef.current = rec;
    try {
      rec.start();
    } catch (e) {
      setTestText(`Failed to start: ${e.message}`);
    }
  };

  const stopMicTest = () => {
    if (testRecognitionRef.current) {
      try {
        testRecognitionRef.current.stop();
      } catch (e) {}
      testRecognitionRef.current = null;
    }
    setIsTestingMic(false);
    setTestText("");
  };

  const handleClose = () => {
    stopMicTest();
    setShowSettings(false);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (testRecognitionRef.current) {
        try { testRecognitionRef.current.stop(); } catch (e) {}
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />
      <div className="glass relative w-full max-w-lg rounded-2xl border border-white/10 overflow-hidden animate-fade-in">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-4 h-4 text-accent" />
            <h2 className="font-bold text-sm">Settings</h2>
          </div>
          <button onClick={handleClose} className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-white transition-all cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-1 px-4 pt-4">
          {[
            { id: "voice",  label: "Voice",   icon: Volume2 },
            { id: "ai",     label: "AI",      icon: Brain },
            { id: "theme",  label: "Theme",   icon: Palette },
            { id: "keys",   label: "API",     icon: Key },
          ].map(t => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  tab === t.id ? "bg-accent-gradient text-white shadow-accent" : "text-slate-400 hover:text-white hover:bg-white/5"
                }`}
              >
                <Icon className="w-3 h-3" /> {t.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-5 max-h-[60vh] overflow-y-auto">

          {tab === "voice" && (
            <>
              {/* Wake word toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold">Wake Word</p>
                  <p className="text-xs text-slate-500 mt-0.5">Say "Hey Siri" to activate</p>
                </div>
                <button
                  onClick={() => handleSettingChange("wakeWordEnabled", !settings.wakeWordEnabled)}
                  className={`w-11 h-6 rounded-full transition-all duration-300 cursor-pointer relative ${settings.wakeWordEnabled ? "bg-accent-gradient" : "bg-slate-700"}`}
                >
                  <span className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all duration-300 ${settings.wakeWordEnabled ? "left-[calc(100%-22px)]" : "left-0.5"}`} />
                </button>
              </div>

              {/* Voice selector */}
              <div>
                <label className="text-sm font-semibold block mb-2">Browser Voice</label>
                <p className="text-xs text-slate-500 mb-2">Used as fallback when ElevenLabs is unavailable</p>
                <select
                  value={settings.voiceName}
                  onChange={e => handleSettingChange("voiceName", e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-slate-200 outline-none focus:border-accent-dim cursor-pointer"
                >
                  <option value="">Auto (System Default)</option>
                  {availableVoices.map(v => (
                    <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>
                  ))}
                </select>
              </div>

              {/* Volume */}
              <div>
                <div className="flex justify-between mb-2">
                  <label className="text-sm font-semibold">Volume</label>
                  <span className="text-xs text-slate-400">{Math.round(settings.voiceVolume * 100)}%</span>
                </div>
                <input type="range" min="0" max="1" step="0.1"
                  value={settings.voiceVolume}
                  onChange={e => handleSettingChange("voiceVolume", parseFloat(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>

              {/* Rate */}
              <div>
                <div className="flex justify-between mb-2">
                  <label className="text-sm font-semibold">Speed</label>
                  <span className="text-xs text-slate-400">{settings.voiceRate}x</span>
                </div>
                <input type="range" min="0.5" max="2" step="0.1"
                  value={settings.voiceRate}
                  onChange={e => handleSettingChange("voiceRate", parseFloat(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>

              {/* System Diagnostics section */}
              <div className="border-t border-white/5 pt-4 mt-4 space-y-2">
                <p className="text-xs font-semibold text-slate-400 block select-none">VOICE SYSTEM DIAGNOSTICS</p>
                <div className="bg-white/5 border border-white/5 rounded-xl p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Speech Recognition (STT):</span>
                    <span className={isSpeechRecSupported ? "text-emerald-400 font-semibold" : "text-red-400 font-semibold"}>
                      {isSpeechRecSupported ? "✅ Supported" : "❌ Unsupported"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Speech Synthesis (TTS):</span>
                    <span className={isSpeechSynthSupported ? "text-emerald-400 font-semibold" : "text-red-400 font-semibold"}>
                      {isSpeechSynthSupported ? "✅ Supported" : "❌ Unsupported"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">Microphone Permission:</span>
                    <span className={
                      micPermission === "granted" ? "text-emerald-400 font-semibold" :
                      micPermission === "denied" ? "text-red-400 font-semibold" :
                      "text-amber-400 font-semibold"
                    }>
                      {micPermission === "granted" ? "✅ Granted" :
                       micPermission === "denied" ? "❌ Blocked / Denied" :
                       "⚠️ Prompt / Click Mic"}
                    </span>
                  </div>
                  
                  {/* Test Microphone Section */}
                  <div className="border-t border-white/5 pt-3 mt-3 space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-semibold">Microphone Live Test:</span>
                      <button
                        onClick={isTestingMic ? stopMicTest : startMicTest}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          isTestingMic 
                            ? "bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse" 
                            : "bg-white/5 border border-white/10 text-slate-300 hover:text-white"
                        }`}
                      >
                        {isTestingMic ? "Stop Testing" : "Test Mic"}
                      </button>
                    </div>
                    {isTestingMic && (
                      <div className="bg-slate-950/60 border border-white/5 rounded-xl p-3 text-center space-y-1 animate-fade-in">
                        <p className="text-[10px] text-slate-500 font-semibold tracking-wider uppercase">Live Transcription Preview</p>
                        <p className="text-xs text-accent font-medium leading-relaxed italic min-h-[1.5rem] break-words">
                          {testText || "Say something to test..."}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </>
          )}

          {tab === "ai" && (
            <>
              <div>
                <div className="flex justify-between mb-2">
                  <label className="text-sm font-semibold">Creativity (Temperature)</label>
                  <span className="text-xs text-slate-400">{settings.temperature}</span>
                </div>
                <input type="range" min="0" max="1" step="0.1"
                  value={settings.temperature}
                  onChange={e => handleSettingChange("temperature", parseFloat(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
                <p className="text-xs text-slate-500 mt-1">Lower = focused, Higher = creative</p>
              </div>

              <div>
                <label className="text-sm font-semibold block mb-2">ElevenLabs Voice ID</label>
                <input
                  type="text"
                  value={settings.elevenLabsVoiceId || ""}
                  onChange={e => handleSettingChange("elevenLabsVoiceId", e.target.value)}
                  placeholder="21m00Tcm4TlvDq8ikWAM (Rachel)"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-accent-dim font-mono"
                />
                <p className="text-xs text-slate-500 mt-1">Find voice IDs at elevenlabs.io/voices</p>
              </div>
            </>
          )}

          {tab === "theme" && (
            <div>
              <label className="text-sm font-semibold block mb-3">Accent Color</label>
              <div className="grid grid-cols-4 gap-3">
                {ACCENT_OPTIONS.map(opt => (
                  <button
                    key={opt.key}
                    onClick={() => handleSettingChange("accent", opt.key)}
                    className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all cursor-pointer ${
                      settings.accent === opt.key
                        ? "border-white/40 bg-white/10"
                        : "border-white/5 bg-white/5 hover:bg-white/10"
                    }`}
                  >
                    <span className="w-7 h-7 rounded-full" style={{ background: opt.color, boxShadow: `0 0 12px ${opt.color}80` }} />
                    <span className="text-xs font-medium text-slate-300">{opt.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === "keys" && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
                API keys are stored in the backend <code className="font-mono text-amber-400">.env</code> file — never exposed to the browser.
              </p>
              {[
                { label: "OpenAI API Key", key: "OPENAI_API_KEY", hint: "sk-proj-..." },
                { label: "ElevenLabs API Key", key: "ELEVENLABS_API_KEY", hint: "Your ElevenLabs key" },
                { label: "Deepgram API Key", key: "DEEPGRAM_API_KEY", hint: "Your Deepgram key" },
                { label: "Supabase URL", key: "SUPABASE_URL", hint: "https://xxx.supabase.co" },
              ].map(item => (
                <div key={item.key}>
                  <label className="text-sm font-semibold block mb-1">{item.label}</label>
                  <p className="text-xs text-slate-500 font-mono">{item.key}=<span className="text-slate-400">{item.hint}</span></p>
                  <p className="text-[11px] text-slate-600 mt-0.5">Set in <code>backend/.env</code> and restart the server</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/5 flex justify-between">
          <button onClick={resetSettings} className="text-xs text-slate-500 hover:text-red-400 transition-colors cursor-pointer">
            Reset to defaults
          </button>
          <button
            onClick={handleClose}
            className="px-4 py-2 bg-accent-gradient rounded-xl text-xs font-bold text-white shadow-accent cursor-pointer hover:opacity-90 transition-all"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
}
