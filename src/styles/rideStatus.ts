import { RouteStatus } from "@db/generated/enums";

// These palettes intentionally preserve the existing colors in each view.
// A status can have a different emphasis on a student card, driver card, or profile.

export const studentRideStatusPalette = {
  [RouteStatus.Scheduled]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.ActionRequiredByStudent]: "bg-status-pink text-grey-text-strong",
  [RouteStatus.ActionRequiredByAdmin]: "bg-status-pink text-grey-text-strong",
  [RouteStatus.Requested]: "bg-[#432c30] text-white",
  [RouteStatus.EnRoute]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.Arrived]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.Pickedup]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.Completed]: "bg-[#70cd87] text-grey-text-strong",
  [RouteStatus.CancelledByStudent]: "bg-status-pink text-grey-text-strong",
  [RouteStatus.CancelledByAdmin]: "bg-status-pink text-grey-text-strong",
  [RouteStatus.Missing]: "bg-status-pink text-grey-text-strong",
  delayed: "bg-status-yellow text-grey-text-strong",
  fallback: "bg-[#e0e0e0] text-grey-text-strong",
};

export const driverRideStatusPalette = {
  [RouteStatus.Completed]: "bg-[#70cd87] text-grey-text-strong",
  [RouteStatus.CancelledByStudent]: "bg-status-pink text-grey-text-strong",
  [RouteStatus.CancelledByAdmin]: "bg-status-pink text-grey-text-strong",
  [RouteStatus.Missing]: "bg-status-pink text-grey-text-strong",
  [RouteStatus.EnRoute]: "bg-[#70cd87] text-grey-text-strong",
  [RouteStatus.Arrived]: "bg-[#70cd87] text-grey-text-strong",
  [RouteStatus.Pickedup]: "bg-[#70cd87] text-grey-text-strong",
  [RouteStatus.Requested]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.Scheduled]: "bg-[#e4e4e4] text-grey-text-strong",
  [RouteStatus.ActionRequiredByAdmin]: "bg-[#e4e4e4] text-grey-text-strong",
  [RouteStatus.ActionRequiredByStudent]: "bg-[#e4e4e4] text-grey-text-strong",
  delayed: "bg-status-yellow text-grey-text-strong",
  fallback: "bg-[#e4e4e4] text-grey-text-strong",
};

export const profileRideStatusPalette = {
  [RouteStatus.Scheduled]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.EnRoute]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.Arrived]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.Pickedup]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.Completed]: "bg-status-green text-status-green-text",
  [RouteStatus.Requested]: "bg-admin-bg text-grey-text-strong",
  [RouteStatus.CancelledByStudent]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.CancelledByAdmin]: "bg-status-yellow text-grey-text-strong",
  [RouteStatus.Missing]: "bg-status-pink text-grey-text-strong",
  [RouteStatus.ActionRequiredByAdmin]: "bg-status-grey text-grey-text-strong",
  [RouteStatus.ActionRequiredByStudent]: "bg-status-grey text-grey-text-strong",
  delayed: "bg-status-yellow text-grey-text-strong",
  fallback: "bg-status-grey text-grey-text-strong",
};

export enum RideStatusTone {
  ActionRequired = "actionRequired",
  Progress = "progress",
  Requested = "requested",
  Scheduled = "scheduled",
  Complete = "complete",
  Cancelled = "cancelled",
  Missing = "missing",
}

export const adminRideStatusPalette = {
  [RideStatusTone.ActionRequired]: "bg-[#ffa5a5] text-grey-text-strong",
  [RideStatusTone.Progress]: "bg-[#99c0ff] text-grey-text-strong",
  [RideStatusTone.Requested]: "bg-[#432c30] text-solid-bg-base",
  [RideStatusTone.Scheduled]: "bg-status-yellow text-grey-text-strong",
  [RideStatusTone.Complete]: "bg-status-green text-status-green-text",
  [RideStatusTone.Missing]: "bg-status-pink text-grey-text-strong",
  [RideStatusTone.Cancelled]: "bg-status-grey text-grey-text-strong",
};

export function getStudentStatusChipClass(
  status: RouteStatus,
  delayed = false,
): string {
  return delayed
    ? studentRideStatusPalette.delayed
    : (studentRideStatusPalette[status] ?? studentRideStatusPalette.fallback);
}

export function getDriverStatusChipClasses(
  status: RouteStatus,
  delayed = false,
) {
  return delayed
    ? driverRideStatusPalette.delayed
    : (driverRideStatusPalette[status] ?? driverRideStatusPalette.fallback);
}

export function getProfileStatusChipClass(
  status: RouteStatus,
  delayed = false,
): string {
  return delayed
    ? profileRideStatusPalette.delayed
    : (profileRideStatusPalette[status] ?? profileRideStatusPalette.fallback);
}
