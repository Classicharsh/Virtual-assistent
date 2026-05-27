import { useState, useCallback, useRef } from "react";

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || "http://localhost:5000";

/**
 * useOpenAIStream — Streams chat completions from the backend OpenAI SSE endpoint.
 * Falls back gracefully on network or stream errors.
 */
export function useOpenAIStream() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingReply, setStreamingReply] = useState("");
  const [error, setError] = useState("");
  const abortControllerRef = useRef(null);

  const cancelStream = useCallback(() => {
    console.log("🛑 [OpenAIStream] Stream cancelled by user.");
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setStreamingReply("");
  }, []);

  /**
   * sendMessage — Streams a chat response from the backend and returns full text.
   * @param {Object[]} messages  - Chat history [{role, content}]
   * @param {Object}   options   - { temperature, memory, tasks, mode }
   * @returns {Promise<string>}  - Full reply text
   */
  const sendMessage = useCallback(async (messages, options = {}) => {
    if (!messages?.length) throw new Error("No messages provided.");

    console.log(`\n🚀 [OpenAIStream] Sending ${messages.length} message(s) to /api/chat`);
    console.log(`   Mode: ${options.mode || "general"} | Temp: ${options.temperature ?? 0.7}`);
    console.log(`   Last user message: "${messages[messages.length - 1]?.content?.slice(0, 80)}..."`);

    setIsStreaming(true);
    setStreamingReply("");
    setError("");

    const controller = new AbortController();
    abortControllerRef.current = controller;

    // 45-second stream timeout
    const timeoutId = setTimeout(() => {
      console.warn("⏱️  [OpenAIStream] Request timed out after 45s — aborting.");
      controller.abort();
    }, 45000);

    let fullReply = "";

    try {
      const response = await fetch(`${BACKEND_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages,
          temperature: options.temperature ?? 0.7,
          memory: options.memory ?? null,
          tasks: options.tasks ?? [],
          mode: options.mode ?? "general",
        }),
        signal: controller.signal,
      });

      console.log(`📡 [OpenAIStream] Response received — status: ${response.status}`);

      if (!response.ok) {
        let errData = { error: `HTTP ${response.status}` };
        try { errData = await response.json(); } catch (_) {}
        const msg = errData.error || `Server error ${response.status}`;
        console.error("❌ [OpenAIStream] Server returned error:", msg);
        throw new Error(msg);
      }

      if (!response.body) {
        throw new Error("Response has no body — SSE stream unavailable.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      console.log("🌊 [OpenAIStream] Reading SSE stream...");

      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          console.log("✅ [OpenAIStream] Stream reader exhausted (done=true).");
          break;
        }

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        // Keep the last (potentially incomplete) line in the buffer
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data: ")) continue;
          const jsonStr = trimmed.slice(6).trim();
          if (!jsonStr) continue;

          try {
            const parsed = JSON.parse(jsonStr);

            if (parsed.error) {
              console.error("❌ [OpenAIStream] SSE error event:", parsed.error);
              throw new Error(parsed.error);
            }

            if (parsed.token) {
              fullReply += parsed.token;
              setStreamingReply(prev => prev + parsed.token);
            }

            if (parsed.done) {
              console.log(`✅ [OpenAIStream] Done event received. Full reply: ${fullReply.length} chars`);
              // Break out of the outer while loop too
              reader.cancel();
              break;
            }
          } catch (parseErr) {
            // Ignore incomplete JSON chunks
            if (parseErr.message !== "Unexpected end of JSON input") {
              console.warn("⚠️  [OpenAIStream] SSE parse warning:", parseErr.message);
            }
          }
        }
      }

      clearTimeout(timeoutId);
      setStreamingReply("");

      console.log(`💬 [OpenAIStream] Reply complete (${fullReply.length} chars): "${fullReply.slice(0, 80)}..."`);
      return fullReply;

    } catch (err) {
      clearTimeout(timeoutId);

      if (err.name === "AbortError") {
        console.log("🛑 [OpenAIStream] Stream aborted.");
        return fullReply; // Return whatever was collected
      }

      const msg = err.message || "Failed to connect to AI backend.";
      console.error("🔥 [OpenAIStream] Fatal error:", msg);
      setError(msg);
      throw new Error(msg);

    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  }, []);

  return {
    isStreaming,
    streamingReply,
    error,
    sendMessage,
    cancelStream,
  };
}
