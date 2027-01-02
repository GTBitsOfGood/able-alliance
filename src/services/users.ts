import { userTypeFilter } from "@/utils/userTypes";
import { Status, UserType } from "@db/generated/enums";
import { db } from "@db";
import { userInclude, userWithShifts } from "@/lib/queries";
import { Prisma, type UserSettings } from "@db/generated/client";
import { ArgumentError, ConflictError, NotFoundError } from "@/utils/errors";
import { recordAudit } from "@db/audit";

type UserWithDetails = Prisma.UserGetPayload<{ include: typeof userInclude }>;

export type DriverProfileResponse = Pick<
  UserWithDetails,
  "id" | "firstName" | "lastName" | "preferredName" | "types"
> & {
  studentInfo:
    | (Pick<NonNullable<UserWithDetails["studentInfo"]>, "notes"> & {
        accessibilityNeeds: { label: string }[];
      })
    | null;
};

export function driverProfileResponse(
  user: UserWithDetails,
): DriverProfileResponse {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    preferredName: user.preferredName,
    types: user.types,
    studentInfo: user.studentInfo
      ? {
          notes: user.studentInfo.notes,
          accessibilityNeeds: user.studentInfo.accessibilityNeeds.map(
            ({ label }) => ({ label }),
          ),
        }
      : null,
  };
}

function userAuditSnapshot(user: UserWithDetails) {
  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    preferredName: user.preferredName,
    username: user.username,
    email: user.email,
    types: user.types,
    status: user.status,
    settings: user.settings,
    studentInfo: user.studentInfo
      ? {
          notes: user.studentInfo.notes,
          eligibilityEndDate: user.studentInfo.eligibilityEndDate,
          accessibilityNeeds: user.studentInfo.accessibilityNeeds.map(
            ({ label }) => label,
          ),
        }
      : null,
  };
}

export async function getUsers(type?: UserType) {
  return db.user.findMany({
    where: type
      ? { ...userTypeFilter(type), status: Status.active }
      : { status: Status.active },
    include: type === UserType.Driver ? userWithShifts() : userInclude,
  });
}

export async function getUserById(
  id: string,
  shiftWindow?: Prisma.ShiftWhereInput,
) {
  const user = await db.user.findUnique({
    where: { id: id.toLowerCase() },
    include: userWithShifts(shiftWindow),
  });
  if (!user) throw new NotFoundError("User not found");
  return user;
}

export async function isUserActive(id: string) {
  const user = await db.user.findUnique({
    where: { id: id.toLowerCase() },
    select: { status: true },
  });
  return user?.status === Status.active;
}

export const getProvisionedUserFromCAS = (username: string) =>
  db.user.findUnique({ where: { username }, include: userInclude });

export async function createUser(
  data: Prisma.UserCreateInput,
  actorId: string,
) {
  try {
    return await db.$transaction(async (tx) => {
      const created = await tx.user.create({ data, include: userInclude });
      await recordAudit(tx, {
        actorId,
        entityType: "User",
        entityId: created.id,
        action: "Create",
        after: userAuditSnapshot(created),
      });
      return created;
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002")
        throw new ConflictError(
          "A user with this username or email already exists",
        );
      if (error.code === "P2025" || error.code === "P2003")
        throw new ArgumentError("Invalid referenced record");
    }
    throw error;
  }
}

export async function archiveUser(id: string, actorId: string) {
  return db.$transaction(async (tx) => {
    const userId = id.toLowerCase();
    await tx.$queryRaw(Prisma.sql`
      SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE
    `);
    const before = await tx.user.findUnique({
      where: { id: userId },
      include: userInclude,
    });
    if (!before) throw new NotFoundError("User not found");
    const updated = await tx.user.update({
      where: { id: before.id },
      data: { status: Status.archived },
      include: userInclude,
    });
    await recordAudit(tx, {
      actorId,
      entityType: "User",
      entityId: updated.id,
      action: "Update",
      before: userAuditSnapshot(before),
      after: userAuditSnapshot(updated),
    });
    return updated;
  });
}

export async function updateUser(
  id: string,
  type: UserType,
  patch: {
    firstName?: string;
    lastName?: string;
    preferredName?: string | null;
    notes?: string | null;
    eligibilityEndDate?: string | null;
    accessibilityNeeds?: string[] | null;
    settings?: Partial<Omit<UserSettings, "userId">>;
  },
  actorId: string,
) {
  const data: Prisma.UserUpdateInput = {};
  if (patch.firstName !== undefined) data.firstName = patch.firstName;
  if (patch.lastName !== undefined) data.lastName = patch.lastName;
  if (patch.preferredName !== undefined)
    data.preferredName = patch.preferredName;
  if (patch.settings !== undefined) {
    data.settings = {
      upsert: { create: patch.settings, update: patch.settings },
    };
  }
  if (
    type === UserType.Student &&
    (patch.notes !== undefined ||
      patch.eligibilityEndDate !== undefined ||
      patch.accessibilityNeeds !== undefined)
  ) {
    const notes = patch.notes === undefined ? {} : { notes: patch.notes };
    const eligibilityEndDate =
      patch.eligibilityEndDate === undefined
        ? {}
        : {
            eligibilityEndDate: patch.eligibilityEndDate
              ? new Date(patch.eligibilityEndDate)
              : null,
          };
    const labels =
      patch.accessibilityNeeds === undefined
        ? undefined
        : (patch.accessibilityNeeds ?? []);
    data.studentInfo = {
      upsert: {
        create: {
          ...notes,
          ...eligibilityEndDate,
          ...(labels
            ? {
                accessibilityNeeds: {
                  connect: labels.map((label) => ({ label })),
                },
              }
            : {}),
        },
        update: {
          ...notes,
          ...eligibilityEndDate,
          ...(labels
            ? {
                accessibilityNeeds: { set: labels.map((label) => ({ label })) },
              }
            : {}),
        },
      },
    };
  }
  if ("shifts" in patch) {
    throw new ArgumentError("Manage dated shifts in the admin shift calendar");
  }
  try {
    return await db.$transaction(async (tx) => {
      const userId = id.toLowerCase();
      await tx.$queryRaw(Prisma.sql`
        SELECT "id" FROM "User" WHERE "id" = ${userId}::uuid FOR UPDATE
      `);
      const before = await tx.user.findUnique({
        where: { id: userId, ...userTypeFilter(type) },
        include: userInclude,
      });
      if (!before) throw new NotFoundError("User not found");
      const updated = await tx.user.update({
        where: { id: before.id, ...userTypeFilter(type) },
        data,
        include: userWithShifts(),
      });
      await recordAudit(tx, {
        actorId,
        entityType: "User",
        entityId: updated.id,
        action: "Update",
        before: userAuditSnapshot(before),
        after: userAuditSnapshot(updated),
      });
      return updated;
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      const user = await db.user.findUnique({
        where: { id: id.toLowerCase(), ...userTypeFilter(type) },
        select: { id: true },
      });
      if (!user) throw new NotFoundError("User not found");
      throw new ArgumentError("Invalid accommodation");
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    )
      throw new ArgumentError("Invalid accommodation");
    throw error;
  }
}
