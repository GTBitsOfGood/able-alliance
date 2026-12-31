import { NextRequest, NextResponse } from "next/server";
import { createLocation, getLocations } from "@/services/locations";
import { locationSchema } from "@/schemas/location";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { emitLocationsUpdate } from "@/lib/notifications/emitLocationsUpdate";
import { isAdmin } from "@/utils/userTypes";
import { authorizeRequest, readJsonBody, errorResponse } from "@/lib/apiRoute";

// GET /api/locations
// Retrieves all locations
export async function GET() {
  const { response } = await authorizeRequest();
  if (response) return response;
  try {
    const locations = await getLocations();

    return NextResponse.json(locations, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}

// POST /api/locations
// Creates a new location
export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  try {
    const body = await readJsonBody(request);
    const parsed = locationSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error);
    }

    const created = await createLocation(parsed.data, user.userId);
    emitLocationsUpdate();
    return NextResponse.json(created, { status: HTTP_STATUS_CODE.CREATED });
  } catch (e) {
    return errorResponse(e);
  }
}
