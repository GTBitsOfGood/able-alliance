import { ArgumentError, HttpError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import {
  authorizeRequest,
  errorResponse,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { isValidId } from "@/utils/ids";
import { cancelRoute, getRouteById } from "@/services/routes";
import { HTTP_STATUS_CODE } from "@/utils/consts";

import { RouteStatus, UserType } from "@db/generated/enums";
import { cancelRideSeriesFrom } from "@/services/rideSeries";
import { routeResponseForRole } from "@/lib/queries";
import { CancelScope } from "@/types/rideSeries";

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest();
  if (response) return response;
  const { userId, activeType: type } = user;
  try {
    const body = await readJsonObjectBody(request, "Malformed request body");
    const { routeId, scope = CancelScope.Single } = body;

    if (!routeId) {
      return errorResponse(new ArgumentError("routeId is required"));
    }
    if (!isValidId(routeId)) {
      return errorResponse(new ArgumentError("Invalid routeId"));
    }

    if (scope !== CancelScope.Single && scope !== CancelScope.Series) {
      return errorResponse(
        new ArgumentError('scope must be "single" or "series"'),
      );
    }

    const route = await getRouteById(routeId, type);

    // Ownership/role check
    if (type === UserType.Student) {
      if (route.student.id !== userId) {
        return errorResponse(
          new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
        );
      }
    } else if (!isAdmin(type)) {
      return errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      );
    }
    // Set cancellation status based on caller type
    const cancelStatus =
      type === UserType.Student
        ? RouteStatus.CancelledByStudent
        : RouteStatus.CancelledByAdmin;
    // "series" cancels this ride plus every later one and stops the series.
    const updated =
      scope === CancelScope.Series
        ? (await cancelRideSeriesFrom(routeId, cancelStatus, userId)).route
        : await cancelRoute(routeId, cancelStatus, userId);
    return NextResponse.json(routeResponseForRole(updated, type), {
      status: HTTP_STATUS_CODE.OK,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
