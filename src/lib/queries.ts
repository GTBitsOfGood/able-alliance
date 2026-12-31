import { Prisma } from "@db/generated/client";
import { UserType } from "@db/generated/browser";
import { isAdmin } from "@/utils/userTypes";

export const userInclude = {
  settings: true,
  studentInfo: {
    include: {
      accessibilityNeeds: {
        orderBy: { label: "asc" },
      },
    },
  },
} as const satisfies Prisma.UserInclude;

// Profiles show upcoming shifts. Driver calendars request a specific week.
export const userWithShifts = (
  where: Prisma.ShiftWhereInput = { endsAt: { gt: new Date() } },
) =>
  ({
    ...userInclude,
    shifts: {
      where,
      orderBy: [{ startsAt: "asc" }, { endsAt: "asc" }],
      include: { vehicle: true },
    },
  }) as const satisfies Prisma.UserInclude;

const proposedRideChangeInclude = {
  include: { pickup: true, dropoff: true },
} as const satisfies Prisma.ProposedRideChangeDefaultArgs;

export const adminRouteInclude = {
  student: { include: userInclude },
  shift: { include: { driver: { include: userInclude }, vehicle: true } },
  pickup: true,
  dropoff: true,
  proposedRideChange: proposedRideChangeInclude,
} as const satisfies Prisma.RouteInclude;

// Limit participant details in route responses for students and drivers.
export const studentRouteInclude = {
  student: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      preferredName: true,
      types: true,
    },
  },
  shift: {
    include: {
      driver: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          preferredName: true,
          types: true,
        },
      },
      vehicle: true,
    },
  },
  pickup: true,
  dropoff: true,
  proposedRideChange: proposedRideChangeInclude,
} as const satisfies Prisma.RouteInclude;

export const driverRouteInclude = {
  ...studentRouteInclude,
  student: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      preferredName: true,
      types: true,
      studentInfo: {
        select: {
          notes: true,
          accessibilityNeeds: { select: { label: true } },
        },
      },
    },
  },
} as const satisfies Prisma.RouteInclude;

type FullRoute = Prisma.RouteGetPayload<{ include: typeof adminRouteInclude }>;

// Student responses are minimal; driver detail responses also include rider instructions.
export function routeResponseForRole(route: FullRoute, role: UserType) {
  if (isAdmin(role)) return route;

  const participant = (user: NonNullable<FullRoute["shift"]>["driver"]) => ({
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    preferredName: user.preferredName,
    types: user.types,
  });

  const response = {
    ...route,
    student: participant(route.student),
    shift: route.shift
      ? { ...route.shift, driver: participant(route.shift.driver) }
      : null,
  };

  if (role !== UserType.Driver) return response;

  return {
    ...response,
    student: {
      ...response.student,
      studentInfo: route.student.studentInfo
        ? {
            notes: route.student.studentInfo.notes,
            accessibilityNeeds:
              route.student.studentInfo.accessibilityNeeds.map(({ label }) => ({
                label,
              })),
          }
        : null,
    },
  };
}
