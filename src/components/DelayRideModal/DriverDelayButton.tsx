"use client";

import { getTotalDelayMinutes } from "@/utils/rideDelay";
import { useRef, useState } from "react";
import DelayRideModal from "./DelayRideModal";
import type { DriverRouteResponse } from "@/types/api";
import { RouteStatus } from "@db/generated/enums";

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
  const pending = useRef(false);
  const [error, setError] = useState<string>();
  const [updated, setUpdated] = useState<DriverRouteResponse | null>(null);
  const current = updated?.id === route.id ? updated : route;

  if (
    route.status !== RouteStatus.Scheduled &&
    route.status !== RouteStatus.EnRoute
  )
    return null;

  async function submit(minutes: number) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch("/api/routes/delay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId: route.id, delayMinutes: minutes }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Failed to update delay");
      setUpdated(data);
      onUpdated?.(data);
      setOpen(false);
    } catch (error) {
      setError(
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
          setUpdated(null);
          setError(undefined);
          setOpen(true);
        }}
      >
        Delay ride
      </button>
      <DelayRideModal
        open={open}
        onOpenChange={setOpen}
        role="Driver"
        currentDelayMinutes={getTotalDelayMinutes(current)}
        onConfirm={submit}
        confirming={busy}
        delayActionError={error}
      />
    </>
  );
}
