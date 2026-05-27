import express from "express";
import OpenAI from "openai";

const router = express.Router();

// Lazy-init so dotenv loads env vars before this is called
let _openai = null;
const getOpenAI = () => {
  if (!_openai) _openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return _openai;
};

// POST /api/vision — Analyze image using GPT-4o Vision with SSE streaming
router.post("/", async (req, res) => {
  try {
    const { image, prompt } = req.body;

    if (!image) {
      return res.status(400).json({ error: "Image (base64 data URL) is required." });
    }

    const userPrompt = prompt?.trim() || "Explain this image in simple words.";

    // SSE streaming headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.flushHeaders();

    const stream = await getOpenAI().chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: {
                url: image,
                detail: "auto",
              },
            },
            {
              type: "text",
              text: userPrompt,
            },
          ],
        },
      ],
      stream: true,
      max_tokens: 800,
    });

    let fullResponse = "";
    for await (const chunk of stream) {
      const token = chunk.choices[0]?.delta?.content || "";
      if (token) {
        fullResponse += token;
        res.write(`data: ${JSON.stringify({ token })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true, full: fullResponse })}\n\n`);
    res.end();

  } catch (error) {
    console.error("Vision API Error:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message || "Failed to analyze image." });
    } else {
      res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
      res.end();
    }
  }
});

export default router;
