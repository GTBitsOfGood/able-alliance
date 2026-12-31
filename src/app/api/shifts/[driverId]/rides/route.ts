import { NextRequest, NextResponse } from "next/server";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { scheduleRoute } from "@/services/routes";
import { isValidId } from "@/utils/ids";
import { z } from "zod";
import { HttpError, ArgumentError } from "@/utils/errors";

const bulkAssignmentSchema = z
  .object({
    rides: z
      .array(
        z
          .object({ rideId: z.string(), vehicleId: z.string().optional() })
          .strict(),
      )
      .min(1),
  })
  .strict();

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ driverId: string }> },
) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;

  const { driverId: rawDriverId } = await params;
  const driverId = rawDriverId.toLowerCase();
  if (!isValidId(driverId)) {
    return errorResponse(new ArgumentError("Invalid driver ID"));
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(new ArgumentError("Invalid JSON body"));
  }

  const parsedBody = bulkAssignmentSchema.safeParse(body);
  if (!parsedBody.success) {
    return errorResponse(parsedBody.error);
  }

  for (const r of parsedBody.data.rides) {
    if (!isValidId(r.rideId)) {
      return errorResponse(new ArgumentError(`Invalid rideId: ${r.rideId}`));
    }
    if (r.vehicleId !== undefined && !isValidId(r.vehicleId)) {
      return errorResponse(
        new ArgumentError(`Invalid vehicleId for ride ${r.rideId}`),
      );
    }
  }

  try {
    const results: Array<{ rideId: string; success: boolean; error?: string }> =
      [];

    for (const { rideId, vehicleId } of parsedBody.data.rides) {
      try {
        await scheduleRoute(rideId, driverId, vehicleId, user.userId);
        results.push({ rideId, success: true });
      } catch (error) {
        if (!(error instanceof HttpError) || error.statusCode >= 500)
          throw error;
        results.push({
          rideId,
          success: false,
          error: error instanceof Error ? error.message : "Assignment failed",
        });
      }
    }

    const allSucceeded = results.every((r) => r.success);
    return NextResponse.json(
      { results },
      { status: allSucceeded ? HTTP_STATUS_CODE.OK : 207 },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
