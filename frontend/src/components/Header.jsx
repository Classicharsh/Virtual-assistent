import React from "react";
import { Bot, Zap, Volume2, VolumeX, Settings, Cpu, Briefcase, Menu, X, Mic } from "lucide-react";

export default function Header({
  sidebarOpen, setSidebarOpen,
  assistantMode, setAssistantMode,
  activeSessionId, setActiveSessionId,
  statusClass, statusText,
  speakEnabled, toggleSpeakEnabled,
  setShowSettings,
  deepgramConnected,
  speechState, isListening, onMicClick,
}) {
  return (
    <header className="glass border-b border-white/5 px-4 py-3 flex items-center gap-3 shrink-0 z-20">
      {/* Sidebar toggle */}
      <button
        onClick={() => setSidebarOpen(!sidebarOpen)}
        className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all duration-200 cursor-pointer"
      >
        {sidebarOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
      </button>

      {/* Logo + Name */}
      <div className="flex items-center gap-2.5 mr-auto">
        <div className="relative">
          <div className="w-8 h-8 rounded-xl bg-accent-gradient flex items-center justify-center shadow-accent">
            <Zap className="w-4 h-4 text-white" />
          </div>
          {/* Deepgram connection dot */}
          <span className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-[#03040a] ${deepgramConnected ? "bg-emerald-400" : "bg-slate-600"}`} />
        </div>
        <div>
          <h1 className="text-sm font-bold text-white leading-none">Siri AI</h1>
          <p className="text-[10px] text-slate-500 leading-none mt-0.5">
            {deepgramConnected ? "Deepgram live" : "Voice assistant"}
          </p>
        </div>
      </div>

      {/* Status pill */}
      <div className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-all duration-500 ${statusClass}`}>
        <span className="status-orb" />
        <span className="truncate max-w-[160px]">{statusText}</span>
      </div>

      {/* Mode switcher */}
      <div className="flex items-center bg-white/5 rounded-xl p-1 gap-1">
        <button
          onClick={() => {
            setAssistantMode("general");
            if (["memory","tasks","vision"].includes(activeSessionId)) setActiveSessionId(null);
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
            assistantMode === "general"
              ? "bg-accent-gradient text-white shadow-accent"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Cpu className="w-3 h-3" />
          <span className="hidden md:inline">General</span>
        </button>
        <button
          onClick={() => {
            setAssistantMode("jobHelper");
            if (["memory","tasks","vision"].includes(activeSessionId)) setActiveSessionId(null);
          }}
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
            assistantMode === "jobHelper"
              ? "bg-accent-gradient text-white shadow-accent"
              : "text-slate-400 hover:text-white"
          }`}
        >
          <Briefcase className="w-3 h-3" />
          <span className="hidden md:inline">Job Helper</span>
        </button>
      </div>

      {/* Mic toggle */}
      <button
        onClick={onMicClick}
        className={`p-2 rounded-xl border transition-all cursor-pointer ${
          speechState === "listening_command" || isListening
            ? "bg-red-500/20 border-red-500/30 text-red-400 animate-pulse"
            : speechState === "listening_wake_word"
            ? "bg-cyan-500/10 border-cyan-500/20 text-cyan-400"
            : "bg-white/5 border-white/10 text-slate-400 hover:text-white"
        }`}
        title={isListening ? "Stop listening" : "Click to speak"}
      >
        <Mic className={`w-4 h-4 ${speechState === "listening_command" || isListening ? "animate-bounce" : ""}`} />
      </button>

      {/* Mute + Settings */}
      <button
        onClick={toggleSpeakEnabled}
        className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
        title={speakEnabled ? "Mute voice" : "Unmute voice"}
      >
        {speakEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-red-400" />}
      </button>
      <button
        onClick={() => setShowSettings(true)}
        className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-all cursor-pointer"
      >
        <Settings className="w-4 h-4" />
      </button>
    </header>
  );
}
