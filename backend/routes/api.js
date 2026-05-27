import express from "express";
import { GoogleGenerativeAI } from "@google/generative-ai";

const router = express.Router();

// ── Retry helper ─────────────────────────────────────────
const executeWithRetry = async (fn, retries = 3, delay = 1000) => {
  try {
    return await fn();
  } catch (error) {
    if (retries > 0) {
      console.warn(`⚠️  Gemini API call failed. Retrying in ${delay}ms... (attempt ${4 - retries}/3). Error: ${error.message}`);
      await new Promise(resolve => setTimeout(resolve, delay));
      return executeWithRetry(fn, retries - 1, delay * 1.5);
    }
    throw error;
  }
};

// ── Local NLP fallback ───────────────────────────────────
const getLocalNLPFallback = (userPrompt, memory, tasks, mode) => {
  const lowerPrompt = userPrompt.toLowerCase();
  const userName = (memory && memory.userName) ? memory.userName : "Harsh";
  const userSkills = (memory && memory.skills && memory.skills.length > 0)
    ? memory.skills.join(", ")
    : "React, JavaScript, and Modern Web Development";
  const userGoals = (memory && memory.goals && memory.goals.length > 0)
    ? memory.goals[0]
    : "Build a futuristic AI voice assistant";

  if (lowerPrompt.startsWith("remind me to ")) {
    const taskText = userPrompt.substring(13).trim();
    return taskText
      ? `I will remind you to ${taskText}. [TASK_ADD: ${taskText}]`
      : "What would you like me to remind you to do?";
  }

  if (lowerPrompt.startsWith("add task ")) {
    const taskText = userPrompt.substring(9).trim();
    return taskText
      ? `I have added the task "${taskText}" to your list. [TASK_ADD: ${taskText}]`
      : "What task would you like me to add?";
  }

  if (
    lowerPrompt.includes("show my pending tasks") ||
    lowerPrompt.includes("show pending tasks") ||
    lowerPrompt.includes("list pending tasks") ||
    lowerPrompt.includes("my pending tasks") ||
    (lowerPrompt.includes("tasks") && (lowerPrompt.includes("show") || lowerPrompt.includes("list") || lowerPrompt.includes("pending")))
  ) {
    return "Here are your pending tasks: [TASK_SHOW]";
  }

  if (lowerPrompt.includes("linkedin") || lowerPrompt.includes("connection request") || lowerPrompt.includes("connection note")) {
    return `Here is a concise LinkedIn connection request note (under 300 characters):\n\n---\nHi [Recruiter Name], I came across your profile and noticed you recruit for tech roles. I'm a developer specializing in **${userSkills}**. I'd love to connect and learn more about engineering opportunities. Thanks! - ${userName}\n---`;
  }

  if (lowerPrompt.includes("interview") || lowerPrompt.includes("star method") || lowerPrompt.includes("behavioral")) {
    return `Here is a behavioral interview question answered using the **STAR Method**:\n\n### "Tell me about a time you resolved a challenging technical bug under a tight deadline."\n\n- **Situation:** During a release week, a critical state-sync bug occurred in the voice UI.\n- **Task:** Isolate and fix the issue within 24 hours.\n- **Action:** Profiled the render loop, found a race condition, refactored into a state machine.\n- **Result:** The voice assistant became 100% stable. Demo was a success.\n\n*Tip: Focus on your specific actions and quantifiable results.*`;
  }

  if (lowerPrompt.includes("resume") || lowerPrompt.includes("improvement") || lowerPrompt.includes("tips")) {
    return `Here are resume improvement tips for software engineers:\n\n### Use Action Verbs\n- **Before:** "Helped build the dashboard"\n- **After:** "**Engineered** a high-performance dashboard, reducing load time by **32%**"\n\n### Quantify Achievements\nUse the formula: *"Accomplished [X] as measured by [Y], by doing [Z]"*\n\n### Key Action Verbs: Architected, Engineered, Optimized, Streamlined, Mentored`;
  }

  if (lowerPrompt.includes("email") || lowerPrompt.includes("cover letter")) {
    return `Here is a professional cover letter email draft:\n\n---\n**Subject:** Application for Software Engineer - ${userName}\n\nDear Hiring Manager,\n\nI am writing to express my enthusiastic interest in the Software Engineer position. As a developer with experience in **${userSkills}**, I am excited to contribute to your engineering team.\n\nMy current goal is to **${userGoals}**. I look forward to discussing how my skills can benefit your team.\n\nSincerely,\n**${userName}**\n---`;
  }

  if (lowerPrompt.includes("hr message") || lowerPrompt.includes("recruiter") || lowerPrompt.includes("cold message")) {
    return `Sure, here is your HR outreach message:\n\n---\n**Subject:** Expressing Interest in Frontend/Web Engineer Roles - ${userName}\n\nHello [Recruiter Name],\n\nI'm reaching out because I'm highly impressed by the work at [Company Name]. I specialize in **${userSkills}** and would love to explore how my skills align with your engineering needs.\n\nAre you open to a brief chat next week?\n\nBest regards,\n**${userName}**\n---`;
  }

  return "I cannot process general queries without GEMINI_API_KEY configured. However, you can:\n- 'remind me to apply for jobs'\n- 'add task learn React hooks'\n- 'show my pending tasks'\n- 'generate HR message'\n- 'generate email'\n- 'interview question answers'\n- 'resume improvement tips'";
};

// ── POST /api/gemini/chat ─────────────────────────────────
router.post("/chat", async (req, res) => {
  const requestId = `gemini_${Date.now()}`;
  console.log(`\n📨 [${requestId}] POST /api/gemini/chat — New Gemini request`);

  try {
    const { messages, temperature, memory, tasks, mode } = req.body;

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      console.error(`❌ [${requestId}] Validation failed: messages array empty`);
      return res.status(400).json({ success: false, error: "Messages array is required and cannot be empty." });
    }

    const latestMessage = messages[messages.length - 1];
    if (!latestMessage || latestMessage.role !== "user" || !latestMessage.content?.trim()) {
      console.error(`❌ [${requestId}] Validation failed: last message must be a user message with content`);
      return res.status(400).json({ success: false, error: "The last message must be from the user with content." });
    }

    const userPrompt = latestMessage.content.trim();
    console.log(`💬 [${requestId}] User says: "${userPrompt.slice(0, 100)}..."`);
    console.log(`⚙️  [${requestId}] Mode: ${mode || "general"}, Messages: ${messages.length}`);

    // ── No API key: local NLP fallback ─────────────────
    if (!process.env.GEMINI_API_KEY) {
      console.warn(`⚠️  [${requestId}] GEMINI_API_KEY not set — using local NLP fallback`);
      const reply = getLocalNLPFallback(userPrompt, memory, tasks, mode);
      console.log(`✅ [${requestId}] Local fallback reply: "${reply.slice(0, 80)}..."`);
      return res.json({ success: true, reply });
    }

    // ── Build Gemini system instruction ────────────────
    let systemInstruction = "You are Siri, a helpful and intelligent AI Voice Assistant. Respond concisely and conversationally. " +
      "You have access to a client-side Task Manager. If the user asks you to remind them to do something, add a task, show pending tasks, or mark tasks as completed, " +
      "you MUST confirm their action in a conversational tone AND append a structured command tag at the very end of your response: " +
      "\n- To add a task/reminder: append ' [TASK_ADD: task text]' (e.g. 'I will remind you to apply for jobs. [TASK_ADD: apply for jobs]')" +
      "\n- To mark a task as complete: append ' [TASK_COMPLETE: task text]' (e.g. 'I have marked that task as completed. [TASK_COMPLETE: apply for jobs]')" +
      "\n- To display pending tasks: append ' [TASK_SHOW]'.";

    if (mode === "jobHelper") {
      systemInstruction += "\n\nMode: Job Helper Active. You are a professional career assistant, resume editor, and HR communication copywriter. " +
        "Help the user draft recruiter outreach, write cold emails, generate LinkedIn requests, practice interview questions, and improve their resume. " +
        "Keep responses highly professional and structured. Always prefix generated drafts with a friendly phrase like 'Sure, here is your HR message:'.";
    }

    if (memory) {
      systemInstruction += `\n\nAbout the User:`;
      if (memory.userName) systemInstruction += `\n- Name: ${memory.userName}`;
      if (memory.user_name) systemInstruction += `\n- Name: ${memory.user_name}`;
      if (memory.skills?.length) systemInstruction += `\n- Skills: ${memory.skills.join(", ")}`;
      if (memory.goals?.length) systemInstruction += `\n- Goals: ${memory.goals.join(", ")}`;
      if (memory.preferences?.length) systemInstruction += `\n- Preferences: ${memory.preferences.join(", ")}`;
    }

    if (tasks?.length) {
      const pending = tasks.filter(t => !t.completed);
      systemInstruction += pending.length > 0
        ? `\n\nUser's Pending Tasks:\n` + pending.map(t => `- ${t.text}`).join("\n")
        : `\n\nUser's Pending Tasks: None currently.`;
    }

    // ── Initialize Gemini ──────────────────────────────
    console.log(`🤖 [${requestId}] Initializing Gemini gemini-1.5-flash...`);
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      systemInstruction,
    });

    // Build chat history (all but last message)
    const geminiHistory = messages.slice(0, -1).map(msg => ({
      role: msg.role === "assistant" ? "model" : "user",
      parts: [{ text: msg.content }],
    }));

    const chatSession = model.startChat({
      history: geminiHistory,
      generationConfig: {
        temperature: typeof temperature === "number" ? temperature : 0.7,
        maxOutputTokens: 800,
      },
    });

    try {
      console.log(`📡 [${requestId}] Sending message to Gemini...`);
      const result = await executeWithRetry(() => chatSession.sendMessage(userPrompt));
      const responseText = result.response.text();

      console.log(`✅ [${requestId}] Gemini replied (${responseText.length} chars): "${responseText.slice(0, 80)}..."`);
      return res.json({ success: true, reply: responseText });

    } catch (apiError) {
      console.error(`🔥 [${requestId}] Gemini API failed after retries:`, apiError.message);
      const localReply = getLocalNLPFallback(userPrompt, memory, tasks, mode);
      const resilientReply = `*(Gemini API temporarily unavailable — using local fallback)*\n\n${localReply}`;
      console.log(`⚡ [${requestId}] Serving local fallback response`);
      return res.json({ success: true, reply: resilientReply });
    }

  } catch (error) {
    console.error(`\n🔥 [${requestId}] Unhandled error in Gemini route:`, error);
    return res.status(500).json({
      success: false,
      error: error.message || "An error occurred while generating AI response.",
    });
  }
});

// ── POST /api/gemini/vision ───────────────────────────────
router.post("/vision", async (req, res) => {
  const requestId = `vision_${Date.now()}`;
  console.log(`\n📨 [${requestId}] POST /api/gemini/vision`);

  try {
    const { image, prompt } = req.body;

    if (!image) {
      return res.status(400).json({ success: false, error: "Image data (base64 URL) is required." });
    }

    const finalPrompt = prompt || "Explain this image in simple words";
    const matches = image.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-\.+]+);base64,(.*)$/);
    if (!matches) {
      return res.status(400).json({ success: false, error: "Invalid image format. Expected a base64 Data URL." });
    }

    const mimeType = matches[1];
    const base64Data = matches[2];

    if (!process.env.GEMINI_API_KEY) {
      return res.json({
        success: true,
        reply: `### [Vision Fallback — No API Key]\nI received your image (${mimeType}). In live mode with a Gemini API key, this would be analyzed by the AI vision model.`,
      });
    }

    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const imagePart = { inlineData: { data: base64Data, mimeType } };
    const result = await executeWithRetry(() => model.generateContent([finalPrompt, imagePart]));
    const responseText = result.response.text();

    console.log(`✅ [${requestId}] Vision analysis complete: ${responseText.length} chars`);
    return res.json({ success: true, reply: responseText });

  } catch (error) {
    console.error(`🔥 [${requestId}] Vision error:`, error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
});

// ── GET /api/gemini/health ────────────────────────────────
router.get("/health", (req, res) => {
  res.json({
    success: true,
    status: "healthy",
    gemini: !!process.env.GEMINI_API_KEY,
    timestamp: new Date().toISOString(),
  });
});

export default router;
