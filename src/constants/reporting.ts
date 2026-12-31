import {
  addMonths,
  addWeeks,
  addYears,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from "date-fns";
import { RouteStatus } from "@db/generated/enums";
import { DashboardSection, ReportingPeriod } from "@/types/reportingEnums";
import { routeStatusLabels } from "@/utils/routeStatus";
import { SERVICE_END_MINUTES, SERVICE_START_MINUTES } from "@/utils/rideTiming";

export const PICKUP_INTERVAL_MINUTES = 15;
const FIRST_SERVICE_HOUR = Math.floor(SERVICE_START_MINUTES / 60);
const LAST_SERVICE_HOUR = Math.floor(SERVICE_END_MINUTES / 60);

export const pickupDemandHours = Array.from(
  { length: LAST_SERVICE_HOUR - FIRST_SERVICE_HOUR + 1 },
  (_, index) => (FIRST_SERVICE_HOUR + index) * 60,
);

export const reportingPeriods = {
  [ReportingPeriod.Weekly]: {
    label: "Weekly",
    start: startOfWeek,
    shift: addWeeks,
  },
  [ReportingPeriod.Monthly]: {
    label: "Monthly",
    start: startOfMonth,
    shift: addMonths,
  },
  [ReportingPeriod.Yearly]: {
    label: "Yearly",
    start: startOfYear,
    shift: addYears,
  },
} as const;

export const dashboardSections = {
  [DashboardSection.Overview]: "Overview",
  [DashboardSection.Students]: "Students",
  [DashboardSection.Drivers]: "Drivers",
  [DashboardSection.Vehicles]: "Vehicles",
  [DashboardSection.Locations]: "Locations",
} as const;

export const outcomeByStatus = {
  [RouteStatus.Completed]: "Completed",
  [RouteStatus.CancelledByStudent]: "Cancelled",
  [RouteStatus.CancelledByAdmin]: "Cancelled",
  [RouteStatus.Missing]: "No-show",
  [RouteStatus.Requested]: "Open",
  [RouteStatus.ActionRequiredByAdmin]: "Open",
  [RouteStatus.ActionRequiredByStudent]: "Open",
  [RouteStatus.Scheduled]: "Open",
  [RouteStatus.EnRoute]: "Open",
  [RouteStatus.Arrived]: "Open",
  [RouteStatus.Pickedup]: "Open",
} as const satisfies Record<RouteStatus, string>;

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

export const activityOutcomeKeys = {
  Completed: "completed",
  Open: "open",
  Cancelled: "cancelled",
  "No-show": "noShows",
} as const;
