import type { RouteStatus } from "@db/generated/enums";
import { DashboardSection } from "@/types/reportingEnums";

export type DashboardDetailSection = Exclude<
  DashboardSection,
  DashboardSection.Overview
>;

export interface ActivityRow {
  id: string;
  name: string;
  detail?: string;
  total: number;
  statuses: Record<RouteStatus, number>;
  completed: number;
  open: number;
  cancelled: number;
  studentCancelled: number;
  noShows: number;
  delayed: number;
  delayMinutes: number;
  completedDays: number;
  completedParticipants: number;
}

export interface LocationRow {
  id: string;
  name: string;
  total: number;
  pickups: number;
  dropoffs: number;
  latitude?: number;
  longitude?: number;
}

export interface LocationPair {
  id: string;
  pickup: string;
  dropoff: string;
  count: number;
}

export type DashboardEntity = Pick<ActivityRow, "id" | "name" | "detail"> &
  Partial<Pick<LocationRow, "latitude" | "longitude">>;

export type DashboardBreakdown =
  | {
      section: Exclude<DashboardDetailSection, DashboardSection.Locations>;
      rows: ActivityRow[];
      total: number;
      unassigned: number;
    }
  | {
      section: DashboardSection.Locations;
      rows: LocationRow[];
      pairs: LocationPair[];
    };
