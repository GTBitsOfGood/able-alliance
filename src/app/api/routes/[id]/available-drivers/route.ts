import { HttpError, ArgumentError } from "@/utils/errors";
import { NextResponse } from "next/server";
import { getAvailableDriversForRoute } from "@/lib/autoSchedule";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { HTTP_STATUS_CODE } from "@/utils/consts";
import { isValidId } from "@/utils/ids";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { user, response } = await authorizeRequest();
  if (response) return response;

  if (!isAdmin(user.activeType)) {
    return errorResponse(
      new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
    );
  }

  const { id } = await context.params;
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid route ID"));
  }

  try {
    const driverIds = await getAvailableDriversForRoute(id);
    return NextResponse.json({ driverIds }, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}
