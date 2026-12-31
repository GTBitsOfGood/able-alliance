import { ArgumentError, HttpError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { isValidId } from "@/utils/ids";
import { HTTP_STATUS_CODE } from "@/utils/consts";

import { getRouteById } from "@/services/routes";
import { getMessagesForRoute } from "@/services/messages";
import { UserType } from "@db/generated/enums";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, response } = await authorizeRequest();
  if (response) return response;
  const { id } = await params;
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid route ID"));
  }
  const routeId = id.toLowerCase();
  try {
    const route = await getRouteById(routeId, user.activeType);
    if (
      !isAdmin(user.activeType) &&
      !(
        user.activeType === UserType.Student &&
        route.student?.id === user.userId
      ) &&
      !(user.activeType === UserType.Driver && route.driver?.id === user.userId)
    ) {
      return errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      );
    }
    const messages = await getMessagesForRoute(routeId);
    return NextResponse.json(messages, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}
