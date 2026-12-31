"use client";

import { RouteStatus } from "@db/generated/enums";

import { routeStatusLabels } from "@/utils/route-status";

enum RideStatusTone {
  ActionRequired = "actionRequired",
  Progress = "progress",
  Requested = "requested",
  Scheduled = "scheduled",
  Complete = "complete",
  Cancelled = "cancelled",
  Missing = "missing",
}

/**
 * The status pill in the admin rides table. Requested and Scheduled come
 * straight from the design; the remaining statuses reuse the same palette.
 */
export default function RideStatusChip({ status }: { status: RouteStatus }) {
  const label = routeStatusLabels[status];

  return (
    <span className={`${styles.chip} ${styles[toneFor(status)]}`}>{label}</span>
  );
}

type Tone = RideStatusTone;

function toneFor(status: RouteStatus): Tone {
  switch (status) {
    case RouteStatus.ActionRequiredByAdmin:
    case RouteStatus.ActionRequiredByStudent:
      return RideStatusTone.ActionRequired;
    case RouteStatus.Requested:
      return RideStatusTone.Requested;
    case RouteStatus.Scheduled:
      return RideStatusTone.Scheduled;
    case RouteStatus.EnRoute:
    case RouteStatus.Arrived:
    case RouteStatus.Pickedup:
      return RideStatusTone.Progress;
    case RouteStatus.Completed:
      return RideStatusTone.Complete;
    case RouteStatus.Missing:
      return RideStatusTone.Missing;
    case RouteStatus.CancelledByStudent:
    case RouteStatus.CancelledByAdmin:
      return RideStatusTone.Cancelled;
    default:
      return RideStatusTone.Cancelled;
  }
}

const styles = {
  chip: "inline-flex h-[2.6rem] items-center justify-center rounded-[10000rem] px-[1.2rem] py-0 font-paragraph text-(length:--text-desktop-small) leading-[1.6rem] font-normal whitespace-nowrap",
  [RideStatusTone.ActionRequired]: "bg-[#ffa5a5] text-grey-text-strong",
  [RideStatusTone.Progress]: "bg-[#99c0ff] text-grey-text-strong",
  [RideStatusTone.Requested]: "bg-[#432c30] text-solid-bg-base",
  [RideStatusTone.Scheduled]: "bg-status-yellow text-grey-text-strong",
  [RideStatusTone.Complete]: "bg-status-green text-status-green-text",
  [RideStatusTone.Missing]: "bg-status-pink text-grey-text-strong",
  [RideStatusTone.Cancelled]: "bg-status-grey text-grey-text-strong",
};
