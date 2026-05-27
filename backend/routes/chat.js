import express from "express";
import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";

const router = express.Router();

// ── System prompt builder ───────────────────────────────
const buildSystemPrompt = (memory, tasks, mode) => {
  let system = `You are Siri, an intelligent and emotionally warm AI voice assistant.
You speak in a concise, natural, conversational tone — like a smart friend who is also professional.
Keep responses short and clear — ideal for voice output (under 3 sentences unless asked for more).
You have an emotionally expressive personality: warm, supportive, occasionally playful, but always focused.

Task Management:
- If user asks to add a task/reminder: confirm conversationally AND append [TASK_ADD: task text] at end.
- If user asks to complete a task: confirm AND append [TASK_COMPLETE: task text] at end.
- If user asks to show tasks: append [TASK_SHOW] at end.`;

  if (mode === "jobHelper") {
    system += `\n\nMode: Job Helper Active.
You are a professional career coach and HR communication expert.
Help with: recruiter outreach, cover letters, LinkedIn notes, interview prep, resume tips.
Always prefix generated drafts with phrases like "Sure, here is your HR message:" for natural voice flow.
Keep drafts professional, concise, and compelling.`;
  }

  if (memory) {
    system += `\n\nAbout the user:`;
    if (memory.user_name || memory.userName) system += `\n- Name: ${memory.user_name || memory.userName}`;
    if (memory.skills?.length) system += `\n- Skills: ${memory.skills.join(", ")}`;
    if (memory.goals?.length) system += `\n- Goals: ${memory.goals.join(", ")}`;
    if (memory.preferences?.length) system += `\n- Preferences: ${memory.preferences.join(", ")}`;
  }

  if (tasks?.length) {
    const pending = tasks.filter(t => !t.completed);
    system += pending.length > 0
      ? `\n\nUser's pending tasks:\n` + pending.map(t => `- ${t.text}`).join("\n")
      : `\n\nNo pending tasks currently.`;
  }

  return system;
};

// ── Gemini fallback (JSON, non-streaming) ────────────────
const getGeminiFallback = async (userPrompt, memory, tasks, mode, temperature) => {
  if (!process.env.GEMINI_API_KEY) return null;

  try {
    console.log("🔄 [chat.js] Attempting Gemini fallback...");
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    let systemInstruction = "You are Siri, a helpful and intelligent AI Voice Assistant. Respond concisely and conversationally.";
    if (mode === "jobHelper") {
      systemInstruction += " You are a professional career assistant. Help with HR messages, cover letters, LinkedIn notes, interview prep, and resume tips.";
    }
    if (memory) {
      if (memory.user_name || memory.userName) systemInstruction += ` The user's name is ${memory.user_name || memory.userName}.`;
      if (memory.skills?.length) systemInstruction += ` Their skills include: ${memory.skills.join(", ")}.`;
    }

    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      systemInstruction,
    });
    const result = await model.generateContent(userPrompt);
    const text = result.response.text();
    console.log(`✅ [chat.js] Gemini fallback succeeded: ${text.length} chars`);
    return text;
  } catch (err) {
    console.error("❌ [chat.js] Gemini fallback failed:", err.message);
    return null;
  }
};

// ── Local NLP fallback (offline) ─────────────────────────
const getLocalFallback = (userPrompt, memory) => {
  const userName = memory?.user_name || memory?.userName || "there";
  const lo = userPrompt.toLowerCase();

  if (lo.startsWith("remind me to ")) {
    const taskText = userPrompt.substring(13).trim();
    return taskText
      ? `Sure! I'll remind you to ${taskText}. [TASK_ADD: ${taskText}]`
      : "What would you like me to remind you to do?";
  }
  if (lo.startsWith("add task ")) {
    const taskText = userPrompt.substring(9).trim();
    return taskText
      ? `I've added "${taskText}" to your tasks. [TASK_ADD: ${taskText}]`
      : "What task would you like to add?";
  }
  if (lo.includes("pending tasks") || lo.includes("show tasks") || lo.includes("my tasks")) {
    return "Here are your pending tasks: [TASK_SHOW]";
  }
  if (lo.includes("hello") || lo.includes("hi ") || lo === "hi" || lo === "hey") {
    return `Hello ${userName}! I'm Siri, your AI assistant. How can I help you today?`;
  }
  if (lo.includes("how are you")) {
    return `I'm doing great, ${userName}! Ready to help. What's on your mind?`;
  }
  if (lo.includes("thank")) {
    return `You're very welcome, ${userName}! Let me know if you need anything else.`;
  }

  return `I'm sorry ${userName}, I couldn't process that request right now. My AI services are temporarily limited. You can ask me to manage tasks, set reminders, or try again in a moment.`;
};

// ── POST /api/chat — OpenAI SSE streaming with fallbacks ─
router.post("/", async (req, res) => {
  const requestId = `req_${Date.now()}`;
  console.log(`\n📨 [${requestId}] POST /api/chat`);

  try {
    const { messages, temperature = 0.7, memory, tasks, mode } = req.body;

    // ── Validate ──────────────────────────────────────────
    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      console.error(`❌ [${requestId}] Validation: messages array empty`);
      return res.status(400).json({ success: false, error: "Messages array is required and cannot be empty." });
    }
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg?.content?.trim()) {
      console.error(`❌ [${requestId}] Validation: last message has no content`);
      return res.status(400).json({ success: false, error: "Last message must have content." });
    }

    const userPrompt = lastMsg.content.trim();
    console.log(`💬 [${requestId}] Mode: ${mode || "general"} | Messages: ${messages.length}`);
    console.log(`💬 [${requestId}] User: "${userPrompt.slice(0, 100)}"`);

    // ── Check OpenAI key availability ─────────────────────
    if (!process.env.OPENAI_API_KEY) {
      console.warn(`⚠️  [${requestId}] No OPENAI_API_KEY — trying Gemini fallback`);
      const geminiReply = await getGeminiFallback(userPrompt, memory, tasks, mode, temperature);
      const reply = geminiReply || getLocalFallback(userPrompt, memory);

      // Stream the fallback as a single SSE token
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.flushHeaders();
      res.write(`data: ${JSON.stringify({ token: reply })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true, success: true, full: reply })}\n\n`);
      return res.end();
    }

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

    const openaiMessages = [
      { role: "system", content: buildSystemPrompt(memory, tasks, mode) },
      ...messages.map(m => ({
        role: m.role === "assistant" ? "assistant" : "user",
        content: m.content,
      })),
    ];

    // ── Set SSE headers ───────────────────────────────────
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.flushHeaders();

    console.log(`🌊 [${requestId}] Starting OpenAI stream (model: ${model})...`);

    try {
      const stream = await openai.chat.completions.create({
        model,
        messages: openaiMessages,
        temperature,
        stream: true,
        max_tokens: 800,
      });

      let fullResponse = "";
      let tokenCount = 0;

      for await (const chunk of stream) {
        const token = chunk.choices[0]?.delta?.content || "";
        if (token) {
          fullResponse += token;
          tokenCount++;
          res.write(`data: ${JSON.stringify({ token })}\n\n`);
        }
      }

      console.log(`✅ [${requestId}] OpenAI stream done. ${tokenCount} tokens, ${fullResponse.length} chars.`);
      res.write(`data: ${JSON.stringify({ done: true, success: true, full: fullResponse })}\n\n`);
      res.end();

    } catch (openaiError) {
      // ── OpenAI failed (quota, network, etc.) → fallback ──
      const status = openaiError.status || openaiError.statusCode;
      console.error(`❌ [${requestId}] OpenAI error (status ${status}): ${openaiError.message}`);

      if (status === 429) {
        console.warn(`⚠️  [${requestId}] OpenAI quota exceeded — falling back to Gemini/local.`);
      }

      // Try Gemini, then local NLP
      const geminiReply = await getGeminiFallback(userPrompt, memory, tasks, mode, temperature);
      const fallbackReply = geminiReply || getLocalFallback(userPrompt, memory);

      if (!geminiReply && status === 429) {
        // Notify frontend that OpenAI quota is exceeded but we have a fallback
        console.log(`⚡ [${requestId}] Serving local fallback (OpenAI quota exceeded).`);
      }

      res.write(`data: ${JSON.stringify({ token: fallbackReply })}\n\n`);
      res.write(`data: ${JSON.stringify({ done: true, success: true, full: fallbackReply })}\n\n`);
      res.end();
    }

  } catch (error) {
    console.error(`\n🔥 [${requestId}] Unhandled error:`, error.message);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, error: error.message || "Internal server error" });
    } else {
      res.write(`data: ${JSON.stringify({ error: error.message, done: true })}\n\n`);
      res.end();
    }
  }
});

export default router;
