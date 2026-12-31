import { RouteStatus } from "./generated/enums";

export const CLOSED_CHAT_STATUSES: ReadonlySet<RouteStatus> = new Set([
  RouteStatus.Completed,
  RouteStatus.Missing,
  RouteStatus.CancelledByStudent,
  RouteStatus.CancelledByAdmin,
]);

export function isChatClosed(status: RouteStatus): boolean {
  return CLOSED_CHAT_STATUSES.has(status);
}
