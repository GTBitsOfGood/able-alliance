import { HttpError, ArgumentError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import {
  errorResponse,
  authorizeRequest,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { isValidId } from "@/utils/ids";
import { HTTP_STATUS_CODE } from "@/utils/consts";
import { getRouteById, delayRoute } from "@/services/routes";
import { routeResponseForRole } from "@/lib/queries";

import {
  STUDENT_MAX_DELAY_MINUTES,
  STUDENT_DELAY_MINUTE_INCREMENT,
  DRIVER_MAX_DELAY_MINUTES,
  DRIVER_DELAY_MINUTE_INCREMENT,
} from "@/utils/consts";

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest();
  if (response) return response;

  if (user.activeType !== "Student" && user.activeType !== "Driver") {
    return errorResponse(
      new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
    );
  }

  try {
    const body = await readJsonObjectBody(request, "Malformed request body");
    const { routeId, delayMinutes } = body as {
      routeId?: string;
      delayMinutes?: number;
    };

    if (!routeId || !isValidId(routeId)) {
      return errorResponse(new ArgumentError("Invalid route ID"));
    }

    const maxMinutes =
      user.activeType === "Driver"
        ? DRIVER_MAX_DELAY_MINUTES
        : STUDENT_MAX_DELAY_MINUTES;
    const increment =
      user.activeType === "Driver"
        ? DRIVER_DELAY_MINUTE_INCREMENT
        : STUDENT_DELAY_MINUTE_INCREMENT;
    if (
      typeof delayMinutes !== "number" ||
      !Number.isInteger(delayMinutes) ||
      delayMinutes <= 0 ||
      delayMinutes > maxMinutes ||
      delayMinutes % increment !== 0
    ) {
      return errorResponse(
        new ArgumentError(
          `Delay must be in ${increment}-minute increments, up to ${maxMinutes} minutes.`,
        ),
      );
    }

    const route = await getRouteById(routeId, user.activeType);

    // Only the student who owns the ride can report a delay.
    if (
      (user.activeType === "Driver" ? route.driverId : route.student.id) !==
      user.userId
    ) {
      return errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      );
    }

    const updated = await delayRoute(
      routeId,
      delayMinutes,
      user.userId,
      user.activeType,
    );
    return NextResponse.json(routeResponseForRole(updated, user.activeType), {
      status: HTTP_STATUS_CODE.OK,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
