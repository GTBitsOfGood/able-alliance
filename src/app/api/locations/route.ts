import { NextRequest, NextResponse } from "next/server";
import {
  createLocation,
  getLocations,
  setFavoriteLocation,
} from "@/services/locations";
import { UserType } from "@db/generated/enums";
import { favoriteLocationSchema, locationSchema } from "@/schemas/location";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { emitLocationsUpdate } from "@/lib/notifications/emitLocationsUpdate";
import { isAdmin } from "@/utils/userTypes";
import { authorizeRequest, readJsonBody, errorResponse } from "@/lib/apiRoute";

// GET /api/locations
// Retrieves all locations
export async function GET() {
  const { user, response } = await authorizeRequest();
  if (response) return response;
  try {
    const locations = await getLocations(
      user.activeType === UserType.Student ? user.userId : undefined,
    );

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

export async function PATCH(request: NextRequest) {
  const { user, response } = await authorizeRequest(
    (user) => user.activeType === UserType.Student,
  );
  if (response) return response;

  try {
    const input = favoriteLocationSchema.parse(await readJsonBody(request));
    await setFavoriteLocation(user.userId, input);
    return NextResponse.json(input);
  } catch (error) {
    return errorResponse(error);
  }
}
