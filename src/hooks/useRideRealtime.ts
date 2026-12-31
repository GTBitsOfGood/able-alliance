"use client";

import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { useRealtime } from "@/components/RealtimeProvider";

// Consumers attach domain listeners before connect(), so initial history is never missed.
export function useRideRealtime(
  routeId: string,
  enabled: boolean,
  subscribe: (socket: Socket) => void,
) {
  const { identity, createRideSocket } = useRealtime();
  const socketRef = useRef<Socket | null>(null);
  const subscribeRef = useRef(subscribe);
  const [state, setState] = useState({
    key: "",
    connected: false,
    closed: false,
    error: null as string | null,
  });
  const key = `${identity}:${routeId}`;

  useEffect(() => {
    subscribeRef.current = subscribe;
  }, [subscribe]);

  useEffect(() => {
    if (!enabled || !routeId) return;
    const socket = createRideSocket(routeId);
    if (!socket) return;
    socketRef.current = socket;
    const update = (
      connected: boolean,
      error: string | null = null,
      closed = false,
    ) => {
      setState({ key, connected, error, closed });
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
    subscribeRef.current(socket);
    socket.connect();

    return () => {
      socket.removeAllListeners();
      socket.io.off("reconnect_failed", failed);
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [routeId, enabled, key, createRideSocket]);

  return {
    socketRef,
    connected: enabled && state.key === key && state.connected,
    closed: state.key === key && state.closed,
    error: state.key === key ? state.error : null,
  };
}
