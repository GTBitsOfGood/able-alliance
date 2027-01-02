import { locationUpdateSchema } from "@/schemas/location";
import { ArgumentError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import {
  archiveLocation,
  getLocationById,
  updateLocation,
} from "@/services/locations";
import { isValidId } from "@/utils/ids";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { emitLocationsUpdate } from "@/lib/notifications/emitLocationsUpdate";
import { isAdmin } from "@/utils/userTypes";
import { authorizeRequest, readJsonBody, errorResponse } from "@/lib/apiRoute";

// GET /api/locations/:id
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { response } = await authorizeRequest();
  if (response) return response;
  const { id } = await context.params; // Await params before accessing id
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid location ID"));
  }
  try {
    const location = await getLocationById(id);
    return NextResponse.json(location, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}

// DELETE /api/locations/:id
export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  const { id } = await context.params; // Await params before accessing id
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid location ID"));
  }
  try {
    await archiveLocation(id, user.userId);
    emitLocationsUpdate();
    return NextResponse.json(
      { message: "Location archived" },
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
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  const { id } = await params;
  if (!isValidId(id))
    return errorResponse(new ArgumentError("Invalid location ID"));

  try {
    const body = await readJsonBody(req);
    const parsed = locationUpdateSchema.safeParse(body);
    if (!parsed.success) return errorResponse(parsed.error);

    const updated = await updateLocation(id, parsed.data, user.userId);
    emitLocationsUpdate();
    return NextResponse.json(updated, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}
