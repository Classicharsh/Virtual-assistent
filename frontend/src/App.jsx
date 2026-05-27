import React, { useState, useEffect, useRef, useCallback } from "react";
import { Compass, Lightbulb, Code, HelpCircle, User, Sparkles, MessageSquare } from "lucide-react";

import Header from "./components/Header";
import Sidebar from "./components/Sidebar";
import ChatView from "./components/ChatView";
import TaskView from "./components/TaskView";
import MemoryView from "./components/MemoryView";
import VisionView from "./components/VisionView";
import SettingsModal from "./components/SettingsModal";
import Toast from "./components/Toast";
import VoiceMode from "./components/VoiceMode";

import { useDeepgram } from "./hooks/useDeepgram";
import { useElevenLabs } from "./hooks/useElevenLabs";
import { useOpenAIStream } from "./hooks/useOpenAIStream";
import { useMicVolume } from "./hooks/useMicVolume";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || (import.meta.env.DEV ? "http://localhost:5000" : "");

const DEFAULT_SETTINGS = {
  accent: "cyan",
  voiceVolume: 1.0,
  voiceRate: 1.0,
  voicePitch: 1.0,
  voiceName: "",
  elevenLabsVoiceId: "",
  temperature: 0.7,
  wakeWordEnabled: true,
};

const DEFAULT_MEMORY = {
  user_name: "Harsh",
  skills: ["React", "JavaScript", "Voice UI"],
  goals: ["Build a futuristic AI voice assistant"],
  preferences: ["Prefers dark futuristic styling"],
};

const SUGGESTED_PROMPTS = [
  { title: "Explain Concept", desc: "Quantum Physics for a 10 year old", prompt: "Explain Quantum Physics to a 10 year old in simple words.", icon: Compass, color: "from-cyan-500 to-blue-500" },
  { title: "Draft an Email", desc: "Professional meeting request", prompt: "Write a professional email requesting a meeting to discuss project timelines.", icon: Lightbulb, color: "from-purple-500 to-pink-500" },
  { title: "Code Helper", desc: "React useState explained", prompt: "Explain how React's useState hook works with a simple example.", icon: Code, color: "from-emerald-500 to-teal-500" },
  { title: "Tell a Joke", desc: "A short programming joke", prompt: "Tell me a short funny programming joke.", icon: HelpCircle, color: "from-amber-500 to-orange-500" },
];

const JOB_HELPER_PROMPTS = [
  { title: "Generate HR Message", desc: "Cold recruiter outreach", prompt: "Write a professional cold message to an HR manager expressing interest in a Frontend Engineer role.", icon: User, color: "from-blue-500 to-indigo-500" },
  { title: "Draft Application Email", desc: "Job application cover letter", prompt: "Draft a compelling cover letter email for a full-stack developer role.", icon: Lightbulb, color: "from-pink-500 to-rose-500" },
  { title: "LinkedIn Note", desc: "Under 300 character request", prompt: "Write a short LinkedIn connection request note to a recruiter (under 300 chars).", icon: MessageSquare, color: "from-cyan-500 to-sky-500" },
  { title: "Interview Practice", desc: "STAR method behavioral Q&A", prompt: "Give me a common behavioral interview question and guide me using the STAR method.", icon: HelpCircle, color: "from-purple-500 to-violet-500" },
  { title: "Resume Tips", desc: "Action verbs & bullet points", prompt: "How can I rewrite my resume bullets with strong action verbs? Show 3 before/after examples.", icon: Sparkles, color: "from-emerald-500 to-green-500" },
];

function App() {
  // Navigation
  const [sessions, setSessions] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [inputValue, setInputValue] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showSettings, setShowSettings] = useState(false);

  // Settings, memory, tasks
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [memory, setMemory] = useState(DEFAULT_MEMORY);
  const [tasks, setTasks] = useState([]);
  const [taskFilter, setTaskFilter] = useState("all");
  const [assistantMode, setAssistantMode] = useState("general");
  const [availableVoices, setAvailableVoices] = useState([]);

  // Vision
  const [visionImage, setVisionImage] = useState(null);
  const [visionPrompt, setVisionPrompt] = useState("Explain this image in simple words");
  const [visionResult, setVisionResult] = useState("");
  const [visionLoading, setVisionLoading] = useState(false);
  const [visionError, setVisionError] = useState("");

  // Speech state machine
  const [speechState, setSpeechState] = useState("idle");
  // "idle" | "listening_wake_word" | "jahnvi_activated" | "listening_command"

  // Toasts
  const [toasts, setToasts] = useState([]);
  const [errorMsg, setErrorMsg] = useState("");
  const [speakEnabled, setSpeakEnabled] = useState(true);

  // Microphone permission state
  const [micPermission, setMicPermission] = useState("prompt");
  const [showPermissionAlert, setShowPermissionAlert] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [voiceModeActive, setVoiceModeActive] = useState(false);

  const logVoiceAssist = useCallback((category, message, data = "") => {
    const emojis = {
      MIC: "🎤 [Mic]",
      TTS: "🗣️ [TTS]",
      API: "🌐 [API]",
      STATE: "⚙️ [State]",
      ERROR: "⚠️ [Error]"
    };
    const prefix = emojis[category] || `[${category}]`;
    console.log(`%c${prefix} ${message}`, "color: #06b6d4; font-weight: bold;", data);
  }, []);

  // Refs to avoid stale closures
  const speechStateRef = useRef(speechState);
  const settingsRef = useRef(settings);
  const memoryRef = useRef(memory);
  const tasksRef = useRef(tasks);
  const sessionsRef = useRef(sessions);
  const activeSessionIdRef = useRef(activeSessionId);
  const assistantModeRef = useRef(assistantMode);
  const speakEnabledRef = useRef(speakEnabled);
  const micPermissionRef = useRef(micPermission);
  const parseVoiceCommandRef = useRef(null);
  const handleSendMessageRef = useRef(null);
  const isSpeakingRef = useRef(false);

  // Persistent recognition references
  const recognitionRef = useRef(null);
  const isListeningRef = useRef(false);
  const autoRestartRef = useRef(true);
  const recognitionStatusRef = useRef("inactive");
  const consecutiveAbortsRef = useRef(0);

  useEffect(() => {
    speechStateRef.current = speechState;
    settingsRef.current = settings;
    memoryRef.current = memory;
    tasksRef.current = tasks;
    sessionsRef.current = sessions;
    activeSessionIdRef.current = activeSessionId;
    assistantModeRef.current = assistantMode;
    speakEnabledRef.current = speakEnabled;
    isListeningRef.current = isListening;
    micPermissionRef.current = micPermission;
    parseVoiceCommandRef.current = parseVoiceCommand;
    handleSendMessageRef.current = handleSendMessage;
    isSpeakingRef.current = isSpeaking;
  });

  const chatEndRef = useRef(null);
  const wakeWordTimeoutRef = useRef(null);

  // ── Toast helpers ─────────────────────────────────────
  const addToast = useCallback((message, type = "success") => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ── Activation chime ─────────────────────────────────
  const playChime = useCallback(() => {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [[523.25, 0], [659.25, 0.12], [880, 0.24]].forEach(([freq, when]) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.1, ctx.currentTime + when);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + when);
        osc.stop(ctx.currentTime + when + 0.35);
      });
    } catch (e) {}
  }, []);

  // ── ElevenLabs TTS ───────────────────────────────────
  const { isSpeaking, speak, stop: stopSpeaking, volume: ttsVolume } = useElevenLabs({
    voiceId: settings.elevenLabsVoiceId,
    onStart: () => {
      logVoiceAssist("TTS", "Started speaking.");
    },
    onEnd: () => {
      logVoiceAssist("TTS", "Finished speaking. Evaluating state transition...");
      if (speechStateRef.current === "siri_activated") {
        logVoiceAssist("STATE", "Transitioning to listening_command.");
        setSpeechState("listening_command");
      } else if (speechStateRef.current === "listening_command") {
        logVoiceAssist("STATE", "Remaining in listening_command.");
      } else {
        const nextState = settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle";
        logVoiceAssist("STATE", `Transitioning to ${nextState}.`);
        setSpeechState(nextState);
      }
    },
  });

  const micVolume = useMicVolume(voiceModeActive && (speechState === "listening_command" || isListening));

  const speakText = useCallback((text) => {
    if (!speakEnabledRef.current) {
      console.log("🗣️ [App] speakText skipped — voice muted.");
      return;
    }
    console.log(`🗣️ [App] speakText called: "${text?.slice(0, 60)}..."`);
    // Pass current settings so voice rate/pitch/volume are applied
    speak(text, {
      voiceRate: settingsRef.current.voiceRate,
      voicePitch: settingsRef.current.voicePitch,
      voiceVolume: settingsRef.current.voiceVolume,
      voiceName: settingsRef.current.voiceName,
    });
  }, [speak]);

  // ── Microphone Permission lifecycle ───────────────────
  const checkMicPermission = useCallback(async (requestIfPrompt = false) => {
    console.log("[Mic] Checking microphone permission status...");
    if (navigator.permissions && navigator.permissions.query) {
      try {
        const status = await navigator.permissions.query({ name: "microphone" });
        console.log(`[Mic] Permission state: ${status.state}`);
        setMicPermission(status.state);
        
        status.onchange = () => {
          console.log(`[Mic] Permission changed: ${status.state}`);
          setMicPermission(status.state);
          if (status.state === "denied") {
            setShowPermissionAlert(true);
          } else if (status.state === "granted") {
            setShowPermissionAlert(false);
          }
        };

        if (status.state === "prompt" && requestIfPrompt) {
          await requestMicPermission();
        } else if (status.state === "denied" && requestIfPrompt) {
          setShowPermissionAlert(true);
        }
      } catch (e) {
        console.warn("[Mic] Permissions API query error:", e);
        if (requestIfPrompt) await requestMicPermission();
      }
    } else {
      if (requestIfPrompt) await requestMicPermission();
    }
  }, []);

  const requestMicPermission = useCallback(async () => {
    console.log("[Mic] Requesting microphone access via getUserMedia...");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log("[Mic] Permission granted successfully.");
      setMicPermission("granted");
      setShowPermissionAlert(false);
      stream.getTracks().forEach(t => t.stop());
      return true;
    } catch (err) {
      console.error("[Mic] Microphone access denied or failed:", err.message);
      setMicPermission("denied");
      setShowPermissionAlert(true);
      addToast("Microphone access blocked. Please allow in browser address bar.", "error");
      return false;
    }
  }, [addToast]);

  // Automatically query/request mic permission on start
  useEffect(() => {
    checkMicPermission(true);
  }, [checkMicPermission]);

  // ── Database Sync & CRUD Helpers ────────────────────
  const addTaskDbAndState = useCallback(async (text) => {
    if (!text?.trim()) return;
    const cleanText = text.trim();
    const localId = Date.now() + Math.random();
    const localTask = {
      id: localId,
      text: cleanText,
      completed: false,
      createdAt: new Date().toLocaleDateString(),
    };
    
    setTasks(prev => [localTask, ...prev]);
    addToast(`Task added: "${cleanText}"`, "success");

    try {
      const res = await fetch(`${BACKEND_URL}/api/db/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: cleanText }),
      });
      const data = await res.json();
      if (data.task?.id) {
        setTasks(prev => prev.map(t => t.id === localId ? { ...t, id: data.task.id } : t));
      }
    } catch (e) {
      console.error("Failed to sync task addition with DB:", e);
    }
  }, [addToast]);

  const toggleTaskDbAndState = useCallback(async (id, completed) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, completed } : t));
    addToast(completed ? "Task marked complete!" : "Task marked pending.", "info");

    try {
      await fetch(`${BACKEND_URL}/api/db/tasks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed }),
      });
    } catch (e) {
      console.error("Failed to sync task toggle with DB:", e);
    }
  }, [addToast]);

  const deleteTaskDbAndState = useCallback(async (id) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    addToast("Task deleted.", "warning");

    try {
      await fetch(`${BACKEND_URL}/api/db/tasks/${id}`, {
        method: "DELETE",
      });
    } catch (e) {
      console.error("Failed to sync task deletion with DB:", e);
    }
  }, [addToast]);

  // ── OpenAI Streaming ─────────────────────────────────
  const { isStreaming, streamingReply, sendMessage: streamMessage, cancelStream } = useOpenAIStream();

  // ── Auto-scroll chat window (must be after isStreaming is declared) ──
  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [sessions, isStreaming, activeSessionId]);

  // ── Voice command parser ─────────────────────────────
  const handleSendMessage = useCallback(async (textToSend) => {
    const promptText = (textToSend || inputValue || "").trim();
    if (!promptText) {
      console.warn("⚠️ [App] handleSendMessage: empty prompt, skipping.");
      return;
    }
    if (isStreaming) {
      console.warn("⚠️ [App] handleSendMessage: already streaming, skipping.");
      return;
    }

    console.log(`\n💬 [App] handleSendMessage: "${promptText.slice(0, 80)}..."`);

    stopSpeaking();
    let currentSessionId = activeSessionIdRef.current;

    // Don't use special view IDs as session IDs
    if (!currentSessionId || ["memory", "tasks", "vision"].includes(currentSessionId)) {
      currentSessionId = "session-" + Date.now();
      console.log(`📂 [App] Creating new session: ${currentSessionId}`);
    }

    let currentSession = sessionsRef.current.find(s => s.id === currentSessionId);
    const timestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMessage = { role: "user", content: promptText, timestamp };

    if (!currentSession) {
      const title = promptText.split(" ").slice(0, 5).join(" ");
      currentSession = {
        id: currentSessionId,
        title,
        messages: [userMessage],
        timestamp: new Date().toLocaleDateString(),
      };
      setSessions(prev => [currentSession, ...prev]);
      setActiveSessionId(currentSessionId);
      console.log(`📂 [App] New session created: "${title}"`);
    } else {
      setSessions(prev =>
        prev.map(s =>
          s.id === currentSessionId
            ? { ...s, messages: [...s.messages, userMessage] }
            : s
        )
      );
    }

    // Clear input and errors immediately
    setInputValue("");
    setErrorMsg("");

    try {
      const chatHistory = [...(currentSession?.messages || []), userMessage];
      console.log(`📡 [App] Sending ${chatHistory.length} messages to backend (OpenAI stream)...`);

      const fullReply = await streamMessage(
        chatHistory,
        {
          temperature: settingsRef.current.temperature,
          memory: memoryRef.current,
          tasks: tasksRef.current,
          mode: assistantModeRef.current,
        }
      );

      if (!fullReply || !fullReply.trim()) {
        console.warn("⚠️ [App] Received empty reply from AI.");
        addToast("AI returned an empty response. Please try again.", "warning");
        return;
      }

      console.log(`✅ [App] AI reply received (${fullReply.length} chars): "${fullReply.slice(0, 80)}..."`);

      // ── Process task command tags ──────────────────
      let replyText = fullReply;
      let updatedTasks = [...tasksRef.current];
      const tasksToAdd = [];
      const tasksToComplete = [];

      // TASK_ADD
      const addRegex = /\[TASK_ADD:\s*(.*?)\]/gi;
      let match;
      while ((match = addRegex.exec(replyText)) !== null) {
        const taskText = match[1].trim();
        if (taskText) {
          const localId = Date.now() + Math.random();
          updatedTasks.push({ id: localId, text: taskText, completed: false, createdAt: new Date().toLocaleDateString() });
          tasksToAdd.push({ localId, text: taskText });
          addToast(`Task added: "${taskText}"`, "success");
          console.log(`📌 [App] Task added: "${taskText}"`);
        }
      }
      replyText = replyText.replace(/\[TASK_ADD:\s*.*?\]/gi, "");

      // TASK_COMPLETE
      const completeRegex = /\[TASK_COMPLETE:\s*(.*?)\]/gi;
      while ((match = completeRegex.exec(replyText)) !== null) {
        const search = match[1].trim().toLowerCase();
        updatedTasks = updatedTasks.map(t => {
          if (t.text.toLowerCase().includes(search) && !t.completed) {
            tasksToComplete.push(t.id);
            return { ...t, completed: true };
          }
          return t;
        });
        addToast("Task marked complete!", "success");
      }
      replyText = replyText.replace(/\[TASK_COMPLETE:\s*.*?\]/gi, "");

      // TASK_SHOW
      if (/\[TASK_SHOW\]/i.test(replyText)) {
        setActiveSessionId("tasks");
        replyText = replyText.replace(/\[TASK_SHOW\]/gi, "");
        addToast("Showing your tasks!", "info");
      }

      setTasks(updatedTasks);
      localStorage.setItem("siri_tasks", JSON.stringify(updatedTasks));

      // Sync with backend DB in background (non-blocking)
      tasksToAdd.forEach(async ({ localId, text }) => {
        try {
          const res = await fetch(`${BACKEND_URL}/api/db/tasks`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });
          const data = await res.json();
          if (data.task?.id) {
            setTasks(prev => prev.map(t => t.id === localId ? { ...t, id: data.task.id } : t));
          }
        } catch (_) {}
      });

      tasksToComplete.forEach(async (id) => {
        try {
          await fetch(`${BACKEND_URL}/api/db/tasks/${id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ completed: true }),
          });
        } catch (_) {}
      });

      // ── Add assistant message to session ───────────
      const cleanReply = replyText.trim();
      const assistantMessage = {
        role: "assistant",
        content: cleanReply,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };

      setSessions(prev =>
        prev.map(s =>
          s.id === currentSessionId
            ? { ...s, messages: [...s.messages, assistantMessage] }
            : s
        )
      );

      // ── Speak the reply ────────────────────────────
      console.log(`🗣️ [App] Triggering speakText for reply.`);
      speakText(cleanReply);

      // Reset voice state if TTS is disabled
      if (!speakEnabledRef.current) {
        setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      }

    } catch (error) {
      // Catch errors from streamMessage — isStreaming is already reset by the hook
      const errorMsg = error.message || "Failed to get a response from the AI.";
      console.error(`🔥 [App] handleSendMessage error:`, errorMsg);
      setErrorMsg(errorMsg);
      addToast(errorMsg, "error");
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
    }
  }, [inputValue, isStreaming, streamMessage, speakText, stopSpeaking, addToast]);

  const parseVoiceCommand = useCallback((text) => {
    const raw = text.trim();
    if (!raw) return false;

    const wakeRe = /^(hey\s+)?siri\s*/i;
    const hasWake = wakeRe.test(raw);
    let inner = hasWake ? raw.replace(wakeRe, "").trim() : raw;
    const lo = inner.toLowerCase();

    // Wake word only — activate
    if (hasWake && !inner) {
      setSpeechState("siri_activated");
      playChime();
      addToast("Siri activated!", "success");
      const greeting = memoryRef.current.user_name
        ? `Yes, ${memoryRef.current.user_name}, I am listening`
        : "Yes, I am listening";
      speakText(greeting);
      if (wakeWordTimeoutRef.current) clearTimeout(wakeWordTimeoutRef.current);
      wakeWordTimeoutRef.current = setTimeout(() => setSpeechState("listening_command"), 2200);
      return true;
    }

    const isCmd = hasWake || speechStateRef.current === "listening_command";
    if (!isCmd) return false;

    if (["stop speaking","mute","be quiet","stop"].includes(lo)) {
      stopSpeaking();
      addToast("Stopped speaking.", "info");
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      return true;
    }

    if (["clear chat","clear history","reset chat"].includes(lo)) {
      startNewChat();
      speakText("Chat cleared.");
      addToast("Chat cleared.", "success");
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      return true;
    }

    if (lo.includes("open job helper") || lo.includes("switch to job helper")) {
      setAssistantMode("jobHelper");
      speakText("Switched to Job Helper mode.");
      addToast("Job Helper mode active.", "info");
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      return true;
    }

    if (lo.includes("open general") || lo.includes("switch to general")) {
      setAssistantMode("general");
      speakText("Switched to General AI mode.");
      addToast("General AI mode active.", "info");
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      return true;
    }

    if (lo.includes("open memory") || lo.includes("show memory")) {
      setActiveSessionId("memory");
      speakText("Opening memory.");
      addToast("Showing memory.", "info");
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      return true;
    }

    if (lo.startsWith("add task ") || lo.startsWith("remind me to ")) {
      const taskText = inner.replace(/^(add task |remind me to )/i, "").trim();
      if (taskText) {
        addTaskDbAndState(taskText);
        speakText(`Added task: ${taskText}`);
      }
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      return true;
    }

    if (lo.includes("pending tasks") || lo.includes("show tasks") || lo.includes("my tasks")) {
      setActiveSessionId("tasks");
      const pending = tasksRef.current.filter(t => !t.completed);
      speakText(pending.length > 0
        ? `You have ${pending.length} pending tasks: ${pending.map(t => t.text).join(", ")}`
        : "You have no pending tasks.");
      addToast("Showing tasks.", "info");
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      return true;
    }

    if (lo.includes("generate hr") || lo.includes("hr message") || lo.includes("recruiter message") || lo.includes("cold message")) {
      setAssistantMode("jobHelper");
      addToast("Generating HR message...", "info");
      handleSendMessage("Write a professional cold HR outreach message for a Frontend Engineer role.");
      setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      return true;
    }

    // Generic query with wake word
    if (hasWake && inner) {
      handleSendMessage(inner);
      return true;
    }

    return false;
  }, [speakText, stopSpeaking, addToast, playChime, handleSendMessage, addTaskDbAndState]);

  // ── Deepgram STT ─────────────────────────────────────
  const { isListening: deepgramListening, isConnected: deepgramConnected, startListening, stopListening } = useDeepgram({
    enabled: true,
    onTranscript: (t) => { setInterimText(t); },
    onFinalTranscript: useCallback((text) => {
      const wasHandled = parseVoiceCommand(text);
      if (!wasHandled && speechStateRef.current === "listening_command") {
        handleSendMessage(text);
        setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
      }
    }, [parseVoiceCommand, handleSendMessage]),
  });

  // ── Browser SpeechRecognition Continuous Manager ──────
  const initSpeechRecognition = useCallback(() => {
    if (recognitionRef.current) return recognitionRef.current;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      logVoiceAssist("ERROR", "Browser does not support SpeechRecognition.");
      return null;
    }

    logVoiceAssist("MIC", "Initializing SpeechRecognition instance...");
    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";

    rec.onstart = () => {
      logVoiceAssist("MIC", "SpeechRecognition service started.");
      recognitionStatusRef.current = "active";
      consecutiveAbortsRef.current = 0;
      setIsListening(true);
    };

    rec.onend = () => {
      logVoiceAssist("MIC", "SpeechRecognition service ended.");
      recognitionStatusRef.current = "inactive";
      setIsListening(false);

      const shouldListen =
        ((settingsRef.current.wakeWordEnabled && speechStateRef.current === "listening_wake_word") ||
         speechStateRef.current === "listening_command") &&
        micPermissionRef.current === "granted";

      if (shouldListen && autoRestartRef.current && !isSpeakingRef.current) {
        logVoiceAssist("MIC", "Auto-restarting SpeechRecognition in 400ms...");
        setTimeout(() => {
          const stillShouldListen =
            ((settingsRef.current.wakeWordEnabled && speechStateRef.current === "listening_wake_word") ||
             speechStateRef.current === "listening_command") &&
            micPermissionRef.current === "granted";

          if (
            stillShouldListen &&
            autoRestartRef.current &&
            !isSpeakingRef.current &&
            recognitionStatusRef.current === "inactive"
          ) {
            try {
              recognitionStatusRef.current = "starting";
              rec.start();
            } catch (e) {
              logVoiceAssist("MIC", "Auto-restart failed to start:", e.message);
              if (e.message.includes("already started")) {
                recognitionStatusRef.current = "active";
                setIsListening(true);
              } else {
                recognitionStatusRef.current = "inactive";
              }
            }
          }
        }, 400);
      }
    };

    rec.onerror = (e) => {
      logVoiceAssist("MIC", `SpeechRecognition error: "${e.error}"`);
      if (e.error === "not-allowed") {
        setMicPermission("denied");
        setShowPermissionAlert(true);
        setErrorMsg("Microphone permission blocked. Please allow access.");
        addToast("Mic access denied.", "error");
        autoRestartRef.current = false;
      } else if (e.error === "no-speech") {
        logVoiceAssist("MIC", "No speech detected.");
      } else if (e.error === "aborted") {
        consecutiveAbortsRef.current += 1;
        logVoiceAssist("MIC", `Recognition aborted. Consecutive: ${consecutiveAbortsRef.current}`);
        if (consecutiveAbortsRef.current >= 5) {
          logVoiceAssist("MIC", "Too many consecutive aborts. Disabling auto-restart.");
          autoRestartRef.current = false;
          addToast("Voice recognition suspended. Tap mic button to resume.", "warning");
        }
      } else if (e.error === "network") {
        logVoiceAssist("MIC", "Speech recognition network error.");
        addToast("Speech service network error.", "error");
      }
    };

    rec.onresult = (event) => {
      let interim = "";
      let final = "";

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          final += transcript;
        } else {
          interim += transcript;
        }
      }

      if (interim) {
        setInterimText(interim);
      }

      if (final.trim()) {
        const text = final.trim();
        setInterimText("");
        logVoiceAssist("MIC", `Final recognized text: "${text}"`);
        
        if (parseVoiceCommandRef.current) {
          const handled = parseVoiceCommandRef.current(text);
          if (!handled && speechStateRef.current === "listening_command") {
            if (handleSendMessageRef.current) {
              handleSendMessageRef.current(text);
            }
            setSpeechState(settingsRef.current.wakeWordEnabled ? "listening_wake_word" : "idle");
          }
        }
      }
    };

    recognitionRef.current = rec;
    return rec;
  }, [addToast, logVoiceAssist]);

  const startSpeech = useCallback(() => {
    if (deepgramConnected) return;
    if (micPermissionRef.current !== "granted") {
      logVoiceAssist("MIC", "Mic permission not granted. Skipping startSpeech.");
      return;
    }

    const rec = initSpeechRecognition();
    if (!rec) {
      setErrorMsg("Speech recognition is not supported in this browser.");
      addToast("Speech recognition unsupported.", "error");
      return;
    }

    autoRestartRef.current = true;
    if (recognitionStatusRef.current === "inactive") {
      try {
        logVoiceAssist("MIC", "Starting SpeechRecognition manually...");
        recognitionStatusRef.current = "starting";
        rec.start();
      } catch (e) {
        logVoiceAssist("MIC", "Start failed:", e.message);
        if (e.message.includes("already started")) {
          recognitionStatusRef.current = "active";
          setIsListening(true);
        } else {
          recognitionStatusRef.current = "inactive";
          setIsListening(false);
        }
      }
    } else {
      logVoiceAssist("MIC", `StartSpeech skipped: status is ${recognitionStatusRef.current}`);
    }
  }, [deepgramConnected, initSpeechRecognition, addToast, logVoiceAssist]);

  const stopSpeech = useCallback(() => {
    autoRestartRef.current = false;
    const rec = recognitionRef.current;
    if (rec && (recognitionStatusRef.current === "active" || recognitionStatusRef.current === "starting")) {
      try {
        logVoiceAssist("MIC", "Stopping SpeechRecognition manually...");
        recognitionStatusRef.current = "stopping";
        rec.stop();
      } catch (e) {
        logVoiceAssist("MIC", "Stop failed:", e.message);
      }
    } else {
      logVoiceAssist("MIC", `StopSpeech skipped: status is ${recognitionStatusRef.current}`);
    }
  }, [logVoiceAssist]);

  // ── Speech state effect (with auto-mute when speaking) ──
  useEffect(() => {
    if (deepgramConnected) {
      if (speechState === "listening_wake_word" || speechState === "listening_command") {
        startListening().catch(() => {});
      }
      return;
    }

    // Wake word enabled or listening command, and NOT speaking
    const shouldListen =
      ((settings.wakeWordEnabled && speechState === "listening_wake_word") ||
       speechState === "listening_command") && !isSpeaking;

    if (shouldListen) {
      startSpeech();
    } else {
      stopSpeech();
    }
  }, [speechState, settings.wakeWordEnabled, deepgramConnected, isSpeaking, startSpeech, stopSpeech]);

  // ── Wake word toggle effect ──────────────────────────
  useEffect(() => {
    if (settings.wakeWordEnabled) setSpeechState("listening_wake_word");
    else setSpeechState("idle");
  }, [settings.wakeWordEnabled]);

  // ── Load initial data ────────────────────────────────
  useEffect(() => {
    // Settings
    try {
      const s = localStorage.getItem("siri_settings");
      if (s) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(s) });
    } catch (e) {}

    // Sessions
    try {
      const s = localStorage.getItem("siri_sessions");
      if (s) {
        const parsed = JSON.parse(s);
        setSessions(parsed);
        if (parsed.length > 0) setActiveSessionId(parsed[0].id);
      }
    } catch (e) {}

    // Tasks — try Supabase first, fallback to localStorage
    fetchTasksFromSupabase();

    // Memory — try Supabase
    fetchMemoryFromSupabase();

    // Voices
    if (window.speechSynthesis) {
      const loadVoices = () => setAvailableVoices(window.speechSynthesis.getVoices());
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
  }, []);

  // ── Database Sync & CRUD Helpers ────────────────────
  const fetchTasksFromSupabase = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/db/tasks`);
      const data = await res.json();
      if (data.tasks?.length > 0) {
        setTasks(data.tasks);
        return;
      }
    } catch (e) {}
    // Fallback localStorage
    try {
      const t = localStorage.getItem("siri_tasks");
      if (t) setTasks(JSON.parse(t));
    } catch (e) {}
  };

  const fetchMemoryFromSupabase = async () => {
    try {
      const res = await fetch(`${BACKEND_URL}/api/db/memory`);
      const data = await res.json();
      if (data.memory) {
        setMemory({ ...DEFAULT_MEMORY, ...data.memory });
        return;
      }
    } catch (e) {}
    try {
      const m = localStorage.getItem("siri_memory");
      if (m) setMemory({ ...DEFAULT_MEMORY, ...JSON.parse(m) });
    } catch (e) {}
  };



  const saveMemoryToSupabase = async (mem) => {
    try {
      const sanitizedMemory = {
        user_name: mem.user_name || mem.userName || "",
        skills: mem.skills || [],
        goals: mem.goals || [],
        preferences: mem.preferences || [],
      };
      await fetch(`${BACKEND_URL}/api/db/memory`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sanitizedMemory),
      });
    } catch (e) {}
  };

  // ── Persist settings & sessions ──────────────────────
  useEffect(() => { localStorage.setItem("siri_settings", JSON.stringify(settings)); }, [settings]);
  useEffect(() => { localStorage.setItem("siri_sessions", JSON.stringify(sessions)); }, [sessions]);
  useEffect(() => { localStorage.setItem("siri_tasks", JSON.stringify(tasks)); }, [tasks]);
  useEffect(() => { localStorage.setItem("siri_memory", JSON.stringify(memory)); }, [memory]);

  // ── Mic toggle ───────────────────────────────────────
  const toggleListening = useCallback(async () => {
    const granted = await requestMicPermission();
    if (!granted) return;

    if (deepgramConnected) {
      if (isListening) { 
        stopListening(); 
        setSpeechState(settings.wakeWordEnabled ? "listening_wake_word" : "idle"); 
      } else { 
        setSpeechState("listening_command"); 
      }
      return;
    }

    if (!voiceModeActive) {
      logVoiceAssist("STATE", "Activating fullscreen Voice Mode.");
      setVoiceModeActive(true);
    }

    if (speechState === "listening_command" || isListeningRef.current) {
      logVoiceAssist("STATE", "Mic toggle: stopping command listening.");
      setSpeechState(settings.wakeWordEnabled ? "listening_wake_word" : "idle");
    } else {
      logVoiceAssist("STATE", "Mic toggle: initiating command listening with greeting.");
      const name = memoryRef.current.user_name || memoryRef.current.userName || "Harsh";
      speakText(`Hello ${name}, I am listening.`);
      setSpeechState("listening_command");
    }
  }, [voiceModeActive, speechState, settings.wakeWordEnabled, deepgramConnected, isListening, stopListening, requestMicPermission, speakText, logVoiceAssist]);

  const toggleSpeakEnabled = useCallback(() => {
    stopSpeaking();
    setSpeakEnabled(prev => !prev);
    addToast(speakEnabled ? "Voice muted." : "Voice enabled.", "info");
  }, [speakEnabled, stopSpeaking, addToast]);

  const startNewChat = useCallback(() => {
    stopSpeaking();
    setActiveSessionId(null);
    setInputValue("");
    setErrorMsg("");
    addToast("New chat started.", "info");
  }, [stopSpeaking, addToast]);

  const deleteSession = useCallback((id, e) => {
    e.stopPropagation();
    setSessions(prev => {
      const updated = prev.filter(s => s.id !== id);
      if (activeSessionId === id) setActiveSessionId(updated.length > 0 ? updated[0].id : null);
      return updated;
    });
    addToast("Chat deleted.", "warning");
  }, [activeSessionId, addToast]);

  const handleSettingChange = useCallback((key, value) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    localStorage.removeItem("jahnvi_settings");
    addToast("Settings reset.", "info");
  }, [addToast]);

  const handleKeyPress = useCallback((e) => {
    if (e.key === "Enter") handleSendMessage();
  }, [handleSendMessage]);

  // ── Vision analysis ──────────────────────────────────
  const handleAnalyzeVision = async () => {
    if (!visionImage) { setVisionError("Please select an image first."); return; }
    setVisionLoading(true); setVisionError(""); setVisionResult("");
    try {
      const res = await fetch(`${BACKEND_URL}/api/vision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: visionImage,
          prompt: visionPrompt,
        }),
      });
      // Read SSE stream for vision (simplified)
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let full = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split("\n")) {
          if (!line.startsWith("data: ")) continue;
          try {
            const p = JSON.parse(line.slice(6));
            if (p.token) full += p.token;
          } catch (e) {}
        }
      }
      setVisionResult(full);
      speakText(full);
      addToast("Analysis complete!", "success");
    } catch (err) {
      setVisionError(err.message);
      addToast("Vision analysis failed.", "error");
    } finally {
      setVisionLoading(false);
    }
  };

  // ── Status label ─────────────────────────────────────
  let statusText = "Ready";
  let statusClass = "border-slate-700 text-slate-500";

  if (micPermission === "denied") {
    statusText = "Microphone blocked";
    statusClass = "border-red-500/40 text-red-400 bg-red-500/5";
  } else if (micPermission === "prompt") {
    statusText = "Microphone permission required";
    statusClass = "border-amber-500/40 text-amber-400 bg-amber-500/5";
  } else if (speechState === "listening_wake_word") {
    statusText = "Listening for 'Hey Siri'...";
    statusClass = "border-cyan-500/30 text-cyan-400 bg-cyan-500/5";
  } else if (speechState === "siri_activated") {
    statusText = "Siri activated ✦";
    statusClass = "border-purple-500/50 text-purple-300 bg-purple-500/10";
  } else if (speechState === "listening_command" || isListening) {
    statusText = "Siri is listening...";
    statusClass = "border-rose-500/40 text-rose-450 bg-rose-500/5 animate-pulse-glow";
  } else if (isStreaming) {
    statusText = "Processing...";
    statusClass = "border-amber-500/30 text-amber-400 bg-amber-500/5";
  } else if (isSpeaking) {
    statusText = "Speaking...";
    statusClass = "border-fuchsia-500/30 text-fuchsia-300 bg-fuchsia-500/5";
  }

  const filteredTasks = tasks.filter(t => {
    if (taskFilter === "pending") return !t.completed;
    if (taskFilter === "completed") return t.completed;
    return true;
  });

  const currentSession = sessions.find(s => s.id === activeSessionId);
  const activeMessages = currentSession?.messages || [];
  const activePrompts = assistantMode === "jobHelper" ? JOB_HELPER_PROMPTS : SUGGESTED_PROMPTS;

  // Render message content (plain text fallback)
  const renderMessageContent = (content) => content;

  const combinedListening = deepgramConnected ? deepgramListening : isListening;

  return (
    <div className={`flex h-screen w-screen bg-[#03040a] text-slate-100 overflow-hidden relative theme-${settings.accent}`}>
      {/* Ambient lighting blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-[-15%] left-[-5%] w-[55%] h-[55%] rounded-full bg-accent-dim blur-[160px] opacity-30 transition-all duration-1000" />
        <div className="absolute bottom-[-15%] right-[-5%] w-[50%] h-[50%] rounded-full bg-purple-900/20 blur-[160px] opacity-25" />
      </div>

      {/* Sidebar */}
      <Sidebar
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        activeSessionId={activeSessionId}
        setActiveSessionId={setActiveSessionId}
        sessions={sessions}
        startNewChat={startNewChat}
        deleteSession={deleteSession}
      />

      {/* Main panel */}
      <div className="flex-grow flex flex-col h-full min-w-0 relative">
        <Header
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
          assistantMode={assistantMode}
          setAssistantMode={setAssistantMode}
          activeSessionId={activeSessionId}
          setActiveSessionId={setActiveSessionId}
          statusClass={statusClass}
          statusText={statusText}
          speakEnabled={speakEnabled}
          toggleSpeakEnabled={toggleSpeakEnabled}
          setShowSettings={setShowSettings}
          deepgramConnected={deepgramConnected}
          speechState={speechState}
          isListening={combinedListening}
          onMicClick={toggleListening}
        />

        {/* Content router */}
        {activeSessionId === "vision" ? (
          <VisionView
            visionImage={visionImage} setVisionImage={setVisionImage}
            visionPrompt={visionPrompt} setVisionPrompt={setVisionPrompt}
            visionResult={visionResult} visionLoading={visionLoading}
            visionError={visionError} handleAnalyzeVision={handleAnalyzeVision}
            setActiveSessionId={setActiveSessionId}
            renderMessageContent={renderMessageContent}
            addToast={addToast}
          />
        ) : activeSessionId === "tasks" ? (
          <TaskView
            tasks={tasks}
            onAddTask={addTaskDbAndState}
            onToggleTask={toggleTaskDbAndState}
            onDeleteTask={deleteTaskDbAndState}
            taskFilter={taskFilter} setTaskFilter={setTaskFilter}
            filteredTasks={filteredTasks}
            setActiveSessionId={setActiveSessionId}
          />
        ) : activeSessionId === "memory" ? (
          <MemoryView
            memory={memory} setMemory={(m) => { setMemory(m); saveMemoryToSupabase(m); }}
            setActiveSessionId={setActiveSessionId}
            addToast={addToast}
          />
        ) : (
          <ChatView
            activeSessionId={activeSessionId}
            activeMessages={activeMessages}
            isListening={combinedListening}
            isSpeaking={isSpeaking}
            isStreaming={isStreaming}
            streamingReply={streamingReply}
            inputValue={inputValue} setInputValue={setInputValue}
            handleSendMessage={handleSendMessage}
            toggleListening={toggleListening}
            cancelStream={cancelStream}
            assistantMode={assistantMode} setAssistantMode={setAssistantMode}
            userName={memory.user_name}
            activePrompts={activePrompts}
            chatEndRef={chatEndRef}
            renderMessageContent={renderMessageContent}
            handleKeyPress={handleKeyPress}
            speechState={speechState}
            interimText={interimText}
          />
        )}

        {/* Error bar */}
        {errorMsg && (
          <div className="mx-4 mb-3 bg-red-500/10 border border-red-500/20 text-red-300 text-xs px-4 py-2.5 rounded-xl flex items-center gap-2 animate-fade-in shrink-0">
            <span>{errorMsg}</span>
            <button onClick={() => setErrorMsg("")} className="ml-auto text-red-400 hover:text-red-200 cursor-pointer">✕</button>
          </div>
        )}
      </div>

      {showPermissionAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm shadow-2xl animate-fade-in" onClick={() => setShowPermissionAlert(false)} />
          <div className="glass max-w-sm w-full rounded-2xl border border-red-500/30 p-6 text-center space-y-4 shadow-accent-glow animate-fade-in relative z-50">
            <div className="w-12 h-12 bg-red-500/10 border border-red-500/25 rounded-full flex items-center justify-center mx-auto">
              <span className="w-6 h-6 text-red-400 font-bold text-lg">⚠️</span>
            </div>
            <div>
              <h4 className="font-bold text-base text-red-200">Microphone Blocked</h4>
              <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                Please allow microphone access from your browser's address bar to use voice controls.
              </p>
            </div>
            <button 
              onClick={() => setShowPermissionAlert(false)}
              className="px-4 py-2.5 bg-slate-900 border border-slate-800 text-xs font-bold text-slate-300 rounded-xl hover:text-white transition-all cursor-pointer w-full"
            >
              Okay, I understand
            </button>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings}
          handleSettingChange={handleSettingChange}
          availableVoices={availableVoices}
          setShowSettings={setShowSettings}
          resetSettings={resetSettings}
          micPermission={micPermission}
          requestMicPermission={requestMicPermission}
        />
      )}

      {/* Voice Mode Fullscreen Overlay */}
      {voiceModeActive && (
        <VoiceMode
          isActive={voiceModeActive}
          onClose={() => {
            logVoiceAssist("STATE", "Exiting Voice Mode.");
            setVoiceModeActive(false);
            stopSpeech();
            stopSpeaking();
          }}
          speechState={speechState}
          isListening={combinedListening}
          isSpeaking={isSpeaking}
          isStreaming={isStreaming}
          interimText={interimText}
          assistantReply={isStreaming ? streamingReply : (activeMessages[activeMessages.length - 1]?.role === "assistant" ? activeMessages[activeMessages.length - 1].content : "")}
          onMicToggle={toggleListening}
          speakEnabled={speakEnabled}
          onSpeakToggle={toggleSpeakEnabled}
          settings={settings}
          micVolume={micVolume}
          ttsVolume={ttsVolume}
        />
      )}

      {/* Toasts */}
      <Toast toasts={toasts} removeToast={removeToast} />
    </div>
  );
}

export default App;
