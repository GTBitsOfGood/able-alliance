import { NextResponse } from "next/server";
import { authorizeRequest, errorResponse } from "@/lib/apiRoute";
import { getShiftCoverage } from "@/services/shifts";
import { isAdmin } from "@/utils/userTypes";

export async function GET() {
  const { response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;

  try {
    return NextResponse.json(await getShiftCoverage());
  } catch (error) {
    return errorResponse(error);
  }
}
