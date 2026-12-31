import { RouteStatus } from "@db/generated/enums";

export function getStudentStatusChipClass(
  status: RouteStatus,
  delayed = false,
): string {
  if (delayed) {
    return "bg-status-yellow text-grey-text-strong";
  }
  switch (status) {
    case RouteStatus.Scheduled:
      return "bg-status-yellow text-grey-text-strong";
    case RouteStatus.ActionRequiredByStudent:
    case RouteStatus.ActionRequiredByAdmin:
      return "bg-status-pink text-grey-text-strong";
    case RouteStatus.Requested:
      return "bg-[#432c30] text-white";
    case RouteStatus.EnRoute:
    case RouteStatus.Arrived:
    case RouteStatus.Pickedup:
      return "bg-status-yellow text-grey-text-strong";
    case RouteStatus.Completed:
      return "bg-[#70cd87] text-grey-text-strong";
    case RouteStatus.CancelledByStudent:
    case RouteStatus.CancelledByAdmin:
    case RouteStatus.Missing:
      return "bg-status-pink text-grey-text-strong";
    default:
      return "bg-[#e0e0e0] text-grey-text-strong";
  }
}
