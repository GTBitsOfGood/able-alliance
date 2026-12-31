import { editRouteSchema, rideReviewSchema } from "@/schemas/ride";
import { ArgumentError, HttpError } from "@/utils/errors";
import { editOrAcceptRoute } from "@/services/routes";
import { routeResponseForRole } from "@/lib/queries";
import { NextRequest, NextResponse } from "next/server";
import { errorResponse, authorizeRequest, readJsonBody } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { isValidId } from "@/utils/ids";
import { deleteRoute, getRouteById } from "@/services/routes";
import { HTTP_STATUS_CODE } from "@/utils/consts";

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

    const review = isReview ? rideReviewSchema.safeParse(body) : null;

    const edit = !isReview ? editRouteSchema.safeParse(body) : null;

    if (review && !review.success) return errorResponse(review.error);
    if (edit && !edit.success) return errorResponse(edit.error);

    const route = await editOrAcceptRoute(
      id,
      user,
      edit?.success ? edit.data : null,
      review?.success ? review.data : undefined,
    );

    return NextResponse.json(routeResponseForRole(route, user.activeType));
  } catch (error) {
    return errorResponse(error);
  }
}
