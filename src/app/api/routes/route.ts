import { NextRequest, NextResponse } from "next/server";
import {
  errorResponse,
  authorizeRequest,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { isValidId } from "@/utils/ids";
import { createRoute, getRouteById, getRoutes } from "@/services/routes";
import { createRideBatch, createRideSeries } from "@/services/rideSeries";
import { batchRideRequestSchema, createRouteSchema } from "@/schemas/ride";
import { recurrenceRequestSchema } from "@/schemas/rideSeries";
import { RouteStatus } from "@db/generated/client";
import { HTTP_STATUS_CODE } from "@/utils/consts";

import { ArgumentError, HttpError } from "@/utils/errors";
import { getRideTimingError } from "@/utils/rideTiming";
import { UserType } from "@db/generated/enums";

export async function GET(req: NextRequest) {
  const { user, response } = await authorizeRequest();
  if (response) return response;
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    // Get specific route by ID
    if (id) {
      if (!isValidId(id)) {
        return errorResponse(new ArgumentError("Invalid route ID"));
      }
      const route = await getRouteById(id, user.activeType);
      // Only allow: Admin/SuperAdmin, or owner (student.id or driver.id matches userId)
      if (
        isAdmin(user.activeType) ||
        (route.student && route.student.id === user.userId) ||
        (route.driver && route.driver.id === user.userId)
      ) {
        return NextResponse.json(route, { status: HTTP_STATUS_CODE.OK });
      }
      return errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      );
    }

    const { activeType: userType, userId: loggedInUserId } = user;

    // optional filters: ?student=ID | ?driver=ID | ?vehicle=ID | ?status=<RouteStatus> | ?start_time=<time> | ?end_time=<time>
    const studentParam = searchParams.get("student");
    const driver = searchParams.get("driver");
    const vehicleParam = searchParams.get("vehicle");
    const statusParam = searchParams.get("status");
    const startTime = searchParams.get("start_time");
    const endTime = searchParams.get("end_time");

    let studentFilter: string | undefined;

    if (userType === UserType.Student) {
      // actual Student check that makes it so they only see THEIR rides
      if (!isValidId(loggedInUserId)) {
        return errorResponse(new ArgumentError("Invalid student ID"));
      }
      studentFilter = loggedInUserId;
    } else if (studentParam) {
      // Admins / Drivers may filter by an explicit student id
      if (!isValidId(studentParam)) {
        return errorResponse(new ArgumentError("Invalid student ID"));
      }
      studentFilter = studentParam;
    } else {
      // Admins / Drivers without ?student can see all matching routes
      studentFilter = undefined;
    }
    if (driver && !isValidId(driver)) {
      return errorResponse(new ArgumentError("Invalid driver ID"));
    }
    if (vehicleParam && !isValidId(vehicleParam)) {
      return errorResponse(new ArgumentError("Invalid vehicle ID"));
    }

    if (
      statusParam &&
      !(Object.values(RouteStatus) as string[]).includes(statusParam)
    ) {
      return errorResponse(new ArgumentError("Invalid status"));
    }

    let startDate: Date | undefined;
    let endDate: Date | undefined;
    if (startTime) {
      startDate = new Date(startTime);
      if (Number.isNaN(startDate.getTime())) {
        return errorResponse(new ArgumentError("Invalid start_time"));
      }
    }
    if (endTime) {
      endDate = new Date(endTime);
      if (Number.isNaN(endDate.getTime())) {
        return errorResponse(new ArgumentError("Invalid end_time"));
      }
    }

    const routes = await getRoutes(
      {
        student: studentFilter,
        driver: driver ?? undefined,
        vehicle: vehicleParam ?? undefined,
        status: (statusParam as RouteStatus | null) ?? undefined,
        start_time: startDate,
        end_time: endDate,
      },
      user.activeType,
    );
    return NextResponse.json(routes, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest();
  if (response) return response;
  try {
    const body = await readJsonObjectBody(request, "Malformed request body");

    if ("rides" in body) {
      const batch = batchRideRequestSchema.safeParse(body);
      if (!batch.success) {
        return errorResponse(batch.error);
      }
      if (user.activeType !== UserType.Student) {
        return errorResponse(
          new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
        );
      }

      // Reject timing errors before creating any of the batch's rides.
      for (const [index, ride] of batch.data.rides.entries()) {
        const timingError = getRideTimingError(ride);
        if (timingError)
          throw new ArgumentError(`Ride #${index + 1}: ${timingError}`);
        if (
          ride.pickupLocation.toLowerCase() ===
          ride.dropoffLocation.toLowerCase()
        )
          throw new ArgumentError(
            `Ride #${index + 1}: Pickup and dropoff locations must differ.`,
          );
      }
      const created = await createRideBatch(
        batch.data.rides,
        user.userId,
        user.userId,
      );
      return NextResponse.json(created, { status: HTTP_STATUS_CODE.CREATED });
    }

    // `recurring` is a sibling of the route fields, not part of them —
    // createRouteSchema is strict, so split it off before parsing.
    const { recurring, ...routeFields } = body ?? {};

    // Use the authenticated student ID
    const routeData = {
      ...routeFields,
      student: user.userId,
    };

    const parsed = createRouteSchema.safeParse(routeData);
    if (!parsed.success) {
      return errorResponse(parsed.error);
    }

    if (!(
      user.activeType === UserType.Student &&
      user.userId === parsed.data.student
    )) {
      return errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      );
    }
    // seriesId is assigned by the recurring-ride job, never by a client.
    if (body.seriesId != null) {
      return errorResponse(
        new ArgumentError("seriesId cannot be set when creating a route"),
      );
    }
    // Driver and vehicle must not be set on create; use POST /api/routes/schedule instead.
    if (body.driver != null || body.vehicle != null) {
      return errorResponse(
        new ArgumentError(
          "driver and vehicle cannot be set when creating a route; use POST /api/routes/schedule to assign them after creation",
        ),
      );
    }

    let created;
    if (recurring != null) {
      const recurrence = recurrenceRequestSchema.safeParse(recurring);
      if (!recurrence.success) {
        return errorResponse(recurrence.error);
      }
      created = (
        await createRideSeries(parsed.data, recurrence.data, user.userId)
      ).firstRoute;
    } else {
      created = await createRoute(parsed.data, { actorId: user.userId });
    }
    return NextResponse.json(created, { status: HTTP_STATUS_CODE.CREATED });
  } catch (error) {
    return errorResponse(error);
  }
}
