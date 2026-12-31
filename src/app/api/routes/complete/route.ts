import { ArgumentError, HttpError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import {
  authorizeRequest,
  errorResponse,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { isValidId } from "@/utils/ids";
import { completeRoute, getRouteById } from "@/services/routes";
import { routeResponseForRole } from "@/lib/queries";
import { HTTP_STATUS_CODE } from "@/utils/consts";
import { UserType } from "@db/generated/enums";

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest();
  if (response) return response;
  const { userId, activeType: type } = user;
  try {
    const body = await readJsonObjectBody(request, "Malformed request body");
    const { routeId } = body;
    if (!routeId) {
      return errorResponse(new ArgumentError("routeId is required"));
    }
    if (!isValidId(routeId)) {
      return errorResponse(new ArgumentError("Invalid routeId"));
    }
    if (type === UserType.Driver) {
      const route = await getRouteById(routeId, type);
      if (route.driver?.id !== userId) {
        return errorResponse(
          new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
        );
      }
    } else if (!isAdmin(type)) {
      return errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      );
    }
    const updated = await completeRoute(
      routeId,
      userId,
      type === UserType.Driver ? userId : undefined,
    );
    return NextResponse.json(routeResponseForRole(updated, type), {
      status: HTTP_STATUS_CODE.OK,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
