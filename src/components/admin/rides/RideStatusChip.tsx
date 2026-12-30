"use client";

import { RouteStatus } from "@db/generated/enums";

import { routeStatusLabels } from "@/utils/route-status";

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

type Tone =
  | "actionRequired"
  | "progress"
  | "requested"
  | "scheduled"
  | "complete"
  | "cancelled"
  | "missing";

function toneFor(status: RouteStatus): Tone {
  switch (status) {
    case RouteStatus.ActionRequiredByAdmin:
    case RouteStatus.ActionRequiredByStudent:
      return "actionRequired";
    case RouteStatus.Requested:
      return "requested";
    case RouteStatus.Scheduled:
      return "scheduled";
    case RouteStatus.EnRoute:
    case RouteStatus.Arrived:
    case RouteStatus.Pickedup:
      return "progress";
    case RouteStatus.Completed:
      return "complete";
    case RouteStatus.Missing:
      return "missing";
    case RouteStatus.CancelledByStudent:
    case RouteStatus.CancelledByAdmin:
      return "cancelled";
    default:
      return "cancelled";
  }
}

const styles = {
  chip: "inline-flex h-[2.6rem] items-center justify-center rounded-[10000rem] px-[1.2rem] py-0 font-paragraph text-(length:--text-desktop-small) leading-[1.6rem] font-normal whitespace-nowrap",
  actionRequired: "bg-[#ffa5a5] text-grey-text-strong",
  progress: "bg-[#99c0ff] text-grey-text-strong",
  requested: "bg-[#432c30] text-solid-bg-base",
  scheduled: "bg-status-yellow text-grey-text-strong",
  complete: "bg-status-green text-status-green-text",
  missing: "bg-status-pink text-grey-text-strong",
  cancelled: "bg-status-grey text-grey-text-strong",
};
