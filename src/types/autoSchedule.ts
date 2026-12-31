import type { ShiftSummary } from "@/types/shifts";
import { RouteStatus } from "@db/generated/enums";

export enum ScheduleResource {
  Driver = "driver",
  Vehicle = "vehicle",
}

export enum ScheduleRideKind {
  Existing = "existing",
  Proposed = "proposed",
  Unassigned = "unassigned",
}

export type Point = { latitude: number; longitude: number };

export type ScheduleShift = ShiftSummary & { start: number; end: number };

export type Ride = {
  id: string;
  studentName: string;
  accommodations: string[];
  needsWheelchair: boolean;
  start: number;
  // Busy-until time used for conflict checks only: dropoff + boarding. Without
  // a stored estimate the dropoff comes from the locations' distance.
  end: number;
  fitsTripWindow: boolean;
  tripWindowStart: number;
  tripWindowEnd: number;
  estimatedDropoff: number | null; // stored estimate only, never derived
  pickup: Point | null;
  dropoff: Point | null;
  pickupName: string;
  dropoffName: string;
  shift: ShiftSummary | null;
  changeRequest?: {
    status:
      | typeof RouteStatus.ActionRequiredByAdmin
      | typeof RouteStatus.ActionRequiredByStudent;
    local?: boolean;
    id: string | null;
    requested: Pick<
      Ride,
      | "start"
      | "end"
      | "tripWindowStart"
      | "tripWindowEnd"
      | "estimatedDropoff"
      | "pickupName"
      | "dropoffName"
    > | null;
  };
};

export type TimelineRide = Ride & {
  kind: ScheduleRideKind.Existing | ScheduleRideKind.Proposed;
};

export type AutoSchedulePlan = {
  date: string;
  solverStatus: string;
  drivers: {
    _id: string;
    name: string;
    shifts: ScheduleShift[];
    rides: TimelineRide[];
  }[];
  shifts: ScheduleShift[];
  assignments: { rideId: string; shiftId: string }[];
  unassignedChanges: Ride[];
  unassigned: (Ride & { reason: string })[];
  // Pre-existing bookings that already overlap; the solver never creates these.
  doubleBookings: {
    resource: ScheduleResource;
    name: string;
    rides: [Ride, Ride];
  }[];
  // Pre-existing bookings not fully inside any of their driver's shifts.
  offShiftBookings: {
    driverName: string;
    shifts: ScheduleShift[];
    ride: Ride;
  }[];
};

export type ScheduleAssignment = AutoSchedulePlan["assignments"][number];

export type ScheduleRide = Ride & {
  kind: ScheduleRideKind;
  driverName: string;
  reason: string;
  needsReview: boolean;
};

export type ScheduleApplyResponse = {
  results: {
    success: boolean;
    studentName: string;
    error?: string;
  }[];
};

export type ScheduleValidationResponse = {
  valid: boolean;
  error?: string;
  details?: string[];
};

export type TimeRequest = {
  ride: ScheduleRide;
  start: number;
  end: number;
  dropoff: number;
  valid: boolean;
};
