import type loadHighs from "highs";
import {
  isPickupInServiceHours,
  SERVICE_HOURS_LABEL,
} from "@/utils/rideTiming";
import {
  TRIP_WINDOW_ERROR,
  areRidesCompatible,
  shiftsCoverRide,
} from "@/utils/rideScheduling";
import type { DayData } from "./loadDay";
import {
  type Assignment,
  AutoScheduleConflictError,
  indexBusy,
  validateAssignments,
} from "./conflicts";

type AssignmentCandidate = {
  name: string;
  ride: number;
  shift: number;
};

let highsPromise: ReturnType<typeof loadHighs> | null = null;

function getHighs() {
  highsPromise ??= import("highs").then((m) => m.default());

  return highsPromise;
}

/**
 * Build and solve one binary variable per feasible ride and shift.
 * Fixed assignments restrict the model to exactly those assignments, making
 * the same model a feasibility check for draft edits and booking.
 */
export async function solveDay(data: DayData, fixed?: Assignment[]) {
  const { shifts, requested, busy } = data;
  const fixedKeys = fixed
    ? new Set(fixed.map((f) => `${f.rideId}|${f.shiftId}`))
    : null;

  const { byDriver: busyByDriver, byVehicle: busyByVehicle } = indexBusy(busy);
  const candidates: AssignmentCandidate[] = [];
  const reasons = new Map<string, string>();

  requested.forEach((ride, rideIndex) => {
    const onShift = shifts
      .map((shift, shiftIndex) => ({ shift, shiftIndex }))
      .filter(({ shift }) => shiftsCoverRide([shift], ride));
    const freeDrivers = onShift.filter(({ shift }) =>
      (busyByDriver.get(shift.driver.id) ?? []).every((booked) =>
        areRidesCompatible(booked, ride),
      ),
    );
    const suitableVehicles = freeDrivers.filter(
      ({ shift }) => !ride.needsWheelchair || shift.vehicle.ramp,
    );
    const freeShifts = suitableVehicles.filter(({ shift }) =>
      (busyByVehicle.get(shift.vehicle.id) ?? []).every((booked) =>
        areRidesCompatible(booked, ride),
      ),
    );

    if (!isPickupInServiceHours(ride.start)) {
      reasons.set(
        ride.id,
        `Pickup is outside service hours (${SERVICE_HOURS_LABEL})`,
      );

      return;
    }

    if (!ride.fitsTripWindow) {
      reasons.set(ride.id, TRIP_WINDOW_ERROR);
      return;
    }

    if (!onShift.length) {
      reasons.set(ride.id, "No driver is on shift for the whole ride");
    } else if (!freeDrivers.length) {
      reasons.set(ride.id, "Every on-shift driver already has a ride then");
    } else if (!suitableVehicles.length) {
      reasons.set(
        ride.id,
        "No available shift has a suitable vehicle for this ride",
      );
    } else if (!freeShifts.length) {
      reasons.set(ride.id, "Every suitable vehicle is already in use then");
    } else {
      reasons.set(
        ride.id,
        "Overlaps other rides; not enough drivers or vehicles for all of them",
      );
    }

    for (const { shift, shiftIndex } of freeShifts) {
      if (fixedKeys && !fixedKeys.has(`${ride.id}|${shift.id}`)) continue;
      candidates.push({
        name: `x_${rideIndex}_${shiftIndex}`,
        ride: rideIndex,
        shift: shiftIndex,
      });
    }
  });

  if (fixed) {
    validateAssignments(fixed, {
      ...data,
      candidates,
      busyByDriver,
      busyByVehicle,
    });
  }

  const objective: string[] = [];
  const constraints: string[] = [];
  const byRideDriver = new Map<string, string[]>();
  const byRideVehicle = new Map<string, string[]>();
  const appendVariableName = (
    index: Map<string, string[]>,
    key: string,
    name: string,
  ) => {
    index.set(key, [...(index.get(key) ?? []), name]);
  };

  for (const candidate of candidates) {
    objective.push(`+ ${candidate.name}`);
    appendVariableName(
      byRideDriver,
      `${candidate.ride}|${shifts[candidate.shift].driver.id}`,
      candidate.name,
    );
    appendVariableName(
      byRideVehicle,
      `${candidate.ride}|${shifts[candidate.shift].vehicle.id}`,
      candidate.name,
    );
  }

  // Each ride gets at most one shift (exactly one when validating).
  requested.forEach((_, rideIndex) => {
    const names = candidates
      .filter((candidate) => candidate.ride === rideIndex)
      .map((candidate) => candidate.name);

    if (names.length) {
      constraints.push(`${names.join(" + ")} ${fixed ? "=" : "<="} 1`);
    }
  });

  const driverIds = new Set(shifts.map((shift) => shift.driver.id));
  const vehicleIds = new Set(shifts.map((shift) => shift.vehicle.id));

  // No driver or vehicle takes two rides that overlap once turnaround is added.
  for (let i = 0; i < requested.length; i++) {
    for (let j = i + 1; j < requested.length; j++) {
      if (areRidesCompatible(requested[i], requested[j])) {
        continue;
      }

      driverIds.forEach((driverId) => {
        const names = [
          ...(byRideDriver.get(`${i}|${driverId}`) ?? []),
          ...(byRideDriver.get(`${j}|${driverId}`) ?? []),
        ];

        if (names.length > 1) {
          constraints.push(`${names.join(" + ")} <= 1`);
        }
      });
      vehicleIds.forEach((vehicleId) => {
        const names = [
          ...(byRideVehicle.get(`${i}|${vehicleId}`) ?? []),
          ...(byRideVehicle.get(`${j}|${vehicleId}`) ?? []),
        ];

        if (names.length > 1) {
          constraints.push(`${names.join(" + ")} <= 1`);
        }
      });
    }
  }

  let solverStatus = "Empty";
  const chosen = new Set<string>();

  if (candidates.length) {
    // One term per line keeps rows under the LP reader's line-length limit.
    const lp = [
      "Maximize",
      ` obj: ${objective.join("\n ")}`,
      "Subject To",
      ...constraints.map((c, k) => ` c${k}: ${c.split(" + ").join("\n + ")}`),
      "Binary",
      ...candidates.map((candidate) => ` ${candidate.name}`),
      "End",
    ].join("\n");
    const result = (await getHighs()).solve(lp, {
      output_flag: false,
      time_limit: 20,
    });
    solverStatus = result.Status;
    if (fixed && result.Status !== "Optimal") {
      throw new AutoScheduleConflictError(
        `The solver could not confirm these assignments (status: ${result.Status}). Regenerate the schedule.`,
      );
    }

    for (const candidate of candidates) {
      const col = result.Columns[candidate.name];

      if (col && "Primal" in col && col.Primal > 0.5) {
        chosen.add(candidate.name);
      }
    }
  }

  const assignments = candidates
    .filter((candidate) => chosen.has(candidate.name))
    .map((candidate) => ({
      rideId: requested[candidate.ride].id,
      shiftId: shifts[candidate.shift].id,
    }));

  return { assignments, reasons, solverStatus };
}
