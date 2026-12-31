import { editRouteSchema, rideReviewSchema } from "@/schemas/ride";
import { ArgumentError, HttpError } from "@/utils/errors";
import {
  acceptRideChange,
  declineRideChange,
  declineRideChangeKeepingOriginal,
  deleteRoute,
  getRouteById,
  proposeRideEdit,
} from "@/services/routes";
import { routeResponseForRole } from "@/lib/queries";
import { NextRequest, NextResponse } from "next/server";
import { errorResponse, authorizeRequest, readJsonBody } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { isValidId } from "@/utils/ids";
import { HTTP_STATUS_CODE } from "@/utils/consts";
import { RideReviewAction } from "@/types/api";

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
  try {
    const route = await getRouteById(id, user.activeType);
    // Only allow: Admin/SuperAdmin, or owner (student.id or driver.id matches userId)
    if (
      isAdmin(user.activeType) ||
      route.student?.id === user.userId ||
      route.driver?.id === user.userId
    ) {
      return NextResponse.json(route, { status: HTTP_STATUS_CODE.OK });
    }
    return errorResponse(
      new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  const { id } = await params;
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid route ID"));
  }
  try {
    await deleteRoute(id, user.userId);
    return NextResponse.json(
      { message: "Route deleted" },
      { status: HTTP_STATUS_CODE.OK },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, response } = await authorizeRequest();
  if (response) return response;

  const { id } = await params;

  if (!isValidId(id))
    return errorResponse(new ArgumentError("Invalid route ID"));
  try {
    const body = await readJsonBody(req, "Malformed request body");

    if (body && typeof body === "object" && "recurring" in body) {
      throw new ArgumentError(
        "Recurrence cannot be changed when editing a ride. Cancel the affected rides and submit a new request.",
      );
    }

    const isReview = body && typeof body === "object" && "action" in body;

    let route;
    if (!isReview) {
      route = await proposeRideEdit(id, user, editRouteSchema.parse(body));
    } else {
      const { action, changeId } = rideReviewSchema.parse(body);
      switch (action) {
        case RideReviewAction.Accept:
          route = await acceptRideChange(id, user, changeId);
          break;
        case RideReviewAction.Decline:
          route = await declineRideChange(id, user, changeId);
          break;
        case RideReviewAction.DeclineKeep:
          route = await declineRideChangeKeepingOriginal(id, user, changeId);
          break;
      }
    }

    return NextResponse.json(routeResponseForRole(route, user.activeType));
  } catch (error) {
    return errorResponse(error);
  }
}
