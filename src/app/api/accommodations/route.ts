import { NextRequest, NextResponse } from "next/server";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import {
  createAccommodation,
  getAccommodations,
} from "@/services/accommodations";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { z } from "zod";

export async function GET() {
  const { response } = await authorizeRequest();
  if (response) return response;
  try {
    const accommodations = await getAccommodations();
    return NextResponse.json(accommodations, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}

const createSchema = z.object({ label: z.string().min(1).max(200) });

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return errorResponse(parsed.error);
  }
  try {
    const created = await createAccommodation(parsed.data.label, user.userId);
    return NextResponse.json(created, { status: HTTP_STATUS_CODE.CREATED });
  } catch (error) {
    return errorResponse(error);
  }
}
