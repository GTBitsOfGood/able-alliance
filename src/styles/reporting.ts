import { RouteStatus } from "@db/generated/enums";
import { routeStatusLabels } from "@/utils/routeStatus";
import { outcomeByStatus } from "@/constants/reporting";

export const dashboardRideStatuses = [
  {
    label: "Ongoing",
    statuses: Object.values(RouteStatus).filter(
      (status) => outcomeByStatus[status] === "Open",
    ),
    color: "--color-brand-accent",
  },
  {
    label: routeStatusLabels.CancelledByStudent,
    statuses: [RouteStatus.CancelledByStudent],
    color: "--color-status-red-text",
  },
  {
    label: routeStatusLabels.CancelledByAdmin,
    statuses: [RouteStatus.CancelledByAdmin],
    color: "--color-grey-text-weak",
  },
  {
    label: routeStatusLabels.Missing,
    statuses: [RouteStatus.Missing],
    color: "--color-status-amber-text",
  },
  {
    label: routeStatusLabels.Completed,
    statuses: [RouteStatus.Completed],
    color: "--color-status-green-text",
  },
];
