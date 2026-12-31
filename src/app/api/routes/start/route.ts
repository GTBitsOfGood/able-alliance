import { ArgumentError, HttpError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import { isValidId } from "@/utils/ids";
import {
  errorResponse,
  authorizeRequest,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { getRouteById, startRoute } from "@/services/routes";
import { routeResponseForRole } from "@/lib/queries";
import { HTTP_STATUS_CODE } from "@/utils/consts";

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest();
  if (response) return response;
  try {
    const body = await readJsonObjectBody(request, "Malformed request body");
    const { routeId } = body;
    if (!routeId) {
      return errorResponse(new ArgumentError("routeId is required"));
    }
    if (!isValidId(routeId)) {
      return errorResponse(new ArgumentError("Invalid routeId"));
    }

    const route = await getRouteById(routeId, user.activeType);

    const driverId = route.driver?.id;

    if (!driverId || driverId !== user.userId) {
      return errorResponse(
        new HttpError(
          HTTP_STATUS_CODE.FORBIDDEN,
          "Forbidden: you are not the assigned driver for this route",
        ),
      );
    }

    const updated = await startRoute(routeId, user.userId);
    return NextResponse.json(routeResponseForRole(updated, user.activeType), {
      status: HTTP_STATUS_CODE.OK,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
