import React, { useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import {
  Bot, User, Send, Mic, MicOff, Sparkles,
  Volume2, Loader2, Sliders, Cpu, StopCircle
} from "lucide-react";

export default function ChatView({
  activeSessionId,
  activeMessages,
  isListening, isSpeaking, isStreaming,
  streamingReply,
  inputValue, setInputValue,
  handleSendMessage, toggleListening, cancelStream,
  assistantMode, setAssistantMode,
  userName, activePrompts,
  chatEndRef, handleKeyPress,
  speechState, interimText,
}) {
  const inputRef = useRef(null);

  // Auto-focus input after streaming ends (message received)
  useEffect(() => {
    if (!isStreaming && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isStreaming]);
  // Mic button appearance based on state
  let micClass = "bg-accent-gradient shadow-accent animate-pulse-glow";
  let micLabel = "Click to speak";
  let MicIcon = <Mic className="w-9 h-9 text-white" />;

  if (speechState === "listening_wake_word") {
    micClass = "bg-slate-800/70 border border-white/10 shadow-lg";
    micLabel = 'Say "Hey Siri"';
    MicIcon = <Mic className="w-9 h-9 text-slate-400 animate-pulse" />;
  } else if (speechState === "siri_activated") {
    micClass = "bg-purple-600 animate-activated";
    micLabel = "Siri activated!";
    MicIcon = <Sparkles className="w-9 h-9 text-white animate-pulse" />;
  } else if (speechState === "listening_command" || isListening) {
    micClass = "bg-red-500 animate-listening";
    micLabel = "Listening...";
    MicIcon = <MicOff className="w-9 h-9 text-white" />;
  } else if (isSpeaking) {
    micClass = "bg-purple-600 animate-speaking";
    micLabel = "Speaking...";
    MicIcon = <Volume2 className="w-9 h-9 text-white" />;
  } else if (isStreaming) {
    micClass = "bg-amber-500/90 animate-pulse";
    micLabel = "Thinking...";
    MicIcon = <Loader2 className="w-9 h-9 text-white animate-spin" />;
  }

  return (
    <div className="flex-grow flex flex-col h-full min-w-0">
      {/* Messages */}
      <main className="flex-grow overflow-y-auto px-4 sm:px-6 py-6 flex flex-col">
        {!activeSessionId ? (
          /* ── Home Screen ── */
          <div className="flex-grow flex flex-col items-center justify-center max-w-2xl mx-auto w-full py-8 animate-fade-in">
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-accent-gradient shadow-accent-lg mb-5">
                {assistantMode === "jobHelper"
                  ? <Sliders className="w-10 h-10 text-white" />
                  : <Bot className="w-10 h-10 text-white" />
                }
              </div>
              <h2 className="text-4xl font-extrabold tracking-tight mb-2">
                {assistantMode === "jobHelper"
                  ? <><span className="text-accent-gradient">Job Helper</span> Active</>
                  : <>Hi <span className="text-accent-gradient">{userName || "there"}</span>, I'm Siri</>
                }
              </h2>
              <p className="text-slate-400 text-sm max-w-sm mx-auto leading-relaxed">
                {assistantMode === "jobHelper"
                  ? "Generate HR messages, cover letters, LinkedIn notes, or practice interview questions."
                  : "Your intelligent AI voice assistant. Say \"Hey Siri\" or click the mic to start."}
              </p>

              {/* Mode toggle */}
              <div className="inline-flex bg-white/5 rounded-2xl p-1 mt-5 gap-1">
                <button
                  onClick={() => setAssistantMode("general")}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                    assistantMode === "general"
                      ? "bg-accent-gradient text-white shadow-accent"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" /> General AI
                </button>
                <button
                  onClick={() => setAssistantMode("jobHelper")}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                    assistantMode === "jobHelper"
                      ? "bg-accent-gradient text-white shadow-accent"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" /> Job Helper
                </button>
              </div>
            </div>

            {/* Mic orb */}
            <button
              onClick={toggleListening}
              className={`w-28 h-28 rounded-full flex items-center justify-center text-white mb-4 cursor-pointer transition-all duration-500 ${micClass}`}
            >
              {MicIcon}
            </button>
            <p className="text-[11px] text-slate-500 uppercase tracking-widest font-semibold mb-10">{micLabel}</p>

            {/* Suggestion grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
              {activePrompts.map((item, i) => {
                const Icon = item.icon;
                return (
                  <button
                    key={i}
                    onClick={() => handleSendMessage(item.prompt)}
                    className="glass-card p-4 rounded-2xl text-left flex items-start gap-3 cursor-pointer group"
                  >
                    <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center shrink-0 shadow-md group-hover:scale-110 transition-transform`}>
                      <Icon className="w-4 h-4 text-white" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-200">{item.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{item.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          /* ── Chat Thread ── */
          <div className="flex-grow flex flex-col max-w-3xl mx-auto w-full gap-5 pb-4">
            {activeMessages.map((msg, i) => (
              <div
                key={i}
                className={`flex items-start gap-3 animate-fade-in ${msg.role === "user" ? "flex-row-reverse" : ""}`}
              >
                {/* Avatar */}
                <div className={`w-8 h-8 rounded-xl shrink-0 flex items-center justify-center ${
                  msg.role === "user"
                    ? "bg-purple-500/20 border border-purple-500/20 text-purple-300"
                    : "bg-accent-dim border border-accent-dim text-accent"
                }`}>
                  {msg.role === "user" ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
                </div>

                {/* Bubble */}
                <div className={`glass-card rounded-2xl px-4 py-3 max-w-[80%] text-sm leading-relaxed ${
                  msg.role === "user" ? "rounded-tr-sm" : "rounded-tl-sm"
                }`}>
                  <div className="text-slate-200 prose prose-invert prose-sm max-w-none">
                    <ReactMarkdown>{msg.content}</ReactMarkdown>
                  </div>
                  <span className="text-[10px] text-slate-600 mt-1.5 block text-right">{msg.timestamp}</span>
                </div>
              </div>
            ))}

            {/* ── Streaming bubble ── */}
            {isStreaming && (
              <div className="flex items-start gap-3 animate-fade-in">
                <div className="w-8 h-8 rounded-xl bg-accent-dim border border-accent-dim text-accent shrink-0 flex items-center justify-center">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
                <div className="glass-card rounded-2xl rounded-tl-sm px-4 py-3 max-w-[80%] text-sm leading-relaxed">
                  {streamingReply ? (
                    <p className={`text-slate-200 ${streamingReply ? "streaming-cursor" : ""}`}>
                      {streamingReply}
                    </p>
                  ) : (
                    <div className="flex items-center gap-1.5 py-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" style={{animationDelay:"0ms"}} />
                      <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" style={{animationDelay:"150ms"}} />
                      <span className="w-1.5 h-1.5 rounded-full bg-accent animate-bounce" style={{animationDelay:"300ms"}} />
                    </div>
                  )}
                </div>
              </div>
            )}

            <div ref={chatEndRef} />
          </div>
        )}
      </main>

      {/* ── Footer Input ── */}
      <footer className="glass border-t border-white/5 py-3 px-4 sm:px-6 shrink-0">
        {/* Realtime Waveform Animation when listening/speaking */}
        {(isListening || isSpeaking) && (
          <div className="flex items-center justify-center gap-1.5 h-8 mb-3 select-none">
            {[...Array(9)].map((_, i) => (
              <div 
                key={i} 
                className="waveform-bar" 
                style={{
                  height: `${12 + Math.sin(i * 0.8) * 12}px`,
                  animationDuration: isListening ? "0.6s" : "1.2s",
                }} 
              />
            ))}
          </div>
        )}

        {/* Interim transcript — FIXED: use {interimText} not "{interimText}" */}
        {interimText && (
          <p className="text-center text-xs text-slate-500 italic mb-2 animate-fade-in">
            &ldquo;{interimText}&rdquo;
          </p>
        )}

        <div className="flex items-center gap-3 max-w-3xl mx-auto">
          {/* Mic button (in-chat) */}
          {activeSessionId && !["memory","tasks","vision"].includes(activeSessionId) && (
            <button
              onClick={toggleListening}
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 cursor-pointer ${
                isListening
                  ? "bg-red-500 animate-pulse text-white"
                  : isSpeaking
                  ? "bg-purple-600 text-white"
                  : "bg-white/5 border border-white/10 text-slate-400 hover:text-white"
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          )}

          {/* Input */}
          <div className="flex-grow flex items-center bg-white/5 rounded-xl border border-white/8 focus-within:border-accent-dim focus-within:ring-1 focus-within:ring-accent-dim/30 transition-all px-4 py-2 gap-3">
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={e => setInputValue(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder={isListening ? "Listening..." : 'Message Siri or say "Hey Siri"...'}
              disabled={isStreaming}
              className="flex-grow bg-transparent text-sm text-slate-100 placeholder-slate-600 outline-none disabled:opacity-50"
            />
            {isStreaming ? (
              <button onClick={cancelStream} className="text-red-400 hover:text-red-300 transition-colors cursor-pointer">
                <StopCircle className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={() => handleSendMessage()}
                disabled={!inputValue.trim()}
                className="bg-accent-gradient text-white rounded-lg p-1.5 disabled:opacity-30 hover:opacity-90 transition-all cursor-pointer shadow-accent"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
