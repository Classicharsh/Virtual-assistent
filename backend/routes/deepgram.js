import { DeepgramClient } from "@deepgram/sdk";

/**
 * Handles a WebSocket connection from the frontend,
 * proxying audio data to Deepgram live transcription and forwarding transcripts back.
 * Updated for @deepgram/sdk v5 — uses DeepgramClient + listen.v1.connect()
 */
export function handleDeepgramProxy(frontendWs) {
  if (!process.env.DEEPGRAM_API_KEY) {
    frontendWs.send(JSON.stringify({ type: "error", message: "Deepgram API key not configured." }));
    frontendWs.close();
    return;
  }

  const deepgram = new DeepgramClient(process.env.DEEPGRAM_API_KEY);

  const connection = deepgram.listen.v1.connect({
    model: "nova-2",
    language: "en-US",
    punctuate: true,
    smart_format: true,
    interim_results: true,
    utterance_end_ms: 1000,
    vad_events: true,
    endpointing: 300,
  });

  let deepgramReady = false;
  const audioQueue = [];

  connection.on("open", () => {
    deepgramReady = true;
    try { frontendWs.send(JSON.stringify({ type: "connected" })); } catch (e) {}
    audioQueue.forEach(chunk => { try { connection.send(chunk); } catch (e) {} });
    audioQueue.length = 0;
  });

  connection.on("transcript", (data) => {
    try {
      const transcript = data.channel?.alternatives?.[0]?.transcript;
      if (!transcript) return;
      frontendWs.send(JSON.stringify({
        type: "transcript",
        transcript,
        isFinal: data.is_final,
        speechFinal: data.speech_final,
      }));
    } catch (e) {}
  });

  connection.on("utteranceend", () => {
    try { frontendWs.send(JSON.stringify({ type: "utterance_end" })); } catch (e) {}
  });

  connection.on("error", (err) => {
    console.error("Deepgram error:", err?.message || err);
    try {
      frontendWs.send(JSON.stringify({ type: "error", message: String(err?.message || "Deepgram error") }));
    } catch (e) {}
  });

  connection.on("close", () => {
    try { frontendWs.send(JSON.stringify({ type: "closed" })); } catch (e) {}
  });

  // Forward binary audio from frontend to Deepgram
  frontendWs.on("message", (data) => {
    if (Buffer.isBuffer(data) || data instanceof ArrayBuffer || ArrayBuffer.isView(data)) {
      if (deepgramReady) {
        try { connection.send(data); } catch (e) {}
      } else {
        audioQueue.push(data);
      }
    }
  });

  frontendWs.on("close", () => {
    try { connection.finish(); } catch (e) {}
  });

  frontendWs.on("error", (err) => {
    console.error("Frontend WS error:", err?.message);
    try { connection.finish(); } catch (e) {}
  });
}
