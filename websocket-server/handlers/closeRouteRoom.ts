import type { AppServer, AppSocket } from "../types.js";
import { getRouteStatus } from "../services.js";
import { isChatClosed } from "@db/chatPolicy";

export function registerCloseRouteRoomHandler(
  io: AppServer,
  socket: AppSocket,
  room: string,
) {
  socket.on("closeRouteRoom", async () => {
    try {
      const routeId = socket.data.routeId;

      const route = await getRouteStatus(routeId);
      if (!route || !isChatClosed(route.status)) {
        socket.emit("closeRouteRoomError", "Ride chat is still active");
        return;
      }

      io.to(room).emit("routeClosed");

      const sockets = await io.in(routeId).fetchSockets();
      for (const s of sockets) {
        s.disconnect(true);
      }
      console.log(`Route ${routeId} closed`);
    } catch (error) {
      console.error(
        `closeRouteRoom failed for user ${socket.data.user} in room ${room}:`,
        error,
      );
      socket.emit("closeRouteRoomError", "Failed to close route room");
    }
  });
}
