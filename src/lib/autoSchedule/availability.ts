import { getTotalDelayMinutes } from "@/utils/rideDelay";
import { estDateKey } from "@/utils/dateEst";
import { db } from "@db";
import type { Prisma } from "@db/generated/client";

import { loadDay } from "./loadDay";
import { bookingProblems, indexBusy } from "./conflicts";

/** Conflicts with the current bookings for a requested driver and vehicle. */
export async function findBookingConflicts(
  routeId: string,
  driverId: string,
  vehicleId: string,
  client: Prisma.TransactionClient = db,
): Promise<string[]> {
  const route = await client.route.findUnique({
    where: { id: routeId },
    select: { scheduledPickupTime: true },
  });

  if (!route) {
    return [];
  }

  const { drivers, vehicles, requested, busy } = await loadDay(
    estDateKey(route.scheduledPickupTime),
    client,
  );
  // Reassignment validates the approved itinerary even while a proposal is pending.
  const ride =
    requested.find((r) => r.id === routeId) ??
    busy.find((r) => r.id === routeId);
  const vehicle = vehicles.find((v) => v.id === vehicleId);

  if (!ride || !vehicle) {
    return [];
  }

  const driver = drivers.find((d) => d.id === driverId);
  if (
    !driver ||
    !driver.shifts.some(
      (s) =>
        s.vehicleId === vehicleId && s.start <= ride.start && s.end >= ride.end,
    )
  ) {
    return ["Driver is not on shift for the whole ride."];
  }
  const { byDriver, byVehicle } = indexBusy(busy);

  return bookingProblems(ride, driver, vehicle, byDriver, byVehicle);
}

/** Driver IDs on shift for the full ride and without an existing booking conflict. */
export async function getAvailableDriversForRoute(
  routeId: string,
  client: Prisma.TransactionClient = db,
): Promise<string[]> {
  routeId = routeId.toLowerCase();
  const route = await client.route.findUnique({
    where: { id: routeId },
    select: { scheduledPickupTime: true },
  });

  if (!route) {
    return [];
  }

  const { drivers, vehicles, requested, busy } = await loadDay(
    estDateKey(route.scheduledPickupTime),
    client,
  );
  const ride =
    requested.find((candidate) => candidate.id === routeId) ??
    busy.find((candidate) => candidate.id === routeId);

  if (!ride) {
    return [];
  }

  const { byDriver, byVehicle } = indexBusy(busy);
  const vehiclesById = new Map(vehicles.map((v) => [v.id, v]));

  return drivers
    .filter(
      (driver) =>
        driver.active &&
        driver.shifts.some((shift) => {
          if (shift.start > ride.start || shift.end < ride.end) return false;

          const vehicle = vehiclesById.get(shift.vehicleId);
          return (
            vehicle &&
            bookingProblems(ride, driver, vehicle, byDriver, byVehicle)
              .length === 0
          );
        }),
    )
    .map((driver) => driver.id);
}

// Resolve the shift at pickup. The booking check validates full coverage,
// accessibility and travel time once the route has been locked.
export function getShiftForRoute(
  route: {
    scheduledPickupTime: Date;
    studentDelayMinutes: number;
    driverDelayMinutes: number;
  },
  driverId: string,
  client: Prisma.TransactionClient = db,
) {
  const pickup = new Date(
    route.scheduledPickupTime.getTime() + getTotalDelayMinutes(route) * 60_000,
  );
  return client.shift.findFirst({
    where: { driverId, startsAt: { lte: pickup }, endsAt: { gt: pickup } },
    select: { id: true, vehicleId: true },
  });
}
