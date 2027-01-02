"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { toast } from "react-toast";
import type { Socket } from "socket.io-client";
import { apiRequestJson } from "@/lib/apiClient";
import { useRealtime } from "@/components/RealtimeProvider";
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { isChatClosed } from "@db/chatPolicy";
import type { RouteStatus } from "@db/generated/enums";
import type { ChatMessageResponse } from "@/types/api";
import { mergeChatMessages } from "@/utils/chat";

type Coordinates = { latitude: number; longitude: number };

export function useRideChat({
  routeId,
  routeStatus,
  enabled = true,
  onActivity,
  onLocation,
}: {
  routeId: string;
  routeStatus?: RouteStatus;
  enabled?: boolean;
  onActivity?: () => void;
  onLocation?: (location: Coordinates) => void;
}) {
  const { status } = useSession();
  const { identity, createRideSocket } = useRealtime();
  const key = `${identity}:${routeId}`;
  const socketRef = useRef<Socket | null>(null);
  const socketEnabled = enabled && !!routeStatus && !isChatClosed(routeStatus);
  const [connection, setConnection] = useState({
    key: "",
    connected: false,
    closed: false,
    error: null as string | null,
  });
  const [timeline, setTimeline] = useState<{
    key: string;
    messages: ChatMessageResponse[];
  }>({ key: "", messages: [] });
  const [draft, setDraft] = useState({ key: "", text: "" });
  const [failures, setFailures] = useState<
    { key: string; text: string; id: number }[]
  >([]);
  const nextFailureId = useRef(0);
  const [history, setHistory] = useState({
    key: "",
    loading: true,
    error: null as string | null,
  });
  const [revision, setRevision] = useState(0);
  const refreshHistory = useCallback(() => {
    setRevision((current) => current + 1);
  }, []);
  const callbacks = useRef({ onActivity, onLocation });
  useEffect(() => {
    callbacks.current = { onActivity, onLocation };
  }, [onActivity, onLocation]);

  useEffect(() => {
    if (!socketEnabled || !routeId) return;
    const socket = createRideSocket(routeId);
    if (!socket) return;
    socketRef.current = socket;

    const update = (
      connected: boolean,
      error: string | null = null,
      closed = false,
    ) => {
      setConnection({ key, connected, error, closed });
    };
    const merge = (incoming: ChatMessageResponse[]) => {
      setTimeline((current) => ({
        key,
        messages: mergeChatMessages(
          current.key === key ? current.messages : [],
          incoming.filter((message) => message.routeId === routeId),
        ),
      }));
    };

    socket.on("connect", () => update(true));
    socket.on("disconnect", () => update(false));
    socket.on("connect_error", () =>
      update(false, "Connection issue — retrying…"),
    );
    const failed = () =>
      update(false, "Could not connect to chat. Please refresh the page.");
    socket.io.on("reconnect_failed", failed);
    socket.on("routeClosed", () => {
      socket.disconnect();
      update(false, "This ride has ended. The chat is now read-only.", true);
    });
    socket.on("chatHistory", (messages: ChatMessageResponse[]) => {
      merge(messages);
      setRevision((current) => current + 1);
    });
    socket.on("receiveChatMessage", (message: ChatMessageResponse) => {
      if (message.routeId !== routeId) return;
      merge([message]);
      callbacks.current.onActivity?.();
    });
    socket.on("broadcastLocation", (location: Coordinates) =>
      callbacks.current.onLocation?.(location),
    );
    socket.on("chatError", (message: string, text?: string) => {
      toast.error(message);
      if (!text) return;

      const failure = { key, text, id: nextFailureId.current++ };
      setFailures((current) => [...current, failure]);
    });

    // Attach listeners before connecting so the initial history is not missed.
    socket.connect();

    return () => {
      socket.removeAllListeners();
      socket.io.off("reconnect_failed", failed);
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [routeId, socketEnabled, key, createRideSocket]);

  const connected =
    socketEnabled && connection.key === key && connection.connected;
  const closed = connection.key === key && connection.closed;
  const connectionError = connection.key === key ? connection.error : null;

  useRouteUpdates(() => setRevision((current) => current + 1), { routeId });

  useEffect(() => {
    if (!routeId || !routeStatus || status !== "authenticated") return;
    const controller = new AbortController();
    // The previous transcript remains visible during a background refresh.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHistory({ key, loading: true, error: null });
    void apiRequestJson<ChatMessageResponse[]>(
      `/api/routes/${encodeURIComponent(routeId)}/messages`,
      { signal: controller.signal },
    )
      .then((messages) => {
        if (controller.signal.aborted) return;
        setTimeline((current) => ({
          key,
          messages: mergeChatMessages(
            current.key === key ? current.messages : [],
            messages,
          ),
        }));
        setHistory({ key, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setHistory({
            key,
            loading: false,
            error:
              error instanceof Error
                ? error.message
                : "Unable to load ride chat history.",
          });
      });
    return () => controller.abort();
  }, [routeId, routeStatus, status, key, revision, closed]);

  const input = draft.key === key ? draft.text : "";
  const readOnly = !!routeStatus && (isChatClosed(routeStatus) || closed);
  const sendMessage = (text = input, retryId?: number) => {
    const socket = socketRef.current;
    if (!text.trim() || !connected || !socket?.connected || readOnly) return;

    socket.emit("sendChatMessage", text.trim());
    if (retryId === undefined) setDraft({ key, text: "" });
    else
      setFailures((current) => current.filter((entry) => entry.id !== retryId));
  };

  return {
    socketRef,
    refreshHistory,
    connected,
    closed,
    messages: timeline.key === key ? timeline.messages : [],
    input,
    setInput: (text: string) => setDraft({ key, text }),
    sendMessage: () => sendMessage(),
    failedMessages: failures
      .filter((entry) => entry.key === key)
      .map(({ id, text }) => ({
        id,
        text,
        retry: () => sendMessage(text, id),
      })),
    readOnly,
    loading: history.key !== key || history.loading,
    error: (history.key === key ? history.error : null) ?? connectionError,
  };
}
