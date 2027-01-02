import { db } from "@db";
import { Prisma, RouteStatus } from "@db/generated/client";
import {
  type FavoriteLocationInput,
  type LocationInput,
  type LocationUpdateInput,
} from "@/schemas/location";
import { ConflictError, NotFoundError } from "@/utils/errors";
import { recordAudit } from "@db/audit";
import { Status } from "@db/generated/enums";

export async function createLocation(data: LocationInput, actorId: string) {
  try {
    return await db.$transaction(async (tx) => {
      const created = await tx.location.create({ data });
      await recordAudit(tx, {
        actorId,
        entityType: "Location",
        entityId: created.id,
        action: "Create",
        after: created,
      });
      return created;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new ConflictError("Location already exists");
    throw error;
  }
}
export async function getLocations(studentId?: string) {
  const where = { status: Status.active };
  if (!studentId) return db.location.findMany({ where });

  const locations = await db.location.findMany({
    where,
    include: {
      _count: { select: { favoritedBy: { where: { id: studentId } } } },
    },
  });

  return locations.map(({ _count, ...location }) => ({
    ...location,
    favorite: _count.favoritedBy > 0,
  }));
}

export async function setFavoriteLocation(
  userId: string,
  { locationId, favorite }: FavoriteLocationInput,
) {
  try {
    await db.location.update({
      where: { id: locationId, status: Status.active },
      data: {
        favoritedBy: favorite
          ? { connect: { id: userId } }
          : { disconnect: { id: userId } },
      },
      select: { id: true },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    )
      throw new NotFoundError("Location not found");
    throw error;
  }
}

export async function getLocationById(id: string) {
  const location = await db.location.findUnique({
    where: { id: id.toLowerCase() },
  });
  if (!location) throw new NotFoundError("Location not found");
  return location;
}
export async function updateLocation(
  id: string,
  data: LocationUpdateInput,
  actorId: string,
) {
  try {
    return await db.$transaction(async (tx) => {
      const locationId = id.toLowerCase();
      await tx.$queryRaw(Prisma.sql`
        SELECT "id" FROM "Location" WHERE "id" = ${locationId}::uuid FOR UPDATE
      `);
      const before = await tx.location.findUnique({
        where: { id: locationId },
      });
      if (!before || before.status !== Status.active)
        throw new NotFoundError("Location not found");

      const updated = await tx.location.update({
        where: { id: locationId },
        data: { name: data.name },
      });
      await recordAudit(tx, {
        actorId,
        entityType: "Location",
        entityId: updated.id,
        action: "Update",
        before,
        after: updated,
      });
      return updated;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2025") throw new NotFoundError("Location not found");
      if (error.code === "P2002")
        throw new ConflictError("Location already exists");
    }
    throw error;
  }
}

export async function archiveLocation(id: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const locationId = id.toLowerCase();
    await tx.$queryRaw(Prisma.sql`
      SELECT "id" FROM "Location" WHERE "id" = ${locationId}::uuid FOR UPDATE
    `);
    const before = await tx.location.findUnique({
      where: { id: locationId },
    });
    if (!before) throw new NotFoundError("Location not found");
    const activeRide = await tx.route.findFirst({
      where: {
        status: {
          notIn: [
            RouteStatus.Completed,
            RouteStatus.Missing,
            RouteStatus.CancelledByStudent,
            RouteStatus.CancelledByAdmin,
          ],
        },
        OR: [{ pickupLocation: before.id }, { dropoffLocation: before.id }],
      },
      select: { id: true },
    });
    if (activeRide) {
      throw new ConflictError(
        "This location is used by an active ride and cannot be archived.",
      );
    }
    const updated = await tx.location.update({
      where: { id: before.id },
      data: { status: Status.archived },
    });
    await recordAudit(tx, {
      actorId,
      entityType: "Location",
      entityId: updated.id,
      action: "Update",
      before,
      after: updated,
    });
    return updated;
  });
}
