"use client";

import { useSession } from "next-auth/react";
import { RouteStatus, UserType } from "@db/generated/enums";
import RideChat from "@/components/RideChat";
import RideStatusChip from "@/components/admin/rides/RideStatusChip";
import { useRideChat } from "@/hooks/useRideChat";

export default function AdminChatView({
  routeId,
  rideLabel,
  routeStatus,
  studentId,
  driverId,
  onClose,
  presentation = "inline",
  onActivity,
}: {
  routeId: string;
  rideLabel: string;
  routeStatus: RouteStatus;
  studentId: string;
  driverId: string | null;
  onClose: () => void;
  presentation?: "dialog" | "inline" | "panel";
  onActivity?: () => void;
}) {
  const { data: session } = useSession();
  const chat = useRideChat({ routeId, routeStatus, onActivity });

  return (
    <RideChat
      presentation={presentation}
      title={presentation === "inline" ? "Ride chat" : rideLabel}
      subtitle={presentation === "inline" ? rideLabel : undefined}
      headerAccessory={
        presentation !== "inline" ? (
          <RideStatusChip status={routeStatus} />
        ) : undefined
      }
      messages={chat.messages}
      failedMessages={chat.failedMessages}
      currentUserId={session?.user?.userId ?? ""}
      currentUserType={session?.user?.activeType ?? UserType.Admin}
      studentId={studentId}
      driverId={driverId}
      input={chat.input}
      onInputChange={chat.setInput}
      onSend={chat.sendMessage}
      onClose={onClose}
      connected={chat.connected}
      readOnly={chat.readOnly}
      loading={chat.loading}
      error={chat.error}
    />
  );
}
