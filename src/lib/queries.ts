import type { Prisma } from "@db/generated/client";
import type { UserType } from "@db/generated/browser";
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

export type AssignedRoute<
  T extends {
    shift: {
      driverId: string;
      vehicleId: string;
      driver: unknown;
      vehicle: unknown;
    } | null;
  },
> = Omit<T, "shift"> & {
  driverId: string | null;
  vehicleId: string | null;
  driver: NonNullable<T["shift"]>["driver"] | null;
  vehicle: NonNullable<T["shift"]>["vehicle"] | null;
};

export function withRouteAssignment<
  T extends {
    shift: {
      driverId: string;
      vehicleId: string;
      driver: unknown;
      vehicle: unknown;
    } | null;
  },
>(route: T): AssignedRoute<T> {
  const { shift, ...rest } = route;
  return {
    ...rest,
    driverId: shift?.driverId ?? null,
    vehicleId: shift?.vehicleId ?? null,
    driver: (shift?.driver ?? null) as AssignedRoute<T>["driver"],
    vehicle: (shift?.vehicle ?? null) as AssignedRoute<T>["vehicle"],
  };
}

type FullRoute = AssignedRoute<
  Prisma.RouteGetPayload<{ include: typeof adminRouteInclude }>
>;

// Student responses are minimal; driver detail responses also include rider instructions.
export function routeResponseForRole(route: FullRoute, role: UserType) {
  if (isAdmin(role)) return route;

  const participant = (user: NonNullable<FullRoute["driver"]>) => ({
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    preferredName: user.preferredName,
    types: user.types,
  });

  const response = {
    ...route,
    student: participant(route.student),
    driver: route.driver ? participant(route.driver) : null,
  };

  if (role !== "Driver") return response;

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
