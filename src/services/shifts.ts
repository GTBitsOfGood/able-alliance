import { recordAudit } from "@db/audit";
import { adminRouteInclude, userInclude } from "@/lib/queries";
import {
  lockSchedulingResources,
  withSchedulingLock,
} from "@/lib/schedulingLocks";
import { findBookingConflicts } from "@/lib/autoSchedule/availability";
import { emitRouteUpdate } from "@/lib/notifications/emitRouteUpdate";
import { notifyRideAssigned } from "@/lib/notifications/routeNotifications";
import type { ShiftMutationInput } from "@/schemas/shift";
import { ArgumentError, ConflictError, NotFoundError } from "@/utils/errors";
import { SortDirection } from "@/types/table";
import type { Prisma } from "@db/generated/client";
import { db } from "@db";
import {
  AuditAction,
  RouteStatus,
  Status,
  UserType,
} from "@db/generated/enums";
import type { ShiftCoverageSummary } from "@/types/shifts";
import { estDateKey } from "@/utils/dateEst";
import {
  coverageGaps,
  getShiftServiceError,
  shiftDay,
  shiftInstant,
  shiftWeek,
} from "@/utils/shiftCalendar";
import { isServiceDate } from "@/utils/rideTiming";

const COVERAGE_DAYS = 14;

const shiftInclude = {
  driver: { select: { id: true, firstName: true, lastName: true } },
  vehicle: { select: { id: true, name: true, vehicleId: true } },
  _count: { select: { routes: true } },
} as const;

export async function getShiftCoverage(): Promise<ShiftCoverageSummary> {
  const today = estDateKey(new Date());
  const horizon = await db.shift.findMany({
    where: {
      startsAt: {
        lt: new Date(shiftInstant(shiftDay(today, COVERAGE_DAYS), "00:00")),
      },
      endsAt: { gt: new Date(shiftInstant(today, "00:00")) },
    },
    select: {
      startsAt: true,
      endsAt: true,
      driver: { select: { status: true, types: true } },
      vehicle: { select: { status: true } },
    },
  });

  const scheduledDays = new Set(
    horizon.map((shift) => estDateKey(shift.startsAt)),
  );
  const active = horizon.filter(
    ({ driver, vehicle }) =>
      driver.status === Status.active &&
      driver.types.includes(UserType.Driver) &&
      vehicle.status === Status.active,
  );
  const missingDays = Array.from({ length: COVERAGE_DAYS }, (_, index) =>
    shiftDay(today, index),
  ).filter((day) => isServiceDate(day) && coverageGaps(day, active).length > 0);

  return {
    missingDays,
    emptyDays: missingDays.filter((day) => !scheduledDays.has(day)),
    through: shiftDay(today, COVERAGE_DAYS - 1),
  };
}

export async function getShiftPlanner(date: string) {
  const week = shiftWeek(date);
  const range = (from: string, until: string) => ({
    startsAt: { lt: new Date(shiftInstant(until, "00:00")) },
    endsAt: { gt: new Date(shiftInstant(from, "00:00")) },
  });

  const [shifts, previous, coverage, drivers, vehicles] = await Promise.all([
    db.shift.findMany({
      where: range(week, shiftDay(week, 7)),
      include: shiftInclude,
      orderBy: { startsAt: SortDirection.Asc },
    }),
    db.shift.findMany({
      where: range(shiftDay(week, -7), week),
      include: shiftInclude,
      orderBy: { startsAt: SortDirection.Asc },
    }),
    getShiftCoverage(),
    db.user.findMany({
      where: { status: Status.active, types: { has: UserType.Driver } },
      select: shiftInclude.driver.select,
      orderBy: [
        { firstName: SortDirection.Asc },
        { lastName: SortDirection.Asc },
      ],
    }),
    db.vehicle.findMany({
      where: { status: Status.active },
      select: shiftInclude.vehicle.select,
      orderBy: { name: SortDirection.Asc },
    }),
  ]);

  return {
    shifts,
    previous,
    drivers,
    vehicles,
    ...coverage,
  };
}

export async function mutateShifts(body: ShiftMutationInput, actorId: string) {
  const afterCommit: (() => void)[] = [];
  const result = await db.$transaction(
    async (tx) => {
      const shifts =
        body.action === "create"
          ? body.shifts
          : body.action === "update"
            ? [body.shift]
            : [];

      await lockSchedulingResources(
        tx,
        body.action === "create" ? shifts : [body.expected, ...shifts],
      );

      let before = null;

      if (body.action !== "create") {
        await tx.$queryRaw`SELECT "id" FROM "Shift" WHERE "id" = ${body.id}::uuid FOR UPDATE`;
        before = await tx.shift.findUnique({
          where: { id: body.id },
          include: { _count: { select: { routes: true } } },
        });

        if (!before) throw new NotFoundError("Shift not found");
        if (before.startsAt < new Date())
          throw new ConflictError(
            "Past or in-progress shifts cannot be changed",
          );

        if (before._count.routes) {
          await tx.$queryRaw`SELECT "id" FROM "Route" WHERE "shiftId" = ${before.id}::uuid ORDER BY "id" FOR UPDATE`;

          if (
            body.action !== "update" ||
            before.vehicleId !== body.shift.vehicleId ||
            before.startsAt.toISOString() !== body.shift.startsAt ||
            before.endsAt.toISOString() !== body.shift.endsAt
          ) {
            throw new ConflictError(
              "Shifts with assigned rides can change drivers, but their vehicle and times must stay fixed",
            );
          }

          if (before.driverId !== body.shift.driverId) {
            const closed = await tx.route.count({
              where: {
                shiftId: before.id,
                OR: [
                  { scheduledPickupTime: { lte: new Date() } },
                  {
                    status: {
                      notIn: [
                        RouteStatus.Requested,
                        RouteStatus.Scheduled,
                        RouteStatus.ActionRequiredByAdmin,
                        RouteStatus.ActionRequiredByStudent,
                      ],
                    },
                  },
                ],
              },
            });

            if (closed)
              throw new ConflictError(
                "Only shifts whose rides are all upcoming and awaiting pickup can change drivers",
              );
          }
        }

        if (
          before.driverId !== body.expected.driverId ||
          before.vehicleId !== body.expected.vehicleId ||
          before.startsAt.toISOString() !== body.expected.startsAt ||
          before.endsAt.toISOString() !== body.expected.endsAt
        ) {
          throw new ConflictError(
            "This shift changed. Refresh the calendar and try again.",
          );
        }
      }

      if (body.action === "delete" && before) {
        await tx.shift.delete({ where: { id: before.id } });
        await recordAudit(tx, {
          actorId,
          entityType: "Shift",
          entityId: before.id,
          action: AuditAction.Delete,
          before,
        });

        return { count: 1 };
      }

      let count = 0;

      for (const shift of shifts) {
        const startsAt = new Date(shift.startsAt);
        const endsAt = new Date(shift.endsAt);

        if (startsAt < new Date())
          throw new ArgumentError("New shifts must start in the future");

        const serviceError = getShiftServiceError(shift);
        if (serviceError) throw new ArgumentError(serviceError);

        const driver = await tx.user.findFirst({
          where: {
            id: shift.driverId,
            status: Status.active,
            types: { has: UserType.Driver },
          },
        });

        const vehicle = await tx.vehicle.findFirst({
          where: { id: shift.vehicleId, status: Status.active },
        });

        if (!driver || !vehicle)
          throw new ArgumentError("Choose an active driver and vehicle");

        const duplicate =
          body.action === "create" &&
          (await tx.shift.findFirst({
            where: {
              driverId: shift.driverId,
              vehicleId: shift.vehicleId,
              startsAt,
              endsAt,
            },
          }));

        if (duplicate) continue;

        const conflict = await tx.shift.findFirst({
          where: {
            ...(before ? { id: { not: before.id } } : {}),
            startsAt: { lt: endsAt },
            endsAt: { gt: startsAt },
            OR: [{ driverId: shift.driverId }, { vehicleId: shift.vehicleId }],
          },
          include: shiftInclude,
        });

        if (conflict)
          throw new ConflictError(
            `${conflict.driver.firstName} ${conflict.driver.lastName} or ${conflict.vehicle.name} is already scheduled during this time`,
          );

        const data = {
          driverId: shift.driverId,
          vehicleId: shift.vehicleId,
          startsAt,
          endsAt,
        };

        const saved = before
          ? await tx.shift.update({ where: { id: before.id }, data })
          : await tx.shift.create({ data });

        if (before && before.driverId !== saved.driverId) {
          const [routes, previousDriver, nextDriver] = await Promise.all([
            tx.route.findMany({
              where: { shiftId: saved.id },
              include: adminRouteInclude,
            }),
            tx.user.findUniqueOrThrow({
              where: { id: before.driverId },
              include: userInclude,
            }),
            tx.user.findUniqueOrThrow({
              where: { id: saved.driverId },
              include: userInclude,
            }),
          ]);

          const priorDriverId = before.driverId;

          for (const route of routes) {
            const conflicts = await findBookingConflicts(
              route.id,
              saved.id,
              tx,
            );

            if (conflicts.length)
              throw new ConflictError(
                `Cannot reassign this shift: ${conflicts.join(" ")}`,
              );

            await recordAudit(tx, {
              actorId,
              entityType: "Route",
              entityId: route.id,
              action: AuditAction.Update,
              before: {
                shiftId: saved.id,
                driverId: priorDriverId,
                vehicleId: saved.vehicleId,
              },
              after: {
                shiftId: saved.id,
                driverId: saved.driverId,
                vehicleId: saved.vehicleId,
              },
            });
            afterCommit.push(() => {
              emitRouteUpdate(route, [priorDriverId]);
              void notifyRideAssigned({
                route,
                driver: nextDriver,
                priorDriverId,
                previousDriver,
                unchanged: false,
              });
            });
          }
        }

        await recordAudit(tx, {
          actorId,
          entityType: "Shift",
          entityId: saved.id,
          action: before ? AuditAction.Update : AuditAction.Create,
          before,
          after: saved,
        });
        count++;
      }

      return { count };
    },
    { timeout: 20_000 },
  );

  for (const notify of afterCommit) notify();

  return result;
}

export class ShiftUnavailableError extends ConflictError {}

/** Resolve and lock the resources, then reject shifts changed while acquiring locks. */
export async function withShiftSchedulingLock<T>(
  shiftIds: string[],
  fn: (tx: Prisma.TransactionClient, afterCommit: (() => void)[]) => Promise<T>,
) {
  const ids = [...new Set(shiftIds.map((id) => id.toLowerCase()))];
  const select = { id: true, driverId: true, vehicleId: true } as const;
  const shifts = await db.shift.findMany({
    where: { id: { in: ids } },
    select,
  });
  if (shifts.length !== ids.length)
    throw new ShiftUnavailableError(
      "A selected shift no longer exists. Refresh and try again.",
    );

  return withSchedulingLock(shifts, async (tx, afterCommit) => {
    const current = await tx.shift.findMany({
      where: { id: { in: ids } },
      select,
    });
    if (
      current.length !== shifts.length ||
      shifts.some((shift) => {
        const latest = current.find((candidate) => candidate.id === shift.id);
        return (
          !latest ||
          latest.driverId !== shift.driverId ||
          latest.vehicleId !== shift.vehicleId
        );
      })
    )
      throw new ShiftUnavailableError(
        "A selected shift changed. Refresh and try again.",
      );

    return fn(tx, afterCommit);
  });
}

export async function getShiftById(
  id: string,
  client: Prisma.TransactionClient = db,
) {
  const shift = await client.shift.findUnique({
    where: { id },
    include: { driver: { include: userInclude }, vehicle: true },
  });
  if (!shift)
    throw new ShiftUnavailableError("The selected shift no longer exists.");
  return shift;
}
