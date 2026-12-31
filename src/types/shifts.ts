import type { User, Vehicle } from "@db/generated/browser";

export type ShiftSummary = {
  id: string;
  driver: Pick<User, "id" | "firstName" | "lastName">;
  vehicle: Pick<Vehicle, "id" | "name" | "vehicleId" | "licensePlate">;
};

export type ShiftInput = {
  driverId: string;
  vehicleId: string;
  startsAt: string;
  endsAt: string;
};

export type CalendarShift = ShiftInput & {
  id: string;
  driver: ShiftSummary["driver"];
  vehicle: Pick<ShiftSummary["vehicle"], "id" | "name" | "vehicleId">;
  _count: { routes: number };
};

export type ShiftCoverageSummary = {
  missingDays: string[];
  emptyDays: string[];
  through: string;
};

export type ShiftPlanner = ShiftCoverageSummary & {
  shifts: CalendarShift[];
  previous: CalendarShift[];
  drivers: CalendarShift["driver"][];
  vehicles: CalendarShift["vehicle"][];
};
