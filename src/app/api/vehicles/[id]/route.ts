import { ArgumentError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/utils/userTypes";
import { authorizeRequest, readJsonBody, errorResponse } from "@/lib/apiRoute";
import { isValidId } from "@/utils/ids";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { vehicleSchema } from "@/schemas/vehicle";
import {
  archiveVehicle,
  getVehicleById,
  updateVehicle,
} from "@/services/vehicles";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { response } = await authorizeRequest();
  if (response) return response;
  const { id } = await params;
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid vehicle ID"));
  }
  try {
    const vehicle = await getVehicleById(id);
    return NextResponse.json(vehicle, { status: HTTP_STATUS_CODE.OK });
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
    return errorResponse(new ArgumentError("Invalid vehicle ID"));
  }
  try {
    await archiveVehicle(id, user.userId);
    return NextResponse.json(
      { message: "Vehicle archived" },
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
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid vehicle ID"));
  }
  try {
    const body = await readJsonBody(req);
    const parsed = vehicleSchema.partial().safeParse(body);
    if (!parsed.success) {
      return errorResponse(parsed.error);
    }
    const updated = await updateVehicle(id, parsed.data, user.userId);
    return NextResponse.json(updated, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}
