import { getTotalDelayMinutes } from "@/utils/rideDelay";
import { fromZonedTime } from "date-fns-tz";
import { Status, UserType, VehicleAccessibility } from "@db/generated/enums";

import {
  EST_TIME_ZONE,
  MILLISECONDS_PER_DAY,
  minutesFromEstDate,
} from "@/utils/dateEst";
import { estimateTravelMinutes, fitsTripWindow } from "@/utils/rideScheduling";
import type { Ride } from "@/types/autoSchedule";
import { userTypeFilter } from "@/utils/userTypes";
import { db } from "@db";
import { RouteStatus, type Prisma } from "@db/generated/client";
import { adminRouteInclude, withRouteAssignment } from "@/server/queries";

const WHEELCHAIR_BOARDING_MIN = 10;
const OTHER_ACCOMMODATION_BOARDING_MIN = 5;

const BUSY_STATUSES = [
  RouteStatus.ActionRequiredByAdmin,
  RouteStatus.ActionRequiredByStudent,
  RouteStatus.Scheduled,
  RouteStatus.EnRoute,
  RouteStatus.Arrived,
  RouteStatus.Pickedup,
];

export async function loadDay(
  date: string,
  client: Prisma.TransactionClient = db,
) {
  const dayStart = fromZonedTime(`${date}T00:00:00`, EST_TIME_ZONE);
  const dayEnd = fromZonedTime(`${date}T23:59:59.999`, EST_TIME_ZONE);

  // Bookings from the neighbouring days can run across midnight into this one.
  const [vehicles, routes] = await Promise.all([
    client.vehicle.findMany({ where: { status: Status.active } }),
    client.route.findMany({
      where: {
        OR: [
          {
            status: RouteStatus.Requested,
            scheduledPickupTime: { gte: dayStart, lte: dayEnd },
          },
          {
            status: { in: BUSY_STATUSES },
            scheduledPickupTime: {
              gte: new Date(dayStart.getTime() - MILLISECONDS_PER_DAY),
              lte: new Date(dayEnd.getTime() + MILLISECONDS_PER_DAY),
            },
          },
        ],
      },
      include: adminRouteInclude,
    }),
  ]);
  const shiftWindow = { startsAt: { lte: dayEnd }, endsAt: { gt: dayStart } };
  const bookedDriverIds = routes.flatMap((r) => r.shift?.driverId ?? []);
  const drivers = await client.user.findMany({
    where: {
      AND: [userTypeFilter(UserType.Driver)],
      OR: [{ shifts: { some: shiftWindow } }, { id: { in: bookedDriverIds } }],
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      status: true,
      shifts: {
        where: shiftWindow,
        select: { id: true, vehicleId: true, startsAt: true, endsAt: true },
      },
    },
  });

  const toRide = (raw: (typeof routes)[number]): Ride => {
    const r = withRouteAssignment(raw);
    const accommodations =
      r.student.studentInfo?.accessibilityNeeds.map((a) => a.label) ?? [];
    const needsWheelchair = accommodations.some((a) =>
      a.toLowerCase().includes("wheelchair"),
    );
    const boarding = accommodations.length
      ? needsWheelchair
        ? WHEELCHAIR_BOARDING_MIN
        : OTHER_ACCOMMODATION_BOARDING_MIN
      : 0;

    function itinerary(
      route: typeof r | NonNullable<typeof r.proposedRideChange>,
      delay = 0,
    ) {
      const start = minutesFromEstDate(route.scheduledPickupTime, date) + delay;
      const estimatedDropoff = route.estimatedDropoffTime
        ? minutesFromEstDate(route.estimatedDropoffTime, date) + delay
        : null;
      const busyUntil =
        estimatedDropoff ??
        start + estimateTravelMinutes(route.pickup, route.dropoff);

      return {
        start,
        end: Math.max(busyUntil, start) + boarding,
        estimatedDropoff,
        tripWindowStart: minutesFromEstDate(route.tripWindowStart, date),
        tripWindowEnd: minutesFromEstDate(route.tripWindowEnd, date),
        pickupName: route.pickup?.name ?? "",
        dropoffName: route.dropoff?.name ?? "",
      };
    }

    return {
      ...itinerary(r, getTotalDelayMinutes(r)),
      changeRequest:
        r.status === RouteStatus.ActionRequiredByAdmin ||
        r.status === RouteStatus.ActionRequiredByStudent
          ? {
              status: r.status,
              id: r.proposedRideChange?.id ?? null,
              requested: r.proposedRideChange
                ? itinerary(r.proposedRideChange)
                : null,
            }
          : undefined,
      id: r.id,
      studentName: `${r.student.firstName} ${r.student.lastName}`,
      accommodations,
      needsWheelchair,
      fitsTripWindow: fitsTripWindow(r),
      pickup: r.pickup ?? null,
      dropoff: r.dropoff ?? null,
      driverId: r.driverId ?? undefined,
      vehicleId: r.vehicleId ?? undefined,
      vehicleLabel: r.vehicle?.vehicleId || r.vehicle?.name,
    };
  };

  const requested = routes
    .filter((r) => r.status === RouteStatus.Requested)
    .map(toRide)
    .sort((a, b) => a.start - b.start);
  const busy = routes
    .filter((r) => r.status !== RouteStatus.Requested)
    .map(toRide);

  return {
    drivers: drivers.map((d) => ({
      id: d.id,
      name: `${d.firstName} ${d.lastName}`,
      active: d.status === Status.active,
      shifts: d.shifts.map((s) => ({
        id: s.id,
        vehicleId: s.vehicleId,
        start: minutesFromEstDate(s.startsAt, date),
        end: minutesFromEstDate(s.endsAt, date),
      })),
    })),
    vehicles: vehicles.map((v) => ({
      id: v.id,
      label: v.vehicleId || v.name,
      wheelchair: v.accessibility === VehicleAccessibility.Wheelchair,
    })),
    requested,
    busy,
  };
}

export type DayData = Awaited<ReturnType<typeof loadDay>>;
