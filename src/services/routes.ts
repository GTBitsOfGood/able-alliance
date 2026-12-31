import { getTotalDelayMinutes } from "@/utils/rideDelay";
import {
  lockSchedulingResources,
  type SchedulingResources,
} from "@/lib/schedulingLocks";
import { getShiftForRoute } from "@/lib/autoSchedule/availability";
import {
  DRIVER_DELAY_MINUTE_INCREMENT,
  DRIVER_MAX_DELAY_MINUTES,
  HTTP_STATUS_CODE,
  RIDE_NOTIFICATIONS,
  STUDENT_DELAY_MINUTE_INCREMENT,
  STUDENT_EDIT_MIN_NOTICE_HOURS,
  STUDENT_MAX_DELAY_MINUTES,
} from "@/utils/consts";
import { EDITABLE_RIDE_STATUSES } from "@/utils/route-status";
import {
  createRouteSchema,
  type CreateRouteInput,
  type EditRouteInput,
} from "@/schemas/ride";
import { hasUserType, isAdmin } from "@/utils/userTypes";
import { findBookingConflicts } from "@/lib/autoSchedule";
import { db } from "@db";
import { Prisma, RouteStatus } from "@db/generated/client";
import { AuditAction, Status, UserType } from "@db/generated/enums";
import {
  withRouteAssignment,
  userInclude,
  adminRouteInclude,
  studentRouteInclude,
  driverRouteInclude,
} from "@/lib/queries";
import {
  ArgumentError,
  ConflictError,
  NotFoundError,
  HttpError,
} from "@/utils/errors";
import { getMapboxTravelDuration } from "@/lib/mapbox";
import { estDateKey, formatEstTime } from "@/utils/dateEst";
import { emitRouteUpdate } from "@/lib/notifications/emitRouteUpdate";
import {
  notifyRideStatusChanged,
  notifyRideDelayed,
  notifyRideAssigned,
  notifyRideChangesAccepted,
} from "@/lib/notifications/routeNotifications";
import { recordAudit } from "@db/audit";
import { fitsTripWindow, TRIP_WINDOW_ERROR } from "@/utils/rideScheduling";
import { getRideTimingError } from "@/utils/rideTiming";

enum RideChangeOutcome {
  Accepted = "Accepted",
  Declined = "Declined",
  Superseded = "Superseded",
  Cancelled = "Cancelled",
}

function routeAuditSnapshot(route: {
  id: string;
  pickupLocation: string;
  dropoffLocation: string;
  studentId: string;
  shiftId: string | null;
  scheduledPickupTime: Date;
  tripWindowStart: Date;
  tripWindowEnd: Date;
  estimatedDropoffTime: Date | null;
  studentDelayMinutes: number;
  driverDelayMinutes: number;
  status: RouteStatus;
  seriesId: string | null;
}) {
  return {
    id: route.id,
    pickupLocation: route.pickupLocation,
    dropoffLocation: route.dropoffLocation,
    studentId: route.studentId,
    shiftId: route.shiftId,
    scheduledPickupTime: route.scheduledPickupTime,
    tripWindowStart: route.tripWindowStart,
    tripWindowEnd: route.tripWindowEnd,
    estimatedDropoffTime: route.estimatedDropoffTime,
    studentDelayMinutes: route.studentDelayMinutes,
    driverDelayMinutes: route.driverDelayMinutes,
    status: route.status,
    seriesId: route.seriesId,
  };
}

export async function createRoute(
  data: CreateRouteInput,
  options?: {
    seriesId?: string;
    tx?: Prisma.TransactionClient;
    actorId?: string | null;
  },
) {
  const client = options?.tx ?? db;
  const parsed = createRouteSchema.parse(data);
  const timingError = getRideTimingError(parsed);
  if (timingError) throw new ArgumentError(timingError);
  if (
    parsed.pickupLocation.toLowerCase() === parsed.dropoffLocation.toLowerCase()
  )
    throw new ArgumentError("Pickup and dropoff locations must differ.");
  const input = {
    ...parsed,
    pickupLocation: parsed.pickupLocation.toLowerCase(),
    dropoffLocation: parsed.dropoffLocation.toLowerCase(),
    student: parsed.student.toLowerCase(),
  };
  const [pickup, dropoff, student] = await Promise.all([
    client.location.findUnique({ where: { id: input.pickupLocation } }),
    client.location.findUnique({ where: { id: input.dropoffLocation } }),
    client.user.findUnique({ where: { id: input.student } }),
  ]);
  if (!pickup) throw new ArgumentError("Pickup location not found");
  if (!dropoff) throw new ArgumentError("Dropoff location not found");
  if (!student) throw new ArgumentError("Student not found");
  if (pickup.status !== Status.active)
    throw new ArgumentError("Pickup location is inactive");
  if (dropoff.status !== Status.active)
    throw new ArgumentError("Dropoff location is inactive");
  if (student.status !== Status.active)
    throw new ArgumentError("Student is inactive");
  if (!hasUserType(student, UserType.Student))
    throw new ArgumentError("Referenced user is not a student");
  const existing = await client.route.findUnique({
    where: {
      studentId_scheduledPickupTime: {
        studentId: student.id,
        scheduledPickupTime: input.scheduledPickupTime,
      },
    },
  });
  if (existing) throw new ConflictError("Route already exists");
  const seconds = await getMapboxTravelDuration(
    pickup.latitude,
    pickup.longitude,
    dropoff.latitude,
    dropoff.longitude,
    input.scheduledPickupTime,
  );
  const estimatedDropoffTime =
    seconds === null
      ? null
      : new Date(input.scheduledPickupTime.getTime() + seconds * 1000);
  if (!fitsTripWindow({ ...input, pickup, dropoff, estimatedDropoffTime }))
    throw new ArgumentError(TRIP_WINDOW_ERROR);

  const persist = async (tx: Prisma.TransactionClient) => {
    const route = withRouteAssignment(
      await tx.route.create({
        data: {
          pickupLocation: input.pickupLocation,
          dropoffLocation: input.dropoffLocation,
          scheduledPickupTime: input.scheduledPickupTime,
          tripWindowStart: input.tripWindowStart,
          tripWindowEnd: input.tripWindowEnd,
          studentId: student.id,
          seriesId: options?.seriesId?.toLowerCase(),
          status: RouteStatus.Requested,
          estimatedDropoffTime,
        },
        include: studentRouteInclude,
      }),
    );
    await recordAudit(tx, {
      actorId: options?.actorId,
      entityType: "Route",
      entityId: route.id,
      action: "Create",
      after: routeAuditSnapshot(route),
    });
    return route;
  };
  try {
    const route = options?.tx
      ? await persist(options.tx)
      : await db.$transaction(persist);
    if (!options?.tx) emitRouteUpdate(route);
    return route;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002")
        throw new ConflictError("Route already exists");
      if (error.code === "P2003")
        throw new ArgumentError("Referenced location or user not found");
    }
    throw error;
  }
}

export async function getRouteById(id: string, role: UserType) {
  const where = { id: id.toLowerCase() };
  const route = isAdmin(role)
    ? await db.route.findUnique({ where, include: adminRouteInclude })
    : role === UserType.Driver
      ? await db.route.findUnique({ where, include: driverRouteInclude })
      : await db.route.findUnique({ where, include: studentRouteInclude });
  if (!route) throw new NotFoundError("Route not found");
  return withRouteAssignment(route);
}

export async function deleteRoute(id: string, actorId: string) {
  try {
    const route = await db.$transaction(async (tx) => {
      const removed = withRouteAssignment(
        await tx.route.delete({
          where: { id: id.toLowerCase() },
          include: adminRouteInclude,
        }),
      );
      await recordAudit(tx, {
        actorId,
        entityType: "Route",
        entityId: removed.id,
        action: "Delete",
        before: routeAuditSnapshot(removed),
      });
      return removed;
    });
    emitRouteUpdate(route);
    return route;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") throw new NotFoundError("Route not found");
      if (error.code === "P2003")
        throw new ConflictError(
          "Route has chat history or a pending change and cannot be deleted",
        );
    }
    throw error;
  }
}

export async function getRoutes(
  filters:
    | {
        student?: string;
        driver?: string;
        vehicle?: string;
        status?: RouteStatus;
        start_time?: Date;
        end_time?: Date;
      }
    | undefined,
  role: UserType,
) {
  const where = {
    ...(filters?.student ? { studentId: filters.student.toLowerCase() } : {}),
    ...(filters?.driver || filters?.vehicle
      ? {
          shift: {
            ...(filters.driver
              ? { driverId: filters.driver.toLowerCase() }
              : {}),
            ...(filters.vehicle
              ? { vehicleId: filters.vehicle.toLowerCase() }
              : {}),
          },
        }
      : {}),
    ...(filters?.status ? { status: filters.status } : {}),
    scheduledPickupTime: {
      gte: filters?.start_time,
      lte: filters?.end_time,
    },
  };

  const routes = isAdmin(role)
    ? await db.route.findMany({ include: adminRouteInclude, where })
    : await db.route.findMany({ include: studentRouteInclude, where });
  return routes.map(withRouteAssignment);
}

export const completeRoute = (
  routeId: string,
  actorId: string,
  driverId?: string,
) =>
  transitionRoute(
    routeId,
    [RouteStatus.Pickedup],
    RouteStatus.Completed,
    actorId,
    { driverId },
  );

export async function cancelRoute(
  routeId: string,
  status:
    typeof RouteStatus.CancelledByStudent | typeof RouteStatus.CancelledByAdmin,
  actorId: string,
  options?: { notify?: boolean; tx?: Prisma.TransactionClient },
) {
  if (
    status !== RouteStatus.CancelledByStudent &&
    status !== RouteStatus.CancelledByAdmin
  )
    throw new ArgumentError("Invalid cancellation status");
  const route = await transitionRoute(
    routeId,
    [
      RouteStatus.Requested,
      RouteStatus.ActionRequiredByAdmin,
      RouteStatus.ActionRequiredByStudent,
      RouteStatus.Scheduled,
      RouteStatus.EnRoute,
      RouteStatus.Arrived,
      RouteStatus.Pickedup,
    ],
    status,
    actorId,
    options,
  );
  return route;
}

export async function delayRoute(
  routeId: string,
  minutes: number,
  actorId: string,
  role: typeof UserType.Student | typeof UserType.Driver = UserType.Student,
) {
  const maxMinutes =
    role === UserType.Driver
      ? DRIVER_MAX_DELAY_MINUTES
      : STUDENT_MAX_DELAY_MINUTES;
  const increment =
    role === UserType.Driver
      ? DRIVER_DELAY_MINUTE_INCREMENT
      : STUDENT_DELAY_MINUTE_INCREMENT;
  const field =
    role === UserType.Driver ? "driverDelayMinutes" : "studentDelayMinutes";
  if (
    minutes % increment !== 0 ||
    !Number.isInteger(minutes) ||
    minutes <= 0 ||
    minutes > maxMinutes
  ) {
    throw new ArgumentError(
      `Delay must be a whole number from 1 to ${maxMinutes} minutes.${role === UserType.Student ? " Cancel your ride if you need longer." : ""}`,
    );
  }
  routeId = routeId.toLowerCase();
  const route = await db.$transaction(async (tx) => {
    // Only allow delay if route is Scheduled or EnRoute. Checking status in the same query
    // ensures that the route is not modified by another transaction like pickup or cancel
    const { count } = await tx.route.updateMany({
      where: {
        id: routeId,
        ...(role === UserType.Driver
          ? { shift: { driverId: actorId.toLowerCase() } }
          : { studentId: actorId.toLowerCase() }),
        status: { in: [RouteStatus.Scheduled, RouteStatus.EnRoute] },
        // Check the total atomically so concurrent requests cannot exceed the ceiling.
        [field]: { lte: maxMinutes - minutes },
      },
      data: { [field]: { increment: minutes } },
    });

    if (count === 0) {
      const current = await tx.route.findUnique({
        where: { id: routeId },
        select: { id: true, status: true },
      });
      if (!current) {
        throw new NotFoundError("Route not found");
      }
      throw new ConflictError(
        `This ride cannot be delayed further. The total delay cannot exceed ${maxMinutes} minutes and the ride must be awaiting pickup.${role === UserType.Student ? " Cancel your ride if you need longer." : ""}`,
      );
    }

    const updated = withRouteAssignment(
      await tx.route.findUniqueOrThrow({
        where: { id: routeId },
        include: adminRouteInclude,
      }),
    );
    // The increment holds the row lock. Check the combined delay before commit
    // so simultaneous student/driver requests cannot exceed this role’s ceiling.
    if (getTotalDelayMinutes(updated) > maxMinutes) {
      throw new ConflictError(
        `The combined student and driver delay cannot exceed ${maxMinutes} minutes for this action.`,
      );
    }
    if (!fitsTripWindow(updated)) throw new ConflictError(TRIP_WINDOW_ERROR);

    // The increment holds the row lock until commit. Derive the prior total
    // from its result so concurrent delay requests get accurate audit entries.
    await recordAudit(tx, {
      actorId,
      entityType: "Route",
      entityId: updated.id,
      action: "Update",
      before: routeAuditSnapshot({
        ...updated,
        [field]: updated[field] - minutes,
      }),
      after: routeAuditSnapshot(updated),
    });
    return updated;
  });
  emitRouteUpdate(route);

  void notifyRideDelayed(route, role);

  return route;
}

export const startRoute = (routeId: string, actorId: string) =>
  transitionRoute(
    routeId,
    [RouteStatus.Scheduled],
    RouteStatus.EnRoute,
    actorId,
    { driverId: actorId },
  );

export const arriveRoute = (routeId: string, actorId: string) =>
  transitionRoute(
    routeId,
    [RouteStatus.EnRoute],
    RouteStatus.Arrived,
    actorId,
    {
      driverId: actorId,
    },
  );

export const pickupStudent = (routeId: string, actorId: string) =>
  transitionRoute(
    routeId,
    [RouteStatus.Arrived],
    RouteStatus.Pickedup,
    actorId,
    { driverId: actorId },
  );

export const markRouteMissing = (routeId: string, actorId: string) =>
  transitionRoute(
    routeId,
    [RouteStatus.Arrived],
    RouteStatus.Missing,
    actorId,
    {
      driverId: actorId,
    },
  );

export async function withSchedulingLock<T>(
  resources: SchedulingResources[],
  fn: (tx: Prisma.TransactionClient, afterCommit: (() => void)[]) => Promise<T>,
): Promise<T> {
  const afterCommit: (() => void)[] = [];
  const result = await db.$transaction(
    async (tx) => {
      await lockSchedulingResources(tx, resources);
      return fn(tx, afterCommit);
    },
    { timeout: 120_000 },
  );
  for (const notify of afterCommit) notify();
  return result;
}

class AssignmentUnavailableError extends ConflictError {}

class InvalidAssignmentError extends ArgumentError {}

export class BookingConflictError extends ConflictError {
  constructor(details: string[]) {
    super(
      "This assignment conflicts with existing bookings or accessibility requirements.",
      details,
    );
  }
}

/**
 * `from` lists the statuses the ride may be assigned out of. It defaults to
 * Requested — the first assignment. Admins can also change an assignment on
 * Scheduled rides or rides awaiting review without resolving the proposal.
 * Bulk and automatic scheduling keep the Requested-only default.
 */
export async function scheduleRoute(
  routeId: string,
  driverId: string,
  vehicleId: string | undefined,
  actorId: string,
  from: RouteStatus[] = [RouteStatus.Requested],
) {
  const route = await db.route.findUnique({
    where: { id: routeId.toLowerCase() },
    select: {
      scheduledPickupTime: true,
      studentDelayMinutes: true,
      driverDelayMinutes: true,
      status: true,
    },
  });
  if (!route) throw new NotFoundError("Route not found");
  if (!from.includes(route.status))
    throw new ConflictError(`Route is not in ${from.join(" or ")} status`);
  const assignedVehicle =
    vehicleId ??
    (await getShiftForRoute(route, driverId.toLowerCase()))?.vehicleId;
  if (!assignedVehicle)
    throw new BookingConflictError([
      "Driver is not on shift for the whole ride.",
    ]);
  return withSchedulingLock(
    [{ driverId, vehicleId: assignedVehicle }],
    (tx, afterCommit) =>
      scheduleRouteWhileLocked(
        routeId,
        driverId,
        assignedVehicle,
        tx,
        afterCommit,
        actorId,
        from,
      ),
  );
}

/** Caller must hold the driver and vehicle locks in this transaction. */
export async function scheduleRouteWhileLocked(
  routeId: string,
  driverId: string,
  vehicleId: string,
  tx: Prisma.TransactionClient,
  afterCommit: (() => void)[],
  actorId: string,
  from: RouteStatus[] = [RouteStatus.Requested],
) {
  const assigned = await assignRoute(
    routeId,
    driverId,
    vehicleId,
    tx,
    actorId,
    from,
  );
  const { route } = assigned;

  afterCommit.push(() => {
    emitRouteUpdate(
      route,
      assigned.priorDriverId ? [assigned.priorDriverId] : [],
    );
    void notifyRideAssigned(assigned);
  });

  return route;
}

/** Every assignment path uses this transaction, including bulk shift assignment. */
async function assignRoute(
  routeId: string,
  driverId: string,
  vehicleId: string,
  tx: Prisma.TransactionClient,
  actorId: string,
  from: RouteStatus[] = [RouteStatus.Requested],
  audit = true,
) {
  routeId = routeId.toLowerCase();
  driverId = driverId.toLowerCase();
  vehicleId = vehicleId.toLowerCase();
  const expected = `Route is not in ${from.join(" or ")} status`;

  try {
    await tx.$queryRaw`SELECT id FROM "Route" WHERE id = ${routeId}::uuid FOR UPDATE`;

    const rawRoute = await tx.route.findUnique({
      where: { id: routeId },
      include: adminRouteInclude,
    });
    const route = rawRoute ? withRouteAssignment(rawRoute) : null;

    if (!route) throw new NotFoundError("Route not found");
    if (!from.includes(route.status)) throw new ConflictError(expected);

    const driverRow = await tx.user.findUnique({
      where: { id: driverId },
      include: userInclude,
    });
    const vehicleRow = await tx.vehicle.findUnique({
      where: { id: vehicleId },
    });

    if (!driverRow || !hasUserType(driverRow, UserType.Driver))
      throw new InvalidAssignmentError("Driver not found or not a driver");
    if (driverRow.status === Status.archived)
      throw new InvalidAssignmentError(
        "Driver is archived and cannot be assigned",
      );

    if (!vehicleRow) throw new InvalidAssignmentError("Vehicle not found");
    if (vehicleRow.status === Status.archived)
      throw new InvalidAssignmentError(
        "Vehicle is archived and cannot be assigned",
      );

    const assignedShift = await getShiftForRoute(route, driverId, tx);

    if (!assignedShift)
      throw new BookingConflictError([
        "Driver is not on shift for the whole ride.",
      ]);

    if (assignedShift.vehicleId !== vehicleId)
      throw new InvalidAssignmentError(
        "Driver has no matching vehicle-assigned shift for this ride",
      );

    const driver = driverRow;
    const conflicts = await findBookingConflicts(
      routeId,
      driverId,
      vehicleId,
      tx,
    );

    if (conflicts.length) throw new BookingConflictError(conflicts);

    const { count } = await tx.route.updateMany({
      where: { id: routeId, status: { in: from } },
      data: {
        shiftId: assignedShift.id,
        // Assignment changes do not resolve a pending itinerary review.
        status:
          route.status === RouteStatus.ActionRequiredByAdmin ||
          route.status === RouteStatus.ActionRequiredByStudent
            ? route.status
            : RouteStatus.Scheduled,
      },
    });

    if (count === 0) {
      const current = await tx.route.findUnique({
        where: { id: routeId },
        select: { id: true },
      });
      if (!current) throw new NotFoundError("Route not found");
      throw new ConflictError(expected);
    }

    const updated = withRouteAssignment(
      await tx.route.findUniqueOrThrow({
        where: { id: routeId },
        include: adminRouteInclude,
      }),
    );

    if (audit)
      await recordAudit(tx, {
        actorId,
        entityType: "Route",
        entityId: updated.id,
        action: AuditAction.Update,
        before: routeAuditSnapshot(route),
        after: routeAuditSnapshot(updated),
      });

    // A reassignment leaves the previous driver to be told they are off the
    // ride; an unchanged save should notify nobody at all.
    const priorDriverId = route.driverId?.toLowerCase() ?? null;
    const previousDriver =
      priorDriverId && priorDriverId !== driverId
        ? await tx.user.findUnique({
            where: { id: priorDriverId },
            include: userInclude,
          })
        : null;
    const unchanged =
      priorDriverId === driverId &&
      route.vehicleId?.toLowerCase() === vehicleId;
    return { route: updated, driver, priorDriverId, previousDriver, unchanged };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    )
      throw new ArgumentError("Referenced driver or vehicle not found");
    throw error;
  }
}

export async function transitionRoute(
  routeId: string,
  expected: RouteStatus[],
  status: RouteStatus,
  actorId: string,
  /** Transaction callers publish events and notifications after committing. */
  options?: {
    notify?: boolean;
    tx?: Prisma.TransactionClient;
    driverId?: string;
  },
) {
  routeId = routeId.toLowerCase();
  const update = async (tx: Prisma.TransactionClient) => {
    // Shift reassignment also locks its routes. Read ownership in a fresh
    // statement after any concurrent reassignment has committed.
    await tx.$queryRaw`SELECT id FROM "Route" WHERE id = ${routeId}::uuid FOR UPDATE`;
    const before = await tx.route.findUnique({ where: { id: routeId } });
    if (!before) throw new NotFoundError("Route not found");
    const { count } = await tx.route.updateMany({
      where: {
        id: routeId,
        status: { in: expected },
        ...(options?.driverId
          ? { shift: { driverId: options.driverId.toLowerCase() } }
          : {}),
      },
      data: { status: status },
    });
    if (count === 0) {
      const current = await tx.route.findUnique({
        where: { id: routeId },
        select: { id: true, shift: { select: { driverId: true } } },
      });
      if (!current) throw new NotFoundError("Route not found");
      if (
        options?.driverId &&
        current.shift?.driverId !== options.driverId.toLowerCase()
      )
        throw new HttpError(
          HTTP_STATUS_CODE.FORBIDDEN,
          "Forbidden: you are not the assigned driver for this route",
        );
      throw new ConflictError("Route is in an incompatible state");
    }
    if (
      status === RouteStatus.CancelledByStudent ||
      status === RouteStatus.CancelledByAdmin
    ) {
      const pending = await tx.proposedRideChange.findUnique({
        where: { routeId },
      });
      if (pending)
        await resolveProposedRideChange(
          tx,
          pending,
          RideChangeOutcome.Cancelled,
          actorId,
        );
    }
    const updated = withRouteAssignment(
      await tx.route.findUniqueOrThrow({
        where: { id: routeId },
        include: adminRouteInclude,
      }),
    );
    await recordAudit(tx, {
      actorId,
      entityType: "Route",
      entityId: updated.id,
      action: "Update",
      before: routeAuditSnapshot(before),
      after: routeAuditSnapshot(updated),
    });
    return updated;
  };
  const route = options?.tx
    ? await update(options.tx)
    : await db.$transaction(update);
  if (!options?.tx) {
    emitRouteUpdate(route);
    if (options?.notify !== false) void notifyRideStatusChanged(route);
  }

  return route;
}

type RideActor = { userId: string; activeType: UserType };

async function lockEditableRide(
  tx: Prisma.TransactionClient,
  routeId: string,
  actor: RideActor,
) {
  await tx.$queryRaw`SELECT id FROM "Route" WHERE id = ${routeId}::uuid FOR UPDATE`;
  const before = await tx.route.findUnique({
    where: { id: routeId },
    include: { shift: { select: { driverId: true, vehicleId: true } } },
  });
  if (!before) throw new NotFoundError("Route not found");
  if (
    !isAdmin(actor.activeType) &&
    (actor.activeType !== UserType.Student || before.studentId !== actor.userId)
  )
    throw new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden");
  if (!EDITABLE_RIDE_STATUSES.has(before.status))
    throw new ConflictError("This ride can no longer be edited or reviewed.");
  return before;
}

type EditableRide = Awaited<ReturnType<typeof lockEditableRide>>;

async function lockRideForReview(
  tx: Prisma.TransactionClient,
  routeId: string,
  actor: RideActor,
  changeId: string,
) {
  const before = await lockEditableRide(tx, routeId, actor);
  const admin = isAdmin(actor.activeType);
  const expected = admin
    ? RouteStatus.ActionRequiredByAdmin
    : RouteStatus.ActionRequiredByStudent;
  if (before.status !== expected)
    throw new ConflictError("This ride is not awaiting your review.");
  const pending = await tx.proposedRideChange.findUnique({
    where: { routeId },
  });
  if (!pending || pending.id !== changeId.toLowerCase())
    throw new ConflictError(
      "This request has changed. Reload before reviewing it.",
    );
  return { before, pending, admin };
}

async function updateRideStatusWithAudit(
  tx: Prisma.TransactionClient,
  before: EditableRide,
  status: RouteStatus,
  actorId: string,
) {
  const route = withRouteAssignment(
    await tx.route.update({
      where: { id: before.id },
      data: { status },
      include: adminRouteInclude,
    }),
  );
  await recordAudit(tx, {
    actorId,
    entityType: "Route",
    entityId: route.id,
    action: "Update",
    before: routeAuditSnapshot(before),
    after: routeAuditSnapshot(route),
  });
  return route;
}

/** Create a proposal without changing the approved itinerary or assignment. */
export async function proposeRideEdit(
  routeId: string,
  actor: RideActor,
  input: EditRouteInput,
) {
  routeId = routeId.toLowerCase();
  const route = await db.$transaction(
    async (tx) => {
      const before = await lockEditableRide(tx, routeId, actor);
      const admin = isAdmin(actor.activeType);
      const pending = await tx.proposedRideChange.findUnique({
        where: { routeId },
      });
      input = {
        ...input,
        pickupLocation: input.pickupLocation.toLowerCase(),
        dropoffLocation: input.dropoffLocation.toLowerCase(),
      };
      validateRideItinerary(input, before.scheduledPickupTime, {
        requireStudentNotice: !admin,
        approvedWindow: admin ? (pending ?? before) : undefined,
      });

      const [pickup, dropoff] = await Promise.all([
        tx.location.findUnique({ where: { id: input.pickupLocation } }),
        tx.location.findUnique({ where: { id: input.dropoffLocation } }),
      ]);

      if (
        !pickup ||
        !dropoff ||
        pickup.status !== Status.active ||
        dropoff.status !== Status.active
      )
        throw new ArgumentError("Choose active pickup and dropoff locations.");

      if (
        input.pickupLocation === before.pickupLocation &&
        input.dropoffLocation === before.dropoffLocation &&
        input.scheduledPickupTime.getTime() ===
          before.scheduledPickupTime.getTime() &&
        input.tripWindowStart.getTime() === before.tripWindowStart.getTime() &&
        input.tripWindowEnd.getTime() === before.tripWindowEnd.getTime()
      )
        throw new ArgumentError(
          "Change at least one ride detail before requesting an edit.",
        );

      const seconds = await getMapboxTravelDuration(
        pickup.latitude,
        pickup.longitude,
        dropoff.latitude,
        dropoff.longitude,
        input.scheduledPickupTime,
      );

      const estimatedDropoffTime =
        seconds === null
          ? null
          : new Date(input.scheduledPickupTime.getTime() + seconds * 1000);
      if (!fitsTripWindow({ ...input, pickup, dropoff, estimatedDropoffTime }))
        throw new ArgumentError(TRIP_WINDOW_ERROR);

      // Replacing a proposal preserves its history and invalidates stale review pages.
      if (pending)
        await resolveProposedRideChange(
          tx,
          pending,
          RideChangeOutcome.Superseded,
          actor.userId,
        );

      const change = await tx.proposedRideChange.create({
        data: {
          routeId,
          requestedById: actor.userId,
          requestedByRole: actor.activeType,
          pickupLocation: input.pickupLocation,
          dropoffLocation: input.dropoffLocation,
          scheduledPickupTime: input.scheduledPickupTime,
          tripWindowStart: input.tripWindowStart,
          tripWindowEnd: input.tripWindowEnd,
          estimatedDropoffTime,
        },
      });

      await recordAudit(tx, {
        actorId: actor.userId,
        entityType: "ProposedRideChange",
        entityId: change.id,
        action: "Create",
        after: change,
      });
      const status = admin
        ? RouteStatus.ActionRequiredByStudent
        : RouteStatus.ActionRequiredByAdmin;
      return updateRideStatusWithAudit(tx, before, status, actor.userId);
    },
    { timeout: 60_000 },
  );
  emitRouteUpdate(route);
  void notifyRideStatusChanged(route);
  return route;
}

/** Scheduling failures release the old assignment; unexpected failures abort acceptance. */
async function retainRideAssignment(
  tx: Prisma.TransactionClient,
  before: EditableRide,
  actorId: string,
): Promise<boolean> {
  const candidate = before.shift;
  const routeId = before.id;

  if (!candidate) return false;

  try {
    await assignRoute(
      routeId,
      candidate.driverId,
      candidate.vehicleId,
      tx,
      actorId,
      [RouteStatus.Requested],
      false,
    );

    return true;
  } catch (error) {
    // A stale existing assignment must not block an otherwise valid approval.
    if (!(
      error instanceof BookingConflictError ||
      error instanceof AssignmentUnavailableError ||
      error instanceof InvalidAssignmentError
    ))
      throw error;
  }

  return false;
}

/** Apply the proposal, retaining the assignment only if it is still available. */
export async function acceptRideChange(
  routeId: string,
  actor: RideActor,
  changeId: string,
) {
  routeId = routeId.toLowerCase();
  // Discover resources before taking scheduling locks; verify this snapshot after locking the ride.
  const initialRaw = await db.route.findUnique({
    where: { id: routeId },
    include: adminRouteInclude,
  });
  if (!initialRaw) throw new NotFoundError("Route not found");
  const initial = withRouteAssignment(initialRaw);
  const resources =
    initial.driverId && initial.vehicleId
      ? [{ driverId: initial.driverId, vehicleId: initial.vehicleId }]
      : [];
  const route = await withSchedulingLock(resources, async (tx) => {
    const { before, pending, admin } = await lockRideForReview(
      tx,
      routeId,
      actor,
      changeId,
    );
    if (
      before.shiftId !== initial.shiftId ||
      (before.shift?.driverId ?? null) !== initial.driverId ||
      (before.shift?.vehicleId ?? null) !== initial.vehicleId
    )
      throw new ConflictError(
        "The ride assignment changed. Reload and try again.",
      );
    const proposed = {
      pickupLocation: pending.pickupLocation,
      dropoffLocation: pending.dropoffLocation,
      scheduledPickupTime: pending.scheduledPickupTime,
      tripWindowStart: pending.tripWindowStart,
      tripWindowEnd: pending.tripWindowEnd,
    };

    // Acceptance is permitted within three hours, but never after the proposed pickup.
    validateRideItinerary(proposed, before.scheduledPickupTime, {
      requireStudentNotice: false,
      // The admin revision inherited the student’s window at submission.
      approvedWindow: admin ? undefined : pending,
    });

    const locations = await tx.location.findMany({
      where: {
        id: { in: [proposed.pickupLocation, proposed.dropoffLocation] },
        status: Status.active,
      },
    });

    if (locations.length !== 2)
      throw new ConflictError(
        "A proposed location is no longer active. Edit the request before accepting.",
      );

    if (
      !fitsTripWindow({
        ...pending,
        pickup: locations[0],
        dropoff: locations[1],
      })
    )
      throw new ConflictError(TRIP_WINDOW_ERROR);

    // Requested is temporary inside this transaction so the scheduling validator sees the proposal.
    await tx.route.update({
      where: { id: routeId },
      data: {
        ...proposed,
        estimatedDropoffTime: pending.estimatedDropoffTime,
        studentDelayMinutes: 0,
        driverDelayMinutes: 0,
        status: RouteStatus.Requested,
      },
    });

    const assigned = await retainRideAssignment(tx, before, actor.userId);

    const status = assigned ? RouteStatus.Scheduled : RouteStatus.Requested;
    if (!assigned)
      await tx.route.update({
        where: { id: routeId },
        data: { shiftId: null },
      });

    await resolveProposedRideChange(
      tx,
      pending,
      RideChangeOutcome.Accepted,
      actor.userId,
    );
    return updateRideStatusWithAudit(tx, before, status, actor.userId);
  }).catch((error) => {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new ConflictError("You already have a ride at that pickup time.");
    throw error;
  });
  emitRouteUpdate(route, initial.driverId ? [initial.driverId] : []);
  void notifyRideChangesAccepted(route, initial.driver);
  return route;
}

/** Declining a proposal also cancels the ride. */
export async function declineRideChange(
  routeId: string,
  actor: RideActor,
  changeId: string,
) {
  routeId = routeId.toLowerCase();
  const route = await db.$transaction(
    async (tx) => {
      const { before, pending, admin } = await lockRideForReview(
        tx,
        routeId,
        actor,
        changeId,
      );
      const status = admin
        ? RouteStatus.CancelledByAdmin
        : RouteStatus.CancelledByStudent;
      await resolveProposedRideChange(
        tx,
        pending,
        RideChangeOutcome.Declined,
        actor.userId,
      );
      return updateRideStatusWithAudit(tx, before, status, actor.userId);
    },
    { timeout: 60_000 },
  );
  emitRouteUpdate(route);
  void notifyRideStatusChanged(route);
  return route;
}

/** Administrators may reject a proposal while preserving the approved itinerary. */
export async function declineRideChangeKeepingOriginal(
  routeId: string,
  actor: RideActor,
  changeId: string,
) {
  routeId = routeId.toLowerCase();
  const route = await db.$transaction(
    async (tx) => {
      const { before, pending, admin } = await lockRideForReview(
        tx,
        routeId,
        actor,
        changeId,
      );
      if (!admin)
        throw new HttpError(
          HTTP_STATUS_CODE.FORBIDDEN,
          "Only administrators can keep the original ride when declining.",
        );
      const status = before.shiftId
        ? RouteStatus.Scheduled
        : RouteStatus.Requested;
      await resolveProposedRideChange(
        tx,
        pending,
        RideChangeOutcome.Declined,
        actor.userId,
      );
      return updateRideStatusWithAudit(tx, before, status, actor.userId);
    },
    { timeout: 60_000 },
  );
  emitRouteUpdate(route);
  void notifyRideStatusChanged(
    route,
    RIDE_NOTIFICATIONS.changesDeclinedKept(
      formatEstTime(route.scheduledPickupTime),
    ),
  );
  return route;
}

function validateRideItinerary(
  input: EditRouteInput,
  approvedPickup: Date,
  options: {
    requireStudentNotice: boolean;
    approvedWindow?: Pick<EditRouteInput, "tripWindowStart" | "tripWindowEnd">;
  },
) {
  const now = Date.now();

  const notice = STUDENT_EDIT_MIN_NOTICE_HOURS * 60 * 60 * 1000;

  if (
    options.requireStudentNotice &&
    (approvedPickup.getTime() - now <= notice ||
      input.scheduledPickupTime.getTime() - now <= notice)
  )
    throw new ConflictError(
      `Student edits require more than ${STUDENT_EDIT_MIN_NOTICE_HOURS} hours before pickup.`,
    );

  if (estDateKey(input.scheduledPickupTime) !== estDateKey(approvedPickup))
    throw new ArgumentError(
      "The ride date cannot be changed. Request a new ride for a different date.",
    );

  const timingError = getRideTimingError(input, now, options.approvedWindow);
  if (timingError) throw new ArgumentError(timingError);

  if (input.pickupLocation === input.dropoffLocation)
    throw new ArgumentError("Pickup and dropoff locations must differ.");
}

async function resolveProposedRideChange(
  tx: Prisma.TransactionClient,
  before: Prisma.ProposedRideChangeGetPayload<object>,
  outcome: RideChangeOutcome,
  actorId: string,
) {
  await tx.proposedRideChange.delete({ where: { id: before.id } });

  await recordAudit(tx, {
    actorId,
    entityType: "ProposedRideChange",
    entityId: before.id,
    action: "Delete",
    before,
    after: {
      routeId: before.routeId,
      outcome,
      reviewedById: actorId,
      reviewedAt: new Date(),
    },
  });
}
