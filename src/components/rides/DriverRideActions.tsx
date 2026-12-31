"use client";

import { RouteStatus } from "@db/generated/enums";
import {
  getDriverRideAction,
  driverNoShowAction,
  type DriverRideAction,
} from "@/utils/route-status";

/** Shared by the ride list and detail page so action labels and colors match. */
export default function DriverRideActions({
  status,
  onAction,
  busy = false,
  missingBusy = false,
}: {
  status: RouteStatus;
  onAction?: (action: DriverRideAction) => void;
  busy?: boolean;
  missingBusy?: boolean;
}) {
  const action = getDriverRideAction(status);
  if (!action) return null;
  const disabled = !onAction || busy || missingBusy;
  return (
    <div className="flex w-full min-w-0 flex-wrap gap-[1.6rem]">
      <button
        type="button"
        className={`${styles.button ?? ""} ${
          action.endpoint === "start"
            ? "border border-grey-stroke-weak font-semibold text-grey-text-strong enabled:hover:bg-grey-fill-weak"
            : "border border-status-green-stroke-strong text-status-green-text enabled:hover:bg-status-green-fill"
        }`}
        disabled={disabled}
        onClick={() => onAction?.(action)}
      >
        {busy ? action.busyLabel : action.label}
      </button>
      {status === RouteStatus.Arrived && (
        <button
          type="button"
          className={`${styles.button} border border-status-red-stroke-strong text-status-red-text enabled:hover:bg-status-red-fill`}
          disabled={disabled}
          onClick={() => onAction?.(driverNoShowAction)}
        >
          {missingBusy
            ? driverNoShowAction.busyLabel
            : driverNoShowAction.label}
        </button>
      )}
    </div>
  );
}

const styles = {
  button: `box-border flex min-h-20 w-full min-w-0 flex-[1_1_20rem] cursor-pointer items-center justify-center
      rounded-[0.4rem] bg-transparent p-[1.2rem] font-paragraph text-[1.8rem] leading-[2.4rem] font-normal
      wrap-anywhere whitespace-normal [transition:background_0.15s]
      focus-visible:[outline:0.2rem_solid_currentColor] focus-visible:outline-offset-2
      disabled:cursor-not-allowed disabled:opacity-45`,
};
