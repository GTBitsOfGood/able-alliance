import { ArgumentError, HttpError } from "@/utils/errors";
import { RouteStatus } from "@db/generated/enums";
import { NextRequest, NextResponse } from "next/server";
import {
  errorResponse,
  authorizeRequest,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { isValidId } from "@/utils/ids";
import { scheduleRoute } from "@/services/routes";
import { HTTP_STATUS_CODE } from "@/utils/consts";

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest();
  if (response) return response;
  try {
    const body = await readJsonObjectBody(request, "Malformed request body");
    const { routeId, driverId, vehicleId } = body;
    if (!routeId || !driverId) {
      return errorResponse(
        new ArgumentError("routeId and driverId are required"),
      );
    }
    if (
      !isValidId(routeId) ||
      !isValidId(driverId) ||
      (vehicleId !== undefined && !isValidId(vehicleId))
    ) {
      return errorResponse(new ArgumentError("Invalid UUID(s)"));
    }
    // Only allow: Admin, SuperAdmin
    if (!isAdmin(user.activeType)) {
      return errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      );
    }
    const updated = await scheduleRoute(
      routeId,
      driverId,
      vehicleId,
      user.userId,
      [
        RouteStatus.Requested,
        RouteStatus.Scheduled,
        RouteStatus.ActionRequiredByAdmin,
        RouteStatus.ActionRequiredByStudent,
      ],
    );
    return NextResponse.json(updated, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}
