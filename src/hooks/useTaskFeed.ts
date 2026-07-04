import { useEffect, useRef } from "react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "@/store/store";
import { wsConnected, wsEventReceived, reconcilePendingEvents } from "@/store/tasksSlice";
import type { WsEvent } from "@/types/task";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:4000/ws";

function isWsEvent(v: unknown): v is WsEvent {
  if (typeof v !== "object" || v === null) return false;
  const kind = (v as { kind?: unknown }).kind;
  return kind === "task.updated" || kind === "task.assigned" || kind === "annotation.created";
}

/**
 * Subscribes to the live task event stream.
 * - Reconnects with backoff on close/error (the mock never closes on its own,
 *   but the network can drop, or the dev server can restart).
 * - Events referencing tasks we haven't loaded yet are queued in the slice
 *   (pendingEvents) and reconciled whenever the entity list changes.
 */
export function useTaskFeed() {
  const dispatch = useDispatch<AppDispatch>();
  const attemptRef = useRef(0);
  const closedByUsRef = useRef(false);

  useEffect(() => {
    closedByUsRef.current = false;
    let socket: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;

    function connect() {
      socket = new WebSocket(WS_URL);

      socket.onopen = () => {
        attemptRef.current = 0;
        dispatch(wsConnected(true));
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        try {
          const parsed: unknown = JSON.parse(event.data);
          if (isWsEvent(parsed)) {
            dispatch(wsEventReceived(parsed));
            dispatch(reconcilePendingEvents());
          }
        } catch {
          // malformed frame; drop it rather than crash the socket handler
        }
      };

      socket.onclose = () => {
        dispatch(wsConnected(false));
        if (closedByUsRef.current) return;
        const attempt = attemptRef.current + 1;
        attemptRef.current = attempt;
        const backoff = Math.min(1000 * 2 ** attempt, 15000);
        retryTimer = setTimeout(connect, backoff);
      };

      socket.onerror = () => {
        socket?.close();
      };
    }

    connect();

    return () => {
      closedByUsRef.current = true;
      if (retryTimer) clearTimeout(retryTimer);
      socket?.close();
    };
  }, [dispatch]);
}
