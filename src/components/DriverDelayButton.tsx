"use client";

import { useRealtime } from "@/components/RealtimeProvider";
import { toast } from "react-toast";
import { apiRequestJson } from "@/lib/apiClient";
import { getTotalDelayMinutes } from "@/utils/rideDelay";
import { useRef, useState } from "react";
import DelayRideModal from "./DelayRideModal";
import { type DriverRouteResponse } from "@/types/api";
import { RouteStatus, UserType } from "@db/generated/enums";

type Props = {
  route: DriverRouteResponse;
  className?: string;
  disabled?: boolean;
  onUpdated?: (route: DriverRouteResponse) => void;
};

export default function DriverDelayButton({
  route,
  className,
  disabled,
  onUpdated,
}: Props) {
  const { socket: notifications } = useRealtime();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  if (
    route.status !== RouteStatus.Scheduled &&
    route.status !== RouteStatus.EnRoute
  )
    return null;

  async function submit(minutes: number) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const data = await apiRequestJson<DriverRouteResponse>(
        "/api/routes/delay",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ routeId: route.id, delayMinutes: minutes }),
        },
      );
      if (!notifications?.connected) toast.success("Delay reported.");
      onUpdated?.(data);
      setOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update delay",
      );
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        className={className}
        disabled={disabled || busy}
        onClick={() => {
          setOpen(true);
        }}
      >
        Delay ride
      </button>
      <DelayRideModal
        open={open}
        onOpenChange={setOpen}
        role={UserType.Driver}
        currentDelayMinutes={getTotalDelayMinutes(route)}
        onConfirm={submit}
        confirming={busy}
      />
    </>
  );
}
