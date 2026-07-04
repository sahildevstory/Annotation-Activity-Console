import { useEffect, useRef, useState } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? "http://localhost:4000";

interface SummaryState {
  text: string;
  isStreaming: boolean;
  error: string | null;
  done: boolean;
}

/**
 * Consumes the SSE-style streaming summary endpoint via fetch + ReadableStream
 * (not EventSource, so we get an AbortController and can cancel mid-stream
 * when the user switches tasks).
 */
export function useTaskSummary(taskId: string | null): SummaryState {
  const [state, setState] = useState<SummaryState>({ text: "", isStreaming: false, error: null, done: false });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    // Switching tasks (or deselecting): cancel any in-flight stream.
    abortRef.current?.abort();

    if (!taskId) {
      setState({ text: "", isStreaming: false, error: null, done: false });
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setState({ text: "", isStreaming: true, error: null, done: false });

    async function run() {
      try {
        const res = await fetch(`${API_BASE}/api/tasks/${taskId}/summary`, { signal: controller.signal });
        if (!res.ok || !res.body) throw new Error(`Summary stream failed (status ${res.status})`);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // SSE frames are separated by a blank line; each frame is "data: <json-string>"
          const frames = buffer.split("\n\n");
          buffer = frames.pop() ?? "";

          for (const frame of frames) {
            const line = frame.trim();
            if (!line.startsWith("data:")) continue;
            const raw = line.slice(5).trim();
            if (raw === "end") continue;
            try {
              const chunk: string = JSON.parse(raw);
              setState((prev) => ({ ...prev, text: prev.text + chunk }));
            } catch {
              // ignore malformed frame
            }
          }
        }

        setState((prev) => ({ ...prev, isStreaming: false, done: true }));
      } catch (err) {
        if (controller.signal.aborted) return; // expected on task switch/unmount
        setState((prev) => ({
          ...prev,
          isStreaming: false,
          error: err instanceof Error ? err.message : "Unknown streaming error",
        }));
      }
    }

    run();

    return () => controller.abort();
  }, [taskId]);

  return state;
}
