import http from "http";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { WebSocketServer } from "ws";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import chatRouter from "./routes/chat.js";
import ttsRouter from "./routes/tts.js";
import dbRouter from "./routes/db.js";
import visionRouter from "./routes/vision.js";
import geminiRouter from "./routes/api.js";
import { handleDeepgramProxy } from "./routes/deepgram.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ── CORS ────────────────────────────────────────────────
app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
}));

app.use(express.json({ limit: "50mb" }));

// ── Request logger ───────────────────────────────────────
app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const ms = Date.now() - start;
    const icon = res.statusCode >= 400 ? "❌" : "✅";
    console.log(`${icon} ${req.method} ${req.originalUrl} → ${res.statusCode} (${ms}ms)`);
  });
  next();
});

// ── REST Routes ──────────────────────────────────────────
app.use("/api/chat", chatRouter);        // OpenAI SSE streaming
app.use("/api/tts", ttsRouter);
app.use("/api/db", dbRouter);
app.use("/api/vision", visionRouter);
app.use("/api/gemini", geminiRouter);   // Gemini (also exposes /api/gemini/chat)

// ── Health check ─────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    services: {
      openai: !!process.env.OPENAI_API_KEY,
      gemini: !!process.env.GEMINI_API_KEY,
      elevenlabs: !!process.env.ELEVENLABS_API_KEY,
      deepgram: !!process.env.DEEPGRAM_API_KEY,
      supabase: !!process.env.SUPABASE_URL,
    },
  });
});

// ── Serve Frontend in Production ──────────────────────────
const frontendDistPath = path.join(__dirname, "../frontend/dist");
app.use(express.static(frontendDistPath));

app.get("*", (req, res, next) => {
  if (req.originalUrl.startsWith("/api/")) {
    return next(); // Pass API routes to the 404 handler below
  }
  res.sendFile(path.join(frontendDistPath, "index.html"));
});

// ── 404 handler for API routes ───────────────────────────
app.use("/api/*", (req, res) => {
  res.status(404).json({ error: `API Route not found: ${req.method} ${req.originalUrl}` });
});

// ── Global error handler ─────────────────────────────────
app.use((err, req, res, next) => {
  console.error("🔥 Unhandled error:", err.message);
  if (!res.headersSent) {
    res.status(500).json({ error: err.message || "Internal server error" });
  }
});

// ── HTTP + WebSocket server ──────────────────────────────
const server = http.createServer(app);
const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (request, socket, head) => {
  if (request.url === "/api/deepgram/stream") {
    wss.handleUpgrade(request, socket, head, (ws) => {
      handleDeepgramProxy(ws);
    });
  } else {
    socket.destroy();
  }
});

server.listen(PORT, () => {
  console.log(`\n🚀 Siri AI Server running on http://localhost:${PORT}`);
  console.log(`   OpenAI:     ${process.env.OPENAI_API_KEY ? "✅ connected" : "❌ missing OPENAI_API_KEY"}`);
  console.log(`   Gemini:     ${process.env.GEMINI_API_KEY ? "✅ connected" : "⚠️  missing GEMINI_API_KEY (fallback active)"}`);
  console.log(`   ElevenLabs: ${process.env.ELEVENLABS_API_KEY ? "✅ connected" : "⚠️  missing (browser TTS fallback)"}`);
  console.log(`   Deepgram:   ${process.env.DEEPGRAM_API_KEY ? "✅ connected" : "⚠️  missing (browser STT fallback)"}`);
  console.log(`   Supabase:   ${process.env.SUPABASE_URL ? "✅ connected" : "⚠️  missing (localStorage fallback)"}`);
  console.log(`\n📡 Routes:`);
  console.log(`   POST /api/chat          → OpenAI GPT SSE stream`);
  console.log(`   POST /api/gemini/chat   → Gemini AI JSON response`);
  console.log(`   POST /api/tts           → ElevenLabs TTS`);
  console.log(`   POST /api/vision        → Vision analysis`);
  console.log(`   GET  /api/health        → Health check\n`);
});
