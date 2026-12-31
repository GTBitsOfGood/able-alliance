import { NextRequest, NextResponse } from "next/server";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { ArgumentError } from "@/utils/errors";
import { parseCalendarDate } from "@/utils/dateEst";
import { shiftMutationSchema } from "@/schemas/shift";
import { getShiftPlanner, mutateShifts } from "@/services/shifts";

export async function GET(request: NextRequest) {
  const { response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;

  try {
    const raw = request.nextUrl.searchParams.get("week");

    if (
      !raw ||
      !/^\d{4}-\d{2}-\d{2}$/.test(raw) ||
      Number.isNaN(parseCalendarDate(raw).getTime())
    ) {
      throw new ArgumentError("A valid week date is required");
    }

    return NextResponse.json(await getShiftPlanner(raw));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;

  try {
    const parsed = shiftMutationSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) return errorResponse(parsed.error);

    return NextResponse.json(await mutateShifts(parsed.data, user.userId));
  } catch (error) {
    return errorResponse(error);
  }
}
