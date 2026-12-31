import {
  areRidesCompatible,
  rideTouchesDay,
  shiftsCoverRide,
} from "@/utils/rideScheduling";
import {
  ScheduleResource,
  ScheduleRideKind,
  type AutoSchedulePlan,
  type Ride,
} from "@/types/autoSchedule";
import { db } from "@db";
import { Prisma } from "@db/generated/client";
import { loadDay } from "./loadDay";
import { type Assignment, indexBusy } from "./conflicts";
import { solveDay } from "./solveDay";

/** Load a day, solve or validate assignments, and build its schedule overview. */
export async function planDay(
  date: string,
  fixed?: Assignment[],
  client: Prisma.TransactionClient = db,
): Promise<AutoSchedulePlan> {
  const data = await loadDay(date, client);
  const { drivers, shifts, requested, busy } = data;
  const { assignments, reasons, solverStatus } = await solveDay(data, fixed);
  const assignedRides = new Set(assignments.map((a) => a.rideId));
  const busyToday = busy.filter(rideTouchesDay);
  const shownByDriver = indexBusy(busyToday).byDriver;

  const doubleBookings: AutoSchedulePlan["doubleBookings"] = [];
  const findOverlaps = (
    resource: ScheduleResource,
    byResource: Map<string, Ride[]>,
    nameOf: (id: string) => string,
  ) => {
    for (const [id, rides] of byResource) {
      for (let i = 0; i < rides.length; i++) {
        for (let j = i + 1; j < rides.length; j++) {
          if (!areRidesCompatible(rides[i], rides[j])) {
            doubleBookings.push({
              resource,
              name: nameOf(id),
              rides: [rides[i], rides[j]].sort((a, b) => a.start - b.start) as [
                Ride,
                Ride,
              ],
            });
          }
        }
      }
    }
  };

  const shownByVehicle = indexBusy(busyToday).byVehicle;
  findOverlaps(
    ScheduleResource.Driver,
    shownByDriver,
    (id) => drivers.find((d) => d.id === id)?.name ?? "Unknown driver",
  );
  findOverlaps(
    ScheduleResource.Vehicle,
    shownByVehicle,
    (id) =>
      shifts.find((shift) => shift.vehicle.id === id)?.vehicle.name ??
      busy.find((r) => r.shift?.vehicle.id === id)?.shift?.vehicle.name ??
      "Unknown vehicle",
  );

  const offShiftBookings = busyToday.flatMap((ride) => {
    if (ride.start < 0) {
      return [];
    }

    const d = drivers.find((dd) => dd.id === ride.shift?.driver.id);

    if (
      !d ||
      shiftsCoverRide(
        d.shifts.filter((shift) => shift.id === ride.shift?.id),
        ride,
      )
    ) {
      return [];
    }

    return [{ driverName: d.name, shifts: d.shifts, ride }];
  });

  return {
    doubleBookings,
    offShiftBookings,
    date,
    solverStatus,
    shifts,
    drivers: drivers.map((d) => ({
      _id: d.id,
      name: d.name,
      shifts: d.shifts,
      rides: [
        ...(shownByDriver.get(d.id) ?? []).map((r) => ({
          ...r,
          kind: ScheduleRideKind.Existing as const,
        })),
        ...assignments
          .filter(
            (a) =>
              shifts.find((shift) => shift.id === a.shiftId)?.driver.id ===
              d.id,
          )
          .map((a) => {
            const r = requested.find((rr) => rr.id === a.rideId)!;
            const shift = shifts.find((shift) => shift.id === a.shiftId)!;

            return {
              ...r,
              shift,
              kind: ScheduleRideKind.Proposed as const,
            };
          }),
      ].sort((a, b) => a.start - b.start),
    })),
    assignments,
    // Review-only rides must stay out of the solver's assignment queue.
    unassignedChanges: busyToday.filter(
      (ride) => ride.changeRequest && !ride.shift?.driver.id,
    ),
    unassigned: requested
      .filter((r) => !assignedRides.has(r.id))
      .map((r) => ({ ...r, reason: reasons.get(r.id) ?? "" })),
  };
}
