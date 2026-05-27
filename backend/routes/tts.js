import express from "express";

const router = express.Router();

// POST /api/tts — ElevenLabs Text-to-Speech via direct HTTP
router.post("/", async (req, res) => {
  try {
    const { text, voiceId } = req.body;

    if (!text?.trim()) {
      return res.status(400).json({ error: "Text is required." });
    }

    if (!process.env.ELEVENLABS_API_KEY) {
      return res.status(503).json({ error: "ElevenLabs API key not configured." });
    }

    const selectedVoiceId =
      voiceId || process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";

    // Clean text for TTS
    const cleanText = text
      .replace(/\[TASK_ADD:[^\]]*\]/gi, "")
      .replace(/\[TASK_COMPLETE:[^\]]*\]/gi, "")
      .replace(/\[TASK_SHOW\]/gi, "")
      .replace(/[*#`_~]/g, "")
      .replace(/\n+/g, " ")
      .replace(/\s{2,}/g, " ")
      .trim()
      .slice(0, 1000);

    if (!cleanText) {
      return res.status(400).json({ error: "No speakable text." });
    }

    const elevenRes = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${selectedVoiceId}/stream`,
      {
        method: "POST",
        headers: {
          "xi-api-key": process.env.ELEVENLABS_API_KEY,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: cleanText,
          model_id: "eleven_turbo_v2_5",
          voice_settings: {
            stability: 0.45,
            similarity_boost: 0.85,
            style: 0.35,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!elevenRes.ok) {
      const errText = await elevenRes.text();
      console.error("ElevenLabs error:", errText);
      return res.status(elevenRes.status).json({ error: "ElevenLabs API error." });
    }

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Transfer-Encoding", "chunked");

    const reader = elevenRes.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      res.write(Buffer.from(value));
    }
    res.end();
  } catch (error) {
    console.error("TTS Error:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ error: error.message });
    } else {
      res.end();
    }
  }
});

export default router;
