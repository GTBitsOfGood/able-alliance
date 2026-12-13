import { NextRequest, NextResponse } from "next/server";
import {
  AuditAction,
  RouteStatus,
  Status,
  UserType,
} from "@db/generated/enums";
import { z } from "zod";
import { db } from "@db";
import { Prisma } from "@db/generated/client";
import { recordAudit } from "@db/audit";
import {
  adminRouteInclude,
  userInclude,
  withRouteAssignment,
} from "@/server/queries";
import { findBookingConflicts } from "@/server/autoSchedule/availability";
import { emitRouteUpdate } from "@/server/notifications/emitRouteUpdate";
import { notifyRideAssigned } from "@/server/notifications/routeNotifications";
import { getUserFromRequest, isAdmin } from "@/utils/authUser";
import {
  ArgumentError,
  ConflictError,
  NotFoundError,
  errorResponse,
} from "@/utils/errors";
import { estDateKey, parseCalendarDate } from "@/utils/dateEst";
import {
  coverageGaps,
  getShiftServiceError,
  shiftDay,
  shiftInstant,
  shiftWeek,
} from "@/utils/shiftCalendar";

const input = z
  .object({
    driverId: z.uuid(),
    vehicleId: z.uuid(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
  })
  .strict();

const mutation = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("create"),
      shifts: z.array(input).min(1).max(100),
    })
    .strict(),
  z
    .object({
      action: z.literal("update"),
      id: z.uuid(),
      expected: input,
      shift: input,
    })
    .strict(),
  z
    .object({ action: z.literal("delete"), id: z.uuid(), expected: input })
    .strict(),
]);

const include = {
  driver: { select: { id: true, firstName: true, lastName: true } },
  vehicle: { select: { id: true, name: true, vehicleId: true } },
  _count: { select: { routes: true } },
} as const;

async function admin() {
  const user = await getUserFromRequest().catch(() => null);

  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(user.activeType))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  return user;
}

export async function GET(request: NextRequest) {
  const user = await admin();
  if (user instanceof NextResponse) return user;

  try {
    const raw = request.nextUrl.searchParams.get("week");

    if (
      !raw ||
      !/^\d{4}-\d{2}-\d{2}$/.test(raw) ||
      Number.isNaN(parseCalendarDate(raw).getTime())
    ) {
      throw new ArgumentError("A valid week date is required");
    }

    const week = shiftWeek(raw);
    const today = estDateKey(new Date());
    const through = shiftDay(today, 13);
    const range = (from: string, until: string) => ({
      startsAt: { lt: new Date(shiftInstant(until, "00:00")) },
      endsAt: { gt: new Date(shiftInstant(from, "00:00")) },
    });

    const [shifts, previous, horizon, drivers, vehicles] = await Promise.all([
      db.shift.findMany({
        where: range(week, shiftDay(week, 7)),
        include,
        orderBy: { startsAt: "asc" },
      }),
      db.shift.findMany({
        where: range(shiftDay(week, -7), week),
        include,
        orderBy: { startsAt: "asc" },
      }),
      db.shift.findMany({
        where: range(today, shiftDay(today, 14)),
        select: {
          startsAt: true,
          endsAt: true,
          driverId: true,
          vehicleId: true,
        },
      }),
      db.user.findMany({
        where: { status: Status.active, types: { has: UserType.Driver } },
        select: include.driver.select,
        orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      }),
      db.vehicle.findMany({
        where: { status: Status.active },
        select: include.vehicle.select,
        orderBy: { name: "asc" },
      }),
    ]);

    const driverIds = new Set(drivers.map((driver) => driver.id));
    const vehicleIds = new Set(vehicles.map((vehicle) => vehicle.id));
    const scheduledDays = new Set(horizon.map((s) => estDateKey(s.startsAt)));
    const active = horizon.filter(
      (s) => driverIds.has(s.driverId) && vehicleIds.has(s.vehicleId),
    );

    const missingDays = Array.from({ length: 14 }, (_, index) =>
      shiftDay(today, index),
    ).filter((day) => {
      const weekday = parseCalendarDate(day).getDay();
      if (weekday === 0 || weekday === 6) return false;

      return coverageGaps(day, active).length > 0;
    });

    return NextResponse.json({
      shifts,
      previous,
      drivers,
      vehicles,
      missingDays,
      emptyDays: missingDays.filter((day) => !scheduledDays.has(day)),
      through,
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const user = await admin();
  if (user instanceof NextResponse) return user;

  try {
    const parsed = mutation.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ArgumentError("Invalid shift details");

    const body = parsed.data;
    const afterCommit: (() => void)[] = [];
    const result = await db.$transaction(
      async (tx) => {
        // Serialize shift writes so concurrent requests cannot double-book resources.
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(728314902)`;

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
            actorId: user.userId,
            entityType: "Shift",
            entityId: before.id,
            action: AuditAction.Delete,
            before,
          });

          return { count: 1 };
        }

        const shifts =
          body.action === "create"
            ? body.shifts
            : body.action === "update"
              ? [body.shift]
              : [];

        let count = 0;

        for (const shift of shifts) {
          const startsAt = new Date(shift.startsAt);
          const endsAt = new Date(shift.endsAt);

          if (startsAt < new Date())
            throw new ArgumentError("New shifts must start in the future");

          const serviceError = getShiftServiceError(shift);
          if (serviceError) throw new ArgumentError(serviceError);

          await tx.$queryRaw(
            Prisma.sql`SELECT "id" FROM "User" WHERE "id" = ${shift.driverId}::uuid FOR UPDATE`,
          );
          await tx.$queryRaw(
            Prisma.sql`SELECT "id" FROM "Vehicle" WHERE "id" = ${shift.vehicleId}::uuid FOR UPDATE`,
          );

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
              OR: [
                { driverId: shift.driverId },
                { vehicleId: shift.vehicleId },
              ],
            },
            include,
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

            for (const rawRoute of routes) {
              const conflicts = await findBookingConflicts(
                rawRoute.id,
                saved.driverId,
                saved.vehicleId,
                tx,
              );

              if (conflicts.length)
                throw new ConflictError(
                  `Cannot reassign this shift: ${conflicts.join(" ")}`,
                );

              const route = withRouteAssignment(rawRoute);
              await recordAudit(tx, {
                actorId: user.userId,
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
            actorId: user.userId,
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

    return NextResponse.json(result);
  } catch (error) {
    return errorResponse(error);
  }
}
