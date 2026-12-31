import { HttpError, ArgumentError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import {
  errorResponse,
  authorizeRequest,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { isValidId } from "@/utils/ids";
import { HTTP_STATUS_CODE } from "@/utils/consts";
import { getRouteById, markRouteMissing } from "@/services/routes";
import { routeResponseForRole } from "@/lib/queries";
import { UserType } from "@db/generated/enums";

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest();
  if (response) return response;

  if (user.activeType !== UserType.Driver) {
    return errorResponse(
      new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
    );
  }

  try {
    const body = await readJsonObjectBody(request, "Malformed request body");
    const { routeId } = body as { routeId?: string };

    if (!routeId || !isValidId(routeId)) {
      return errorResponse(new ArgumentError("Invalid route ID"));
    }

    const route = await getRouteById(routeId, user.activeType);

    // Validate caller is the assigned driver
    const driverId = route.driver?.id;
    if (!driverId || driverId !== user.userId) {
      return errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      );
    }

    const updated = await markRouteMissing(routeId, user.userId);
    return NextResponse.json(routeResponseForRole(updated, user.activeType), {
      status: HTTP_STATUS_CODE.OK,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
