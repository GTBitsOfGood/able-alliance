import { ArgumentError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import {
  errorResponse,
  authorizeRequest,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import {
  deleteAccommodation,
  renameAccommodation,
} from "@/services/accommodations";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { isValidId } from "@/utils/ids";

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
    return errorResponse(new ArgumentError("Invalid accommodation ID"));
  }
  try {
    const body = await readJsonObjectBody(req);
    const newLabel = typeof body.label === "string" ? body.label.trim() : null;
    if (!newLabel) {
      return errorResponse(new ArgumentError("label is required"));
    }
    const updated = await renameAccommodation(id, newLabel, user.userId);
    return NextResponse.json(updated, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  const { id } = await params;
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid accommodation ID"));
  }
  try {
    await deleteAccommodation(id, user.userId);
    return NextResponse.json(
      { message: "Accommodation deleted" },
      { status: HTTP_STATUS_CODE.OK },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
