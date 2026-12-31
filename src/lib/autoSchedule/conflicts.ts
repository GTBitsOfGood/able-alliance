import {
  formatMinutes,
  isPickupInServiceHours,
  SERVICE_HOURS_LABEL,
} from "@/utils/rideTiming";
import {
  TRIP_WINDOW_ERROR,
  areRidesCompatible,
  shiftsCoverRide,
} from "@/utils/rideScheduling";
import type { AutoSchedulePlan, Ride } from "@/types/autoSchedule";
import type { DayData } from "./loadDay";

export type Assignment = AutoSchedulePlan["assignments"][number];

type AssignmentContext = DayData & {
  candidates: { ride: number; shift: number }[];
  busyByDriver: Map<string, Ride[]>;
  busyByVehicle: Map<string, Ride[]>;
};

export class AutoScheduleConflictError extends Error {
  constructor(
    message: string,
    public details: string[] = [],
  ) {
    super(message);
  }
}

export function indexBusy(busy: Ride[]) {
  const byDriver = new Map<string, Ride[]>();
  const byVehicle = new Map<string, Ride[]>();
  for (const r of busy) {
    if (!r.shift) continue;
    const { driver, vehicle } = r.shift;
    byDriver.set(driver.id, [...(byDriver.get(driver.id) ?? []), r]);
    byVehicle.set(vehicle.id, [...(byVehicle.get(vehicle.id) ?? []), r]);
  }

  return { byDriver, byVehicle };
}

/** Overlap and accessibility problems with booking `ride` on a driver and vehicle. */
export function bookingProblems(
  ride: Ride,
  shift: DayData["shifts"][number],
  busyByDriver: Map<string, Ride[]>,
  busyByVehicle: Map<string, Ride[]>,
): string[] {
  const { driver, vehicle } = shift;
  const problems: string[] = [];
  if (!ride.fitsTripWindow) problems.push(TRIP_WINDOW_ERROR);
  const driverClash = (busyByDriver.get(driver.id) ?? []).find(
    (b) => b.id !== ride.id && !areRidesCompatible(b, ride),
  );

  if (driverClash) {
    problems.push(
      `${driver.firstName} ${driver.lastName} is already driving ${driverClash.studentName} at ${formatMinutes(driverClash.start)}.`,
    );
  }

  if (ride.needsWheelchair && !vehicle.ramp) {
    problems.push(`Vehicle ${vehicle.name} does not have a ramp.`);
  }

  const vehicleClash = (busyByVehicle.get(vehicle.id) ?? []).find(
    (b) => b.id !== ride.id && !areRidesCompatible(b, ride),
  );

  if (vehicleClash) {
    problems.push(
      `Vehicle ${vehicle.name} is already in use for ${vehicleClash.studentName} at ${formatMinutes(vehicleClash.start)}.`,
    );
  }

  return problems;
}

/** Explains, in admin-facing terms, why a submitted assignment is not allowed. */
function diagnoseAssignment(
  assignment: Assignment,
  context: AssignmentContext,
): string[] {
  const rideIndex = context.requested.findIndex(
    (ride) => ride.id === assignment.rideId,
  );
  if (rideIndex === -1) {
    const booked = context.busy.find((ride) => ride.id === assignment.rideId);
    return [
      booked
        ? `${booked.studentName} (${formatMinutes(booked.start)}) is already booked.`
        : `Ride ${assignment.rideId} is no longer requested on this day; it may have been cancelled or moved.`,
    ];
  }

  const ride = context.requested[rideIndex];
  const shiftIndex = context.shifts.findIndex(
    (shift) => shift.id === assignment.shiftId,
  );
  if (
    context.candidates.some(
      (candidate) =>
        candidate.ride === rideIndex && candidate.shift === shiftIndex,
    )
  )
    return [];

  const who = `${ride.studentName} (${formatMinutes(ride.start)})`;
  const shift = context.shifts[shiftIndex];
  if (!shift)
    return [
      `${who}: the selected shift no longer exists or its driver or vehicle is inactive.`,
    ];

  const problems: string[] = [];
  if (!isPickupInServiceHours(ride.start))
    problems.push(
      `${who}: pickup is outside service hours (${SERVICE_HOURS_LABEL}).`,
    );
  if (!shiftsCoverRide([shift], ride))
    problems.push(
      `${who}: the selected shift does not cover the whole ride (${formatMinutes(shift.start)}–${formatMinutes(shift.end)}).`,
    );
  problems.push(
    ...bookingProblems(
      ride,
      shift,
      context.busyByDriver,
      context.busyByVehicle,
    ).map((problem) => `${who}: ${problem}`),
  );
  return problems.length
    ? problems
    : [`${who}: assignment is no longer valid.`];
}

/** Reject stale or conflicting submitted assignments before solving or booking. */
export function validateAssignments(
  fixed: Assignment[],
  context: AssignmentContext,
) {
  const { requested, shifts, candidates } = context;
  const problems = fixed.flatMap((f) => diagnoseAssignment(f, context));

  if (problems.length) {
    throw new AutoScheduleConflictError(
      `${problems.length} proposed ${problems.length === 1 ? "assignment is" : "assignments are"} no longer valid. Regenerate the schedule.`,
      problems,
    );
  }

  const clashes: string[] = [];
  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const [firstCandidate, secondCandidate] = [candidates[i], candidates[j]];
      const [firstRide, secondRide] = [
        requested[firstCandidate.ride],
        requested[secondCandidate.ride],
      ];

      if (areRidesCompatible(firstRide, secondRide)) {
        continue;
      }

      if (
        shifts[firstCandidate.shift].driver.id ===
        shifts[secondCandidate.shift].driver.id
      ) {
        clashes.push(
          `${firstRide.studentName} (${formatMinutes(firstRide.start)}) and ${secondRide.studentName} (${formatMinutes(secondRide.start)}) would both be driven by ${shifts[firstCandidate.shift].driver.firstName} ${shifts[firstCandidate.shift].driver.lastName}`,
        );
      }

      if (
        shifts[firstCandidate.shift].vehicle.id ===
        shifts[secondCandidate.shift].vehicle.id
      ) {
        clashes.push(
          `${firstRide.studentName} (${formatMinutes(firstRide.start)}) and ${secondRide.studentName} (${formatMinutes(secondRide.start)}) would both use vehicle ${shifts[firstCandidate.shift].vehicle.name}`,
        );
      }
    }
  }

  if (clashes.length) {
    throw new AutoScheduleConflictError(
      "Proposed assignments overlap each other. Regenerate the schedule.",
      clashes,
    );
  }
}
