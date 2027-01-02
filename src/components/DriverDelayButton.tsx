"use client";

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
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const pending = useRef(false);

  if (
    route.status !== RouteStatus.Scheduled &&
    route.status !== RouteStatus.EnRoute
  )
    return null;

  async function submit(minutes: number) {
    if (pending.current) return;
    pending.current = true;
    setErrorMessage(null);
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
      toast.success("Delay reported.");
      onUpdated?.(data);
      setOpen(false);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to update delay";
      setErrorMessage(message);
      toast.error(message);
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
        error={errorMessage}
      />
    </>
  );
}
