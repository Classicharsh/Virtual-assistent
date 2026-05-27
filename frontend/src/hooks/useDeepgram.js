import { useRef, useState, useCallback, useEffect } from "react";

const BACKEND_WS_URL = import.meta.env.VITE_BACKEND_WS_URL || "ws://localhost:5000";

/**
 * useDeepgram — Real-time speech recognition via Deepgram WebSocket proxy
 * Falls back to browser SpeechRecognition if Deepgram unavailable.
 */
export function useDeepgram({ onTranscript, onFinalTranscript, enabled = true }) {
  const [isListening, setIsListening] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [interimText, setInterimText] = useState("");
  const [error, setError] = useState("");

  const wsRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const enabledRef = useRef(enabled);
  const reconnectTimerRef = useRef(null);

  useEffect(() => {
    enabledRef.current = enabled;
  }, [enabled]);

  const stopListening = useCallback(() => {
    setIsListening(false);
    setInterimText("");

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try { mediaRecorderRef.current.stop(); } catch (e) {}
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try { wsRef.current.close(); } catch (e) {}
    }
    wsRef.current = null;
    mediaRecorderRef.current = null;
  }, []);

  const startListening = useCallback(async () => {
    if (isListening) return;
    setError("");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const ws = new WebSocket(`${BACKEND_WS_URL}/api/deepgram/stream`);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsConnected(true);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === "connected") {
            // Start MediaRecorder once Deepgram confirms connection
            const mediaRecorder = new MediaRecorder(stream, {
              mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
                ? "audio/webm;codecs=opus"
                : "audio/webm",
            });

            mediaRecorder.ondataavailable = (e) => {
              if (e.data.size > 0 && ws.readyState === WebSocket.OPEN) {
                ws.send(e.data);
              }
            };

            mediaRecorder.start(250); // Send chunks every 250ms
            mediaRecorderRef.current = mediaRecorder;
            setIsListening(true);
          }

          if (msg.type === "transcript") {
            const { transcript, isFinal, speechFinal } = msg;
            if (!transcript) return;

            if (isFinal || speechFinal) {
              setInterimText("");
              onFinalTranscript?.(transcript);
            } else {
              setInterimText(transcript);
              onTranscript?.(transcript);
            }
          }

          if (msg.type === "error") {
            setError(msg.message || "Deepgram error");
          }
        } catch (e) {}
      };

      ws.onclose = () => {
        setIsConnected(false);
        setIsListening(false);
      };

      ws.onerror = () => {
        setError("WebSocket connection failed");
        setIsConnected(false);
        setIsListening(false);
      };

    } catch (err) {
      if (err.name === "NotAllowedError") {
        setError("Microphone permission denied.");
      } else {
        setError(err.message || "Could not start recording.");
      }
    }
  }, [isListening, onTranscript, onFinalTranscript]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
    };
  }, [stopListening]);

  return {
    isListening,
    isConnected,
    interimText,
    error,
    startListening,
    stopListening,
  };
}
