import {
  type adminRouteInclude,
  type AssignedRoute,
  type driverRouteInclude,
  type studentRouteInclude,
  type userWithShifts,
} from "@/lib/queries";
import { Message, Prisma, User } from "@db/generated/browser";
import { UserType } from "@db/generated/enums";

export enum RideReviewAction {
  Accept = "accept",
  Decline = "decline",
  DeclineKeep = "decline_keep",
}

/** Dates become ISO strings when database results are sent as JSON. */
export type Serialized<T> = T extends Date
  ? string
  : T extends object
    ? { [K in keyof T]: Serialized<T[K]> }
    : T;

type StudentRoutePayload = AssignedRoute<
  Prisma.RouteGetPayload<{
    include: typeof studentRouteInclude;
  }>
>;
type DriverRoutePayload = AssignedRoute<
  Prisma.RouteGetPayload<{
    include: typeof driverRouteInclude;
  }>
>;
type AdminRoutePayload = AssignedRoute<
  Prisma.RouteGetPayload<{
    include: typeof adminRouteInclude;
  }>
>;

type StudentRouteRecord = Serialized<StudentRoutePayload> & {
  student: Serialized<StudentRoutePayload["student"]> & {
    studentInfo?: Serialized<DriverRoutePayload["student"]["studentInfo"]>;
  };
};
export type StudentRouteResponse = StudentRouteRecord;
export type DriverRouteResponse = StudentRouteRecord;
export type DriverRouteDetailResponse = Serialized<DriverRoutePayload>;
export type AdminRouteResponse = Serialized<AdminRoutePayload>;
export type RouteDetailResponse =
  StudentRouteResponse | DriverRouteDetailResponse | AdminRouteResponse;
export type RouteResponse =
  | StudentRouteResponse
  | DriverRouteResponse
  | DriverRouteDetailResponse
  | AdminRouteResponse;
export type UserResponse = Prisma.UserGetPayload<{
  include: ReturnType<typeof userWithShifts>;
}>;
export type ChatAuthor = {
  name: string;
  role:
    typeof UserType.Student | typeof UserType.Driver | typeof UserType.Admin;
};
export type AdminChatSummaryResponse = {
  id: string;
  student: Pick<User, "id" | "firstName" | "lastName" | "preferredName">;
  driver: Pick<User, "id" | "firstName" | "lastName" | "preferredName"> | null;
  pickup: { name: string };
  dropoff: { name: string };
  scheduledPickupTime: string;
  estimatedDropoffTime: string | null;
  studentDelayMinutes: number;
  driverDelayMinutes: number;
  status: AdminRouteResponse["status"];
  lastActivity: string;
  preview: string;
};
export type ChatMessageResponse = Serialized<
  Omit<Message, "senderId" | "senderType">
> & {
  /** Null identifies an automatic ride-status entry. */
  senderId: string | null;
  senderType: User["types"][number] | null;
  /** Sender for messages; the person who changed the status for system entries. */
  author?: ChatAuthor | null;
};

export type ShiftDetailResponse = {
  driver: UserResponse;
  date: string;
  dayName: string;
  shifts: {
    id: string;
    vehicle: UserResponse["shifts"][number]["vehicle"];
    startTime: string;
    endTime: string;
    startTimeLabel: string;
    endTimeLabel: string;
    shiftStartIso: string;
    shiftEndIso: string;
    scheduledRoutes: AdminRouteResponse[];
    requestedRoutes: AdminRouteResponse[];
  }[];
  scheduledRoutes: AdminRouteResponse[];
  requestedRoutes: AdminRouteResponse[];
};

export type ShiftInstanceResponse = { startTime: string; endTime: string } & {
  driverId: User["id"];
  driverName: string;
  date: string;
  dateLabel: string;
  dayName: string;
  startTime24: string;
  endTime24: string;
};

export type StudentDirectoryResponse = UserResponse & {
  latestRide: string | null;
};
