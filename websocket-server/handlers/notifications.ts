import { type AppSocket } from "../types.js";
import { UserType } from "@db/generated/enums";

export function handleNotificationConnection(socket: AppSocket) {
  // Data updates still use the user's room; toasts target the active role.
  socket.join(`user:${socket.data.user}`);
  socket.join(`user:${socket.data.user}:role:${socket.data.userType}`);
  if (
    socket.data.userType === UserType.Admin ||
    socket.data.userType === UserType.SuperAdmin
  ) {
    socket.join("role:admin");
  }
}
