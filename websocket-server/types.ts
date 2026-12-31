import { type RouteStatus } from "../db/generated/enums.js";
import { type Namespace, type Server, type Socket } from "socket.io";
import {
  type Location as DatabaseLocation,
  type Message,
  type User,
} from "@db/generated/client";
import { UserType } from "@db/generated/enums";

export type Coordinates = Pick<DatabaseLocation, "latitude" | "longitude">;

export type ChatMessage = Message & {
  author: {
    name: string;
    role: Exclude<User["types"][number], typeof UserType.SuperAdmin>;
  };
};

export interface ClientEvents {
  sendChatMessage: (text: unknown) => void;
  updateLocation: (location: Coordinates) => void;
  closeRouteRoom: () => void;
}

export interface ServerEvents {
  chatHistory: (history: ChatMessage[]) => void;
  receiveChatMessage: (message: ChatMessage) => void;
  broadcastLocation: (location: Coordinates) => void;
  routeClosed: () => void;
  chatError: (message: string, failedText?: string) => void;
  locationError: (message: string) => void;
  connectionError: (message: string) => void;
  closeRouteRoomError: (message: string) => void;
  notification: (payload: {
    type: string;
    message: string;
    activeType: string;
  }) => void;
  routeUpdated: (payload: { routeId: string; status: RouteStatus }) => void;
  locationsUpdated: () => void;
}

export interface SocketData {
  user: string;
  routeId: string;
  userType: string;
  routeStudent?: Pick<User, "id">;
  routeDriver?: Pick<User, "id"> | null;
}

export type InterServerEvents = Record<string, never>;
export type AppServer = Server<
  ClientEvents,
  ServerEvents,
  InterServerEvents,
  SocketData
>;
export type AppSocket = Socket<
  ClientEvents,
  ServerEvents,
  InterServerEvents,
  SocketData
>;
export type AppNamespace = Namespace<
  ClientEvents,
  ServerEvents,
  InterServerEvents,
  SocketData
>;
export type AuthNext = (error?: Error) => void;
