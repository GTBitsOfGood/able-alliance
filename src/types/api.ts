import {
  type adminRouteInclude,
  type driverRouteInclude,
  type studentRouteInclude,
  type userWithShifts,
} from "@/lib/queries";
import { Message, Prisma, User } from "@db/generated/browser";
import { UserType } from "@db/generated/enums";
import type { ShiftSummary } from "@/types/shifts";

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

type StudentRoutePayload = Prisma.RouteGetPayload<{
  include: typeof studentRouteInclude;
}>;
type DriverRoutePayload = Prisma.RouteGetPayload<{
  include: typeof driverRouteInclude;
}>;
type AdminRoutePayload = Prisma.RouteGetPayload<{
  include: typeof adminRouteInclude;
}>;

type StudentRouteRecord = Serialized<StudentRoutePayload> & {
  student: Serialized<StudentRoutePayload["student"]> & {
    studentInfo?: Serialized<DriverRoutePayload["student"]["studentInfo"]>;
  };
};
export type StudentRouteResponse = StudentRouteRecord;
export type DriverRouteResponse = StudentRouteRecord;
export type DriverRouteDetailResponse = Serialized<DriverRoutePayload>;
export type AdminRouteResponse = Serialized<AdminRoutePayload>;
export type AvailableShiftsResponse = { shifts: ShiftSummary[] };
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

export type StudentDirectoryResponse = UserResponse & {
  latestRide: string | null;
};
