import { estDateKey } from "@/utils/dateEst";
import { db } from "@db";
import type { Prisma } from "@db/generated/client";
import type { AvailableShiftsResponse } from "@/types/api";
import { loadDay } from "./loadDay";
import { bookingProblems, indexBusy } from "./conflicts";

/** Check the selected shift against the full ride and current bookings. */
export async function findBookingConflicts(
  routeId: string,
  shiftId: string,
  client: Prisma.TransactionClient = db,
): Promise<string[]> {
  const route = await client.route.findUnique({
    where: { id: routeId },
    select: { scheduledPickupTime: true },
  });
  if (!route) return ["Route no longer exists."];

  const { shifts, requested, busy } = await loadDay(
    estDateKey(route.scheduledPickupTime),
    client,
  );
  const ride =
    requested.find((ride) => ride.id === routeId) ??
    busy.find((ride) => ride.id === routeId);
  if (!ride) return ["Route is no longer available for assignment."];

  const shift = shifts.find((shift) => shift.id === shiftId);
  if (!shift || shift.start > ride.start || shift.end < ride.end) {
    return ["The selected shift does not cover the whole ride."];
  }
  const { byDriver, byVehicle } = indexBusy(busy);
  return bookingProblems(ride, shift, byDriver, byVehicle);
}

/** Shifts covering the full ride without driver or vehicle booking conflicts. */
export async function getAvailableShiftsForRoute(
  routeId: string,
  client: Prisma.TransactionClient = db,
): Promise<AvailableShiftsResponse["shifts"]> {
  routeId = routeId.toLowerCase();
  const route = await client.route.findUnique({
    where: { id: routeId },
    select: { scheduledPickupTime: true },
  });
  if (!route) return [];

  const { shifts, requested, busy } = await loadDay(
    estDateKey(route.scheduledPickupTime),
    client,
  );
  const ride =
    requested.find((ride) => ride.id === routeId) ??
    busy.find((ride) => ride.id === routeId);
  if (!ride) return [];

  const { byDriver, byVehicle } = indexBusy(busy);
  return shifts
    .filter(
      (shift) =>
        shift.start <= ride.start &&
        shift.end >= ride.end &&
        !bookingProblems(ride, shift, byDriver, byVehicle).length,
    )
    .map(({ id, driver, vehicle }) => ({
      id,
      driver,
      vehicle: {
        id: vehicle.id,
        name: vehicle.name,
        vehicleId: vehicle.vehicleId,
        licensePlate: vehicle.licensePlate,
      },
    }));
}
