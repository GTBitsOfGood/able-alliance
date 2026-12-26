import { NextRequest, NextResponse } from "next/server";
import { getUserFromRequest } from "@/utils/authUser";
import { isValidId } from "@/utils/ids";
import { HTTP_STATUS_CODE } from "@/utils/consts";
import { getRouteById, delayRoute } from "@/server/actions/RouteAction";
import { routeResponseForRole } from "@/server/queries";
import { ArgumentError, errorResponse } from "@/utils/errors";
import {
  STUDENT_MAX_DELAY_MINUTES,
  STUDENT_DELAY_MINUTE_INCREMENT,
  DRIVER_MAX_DELAY_MINUTES,
  DRIVER_DELAY_MINUTE_INCREMENT,
} from "@/utils/consts";

export async function POST(request: NextRequest) {
  let user;
  try {
    user = await getUserFromRequest();
  } catch {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: HTTP_STATUS_CODE.UNAUTHORIZED },
    );
  }

  if (user.activeType !== "Student" && user.activeType !== "Driver") {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: HTTP_STATUS_CODE.FORBIDDEN },
    );
  }

  try {
    const body = await request.json().catch(() => {
      throw new ArgumentError("Malformed request body");
    });
    if (typeof body !== "object" || body === null || Array.isArray(body))
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: HTTP_STATUS_CODE.BAD_REQUEST },
      );
    const { routeId, delayMinutes } = body as {
      routeId?: string;
      delayMinutes?: number;
    };

    if (!routeId || !isValidId(routeId)) {
      return NextResponse.json(
        { error: "Invalid route ID" },
        { status: HTTP_STATUS_CODE.BAD_REQUEST },
      );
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
      return NextResponse.json(
        {
          error: `Delay must be in ${increment}-minute increments, up to ${maxMinutes} minutes.`,
        },
        { status: HTTP_STATUS_CODE.BAD_REQUEST },
      );
    }

    const route = await getRouteById(routeId, user.activeType);

    // Only the student who owns the ride can report a delay.
    if (
      (user.activeType === "Driver" ? route.driverId : route.student.id) !==
      user.userId
    ) {
      return NextResponse.json(
        { error: "Forbidden" },
        { status: HTTP_STATUS_CODE.FORBIDDEN },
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
