import { ArgumentError, ForbiddenError } from "@/utils/errors";
import { NextResponse } from "next/server";
import { getAvailableShiftsForRoute } from "@/lib/autoSchedule";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { isValidId } from "@/utils/ids";
import type { AvailableShiftsResponse } from "@/types/api";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { user, response } = await authorizeRequest();
  if (response) return response;

  if (!isAdmin(user.activeType)) {
    return errorResponse(new ForbiddenError());
  }

  const { id } = await context.params;
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid route ID"));
  }

  try {
    const shifts = await getAvailableShiftsForRoute(id);
    return NextResponse.json({ shifts } satisfies AvailableShiftsResponse, {
      status: HTTP_STATUS_CODE.OK,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
