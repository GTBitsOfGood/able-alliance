"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSession } from "next-auth/react";
import { io, type Socket } from "socket.io-client";
import { ToastContainer, toast } from "react-toast";
import { REALTIME_CONNECTION_OPTIONS } from "@/constants/realtime";
import type { ToastNotification } from "@/types/notifications";

type RealtimeContextValue = {
  socket: Socket | null;
  identity: string;
  createRideSocket: (routeId: string) => Socket | null;
};

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error("RealtimeProvider is required");
  return context;
}

export default function RealtimeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session } = useSession();
  const token = session?.user?.accessToken;
  const activeType = session?.user?.activeType;
  const userId = session?.user?.userId;
  const wsUrl = process.env.NEXT_PUBLIC_WS_URL;
  const identity = `${userId}:${activeType}:${token}`;
  const [connection, setConnection] = useState<{
    socket: Socket;
    identity: string;
  } | null>(null);

  const createRideSocket = useCallback(
    (routeId: string) => {
      if (!token || !activeType || !wsUrl) return null;
      return io(wsUrl, {
        ...REALTIME_CONNECTION_OPTIONS,
        // Closing a ride force-disconnects its transport on the server.
        // Keep that transport independent of the notification connection.
        forceNew: true,
        autoConnect: false,
        auth: { token, routeId },
      });
    },
    [token, activeType, wsUrl],
  );

  useEffect(() => {
    if (!token || !activeType || !wsUrl) return;
    const socket = io(`${wsUrl}/notifications`, {
      ...REALTIME_CONNECTION_OPTIONS,
      auth: { token },
    });
    const notify = ({
      type,
      message,
      activeType: recipientType,
    }: ToastNotification) => {
      if (recipientType === activeType) toast[type](message);
    };
    socket.on("notification", notify);

    // Publish the connection so consumers can attach their own listeners.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setConnection({ socket, identity });
    return () => {
      socket.off("notification", notify);
      socket.disconnect();
      toast.hideAll();
    };
  }, [token, activeType, wsUrl, identity]);

  const socket = connection?.identity === identity ? connection.socket : null;
  const value = useMemo(
    () => ({ socket, identity, createRideSocket }),
    [socket, identity, createRideSocket],
  );
  return (
    <RealtimeContext.Provider value={value}>
      <ToastContainer position="top-right" />
      {children}
    </RealtimeContext.Provider>
  );
}
