import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/utils/userTypes";
import { authorizeRequest, readJsonBody, errorResponse } from "@/lib/apiRoute";
import { vehicleSchema } from "@/schemas/vehicle";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { createVehicle, getVehicles } from "@/services/vehicles";

export async function POST(req: NextRequest) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  try {
    const body = await readJsonBody(req);
    const parsed = vehicleSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error);
    }
    const vehicle = await createVehicle(parsed.data, user.userId);
    return NextResponse.json(vehicle, { status: HTTP_STATUS_CODE.CREATED });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function GET() {
  const { response } = await authorizeRequest();
  if (response) return response;
  try {
    const vehicles = await getVehicles();
    return NextResponse.json(vehicles);
  } catch (error) {
    return errorResponse(error);
  }
}
