import { withShiftSchedulingLock } from "@/services/shifts";
import { isAdmin } from "@/utils/userTypes";
import { NextRequest, NextResponse } from "next/server";
import { formatMinutes, isServiceDate } from "@/utils/rideTiming";
import { isValidId } from "@/utils/ids";
import { authorizeRequest, errorResponse } from "@/lib/apiRoute";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { HttpError, ArgumentError, ConflictError } from "@/utils/errors";
import { scheduleRouteWhileLocked } from "@/services/routes";
import { type Assignment, applyAssignments } from "@/lib/applyAssignments";
import { planDay, AutoScheduleConflictError } from "@/lib/autoSchedule";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: NextRequest) {
  const { response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;

  const date = req.nextUrl.searchParams.get("date") ?? "";
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
    return badRequest(
      date ? `"${date}" is not a valid date.` : "Pick a date to schedule.",
      ["Use the date query parameter in YYYY-MM-DD format."],
    );
  }
  try {
    // An empty fixed assignment list returns the current day without proposing
    // bookings or running the solver. Generation remains an explicit action.
    const overview = req.nextUrl.searchParams.get("view") === "overview";
    if (!isServiceDate(date))
      return badRequest(
        "Paratransit operates Monday–Friday. Choose a weekday.",
      );
    return NextResponse.json(await planDay(date, overview ? [] : undefined));
  } catch (e) {
    console.error("[GET /api/routes/auto-schedule]", e);
    return errorResponse(e);
  }
}

function badRequest(error: string, details: string[] = []) {
  return errorResponse(new ArgumentError(error, details));
}

/** Returns field-level problems with a POST body, or [] when it is usable. */
function validateBody(body: unknown): string[] {
  if (!body || typeof body !== "object") return ["Body must be a JSON object."];
  const { date, assignments, validateOnly } = body as Record<string, unknown>;
  const problems: string[] = [];
  if (validateOnly !== undefined && typeof validateOnly !== "boolean")
    problems.push("validateOnly must be a boolean.");
  if (typeof date !== "string" || !DATE_RE.test(date))
    problems.push("date must be a string in YYYY-MM-DD format.");
  else if (Number.isNaN(Date.parse(`${date}T00:00:00Z`)))
    problems.push(`date "${date}" is not a real calendar date.`);
  else if (!isServiceDate(date))
    problems.push("Paratransit operates Monday–Friday. Choose a weekday.");
  if (!Array.isArray(assignments)) {
    problems.push("assignments must be an array.");
    return problems;
  }
  if (assignments.length === 0)
    problems.push("assignments must contain at least one assignment.");
  const seen = new Set<string>();
  assignments.forEach((a: unknown, i) => {
    const entry = (a ?? {}) as Record<string, unknown>;
    for (const field of ["rideId", "shiftId"] as const) {
      const id = entry[field];
      if (typeof id !== "string" || !isValidId(id))
        problems.push(`assignments[${i}].${field} must be a valid UUID.`);
    }
    if (typeof entry.rideId === "string") {
      if (seen.has(entry.rideId.toLowerCase()))
        problems.push(
          `assignments[${i}]: ride ${entry.rideId} is assigned more than once.`,
        );
      seen.add(entry.rideId.toLowerCase());
    }
  });
  return problems;
}

export async function POST(req: NextRequest) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return badRequest("Request body is not valid JSON.");
  }
  const problems = validateBody(body);
  if (problems.length) return badRequest("Invalid request.", problems);
  const {
    date,
    assignments: rawAssignments,
    validateOnly,
  } = body as {
    date: string;
    assignments: Assignment[];
    validateOnly?: boolean;
  };

  const assignments = rawAssignments.map((a) => ({
    rideId: a.rideId.toLowerCase(),
    shiftId: a.shiftId.toLowerCase(),
  }));
  try {
    if (validateOnly) {
      // Validate the entire draft against current bookings and each other.
      // This path never books rides, writes audit entries, or notifies users.
      await planDay(date, assignments);
      return NextResponse.json({ valid: true });
    }
    // Batches with different resources can still target the same rides.
    // Acquire route locks in a consistent order during apply.
    assignments.sort((a, b) => a.rideId.localeCompare(b.rideId));
    const results = await withShiftSchedulingLock(
      assignments.map((assignment) => assignment.shiftId),
      (tx, afterCommit) =>
        applyAssignments(date, assignments, tx, afterCommit, user.userId, {
          scheduleAssignment: scheduleRouteWhileLocked,
          planAssignments: planDay,
          formatPickup: formatMinutes,
        }),
    );
    return NextResponse.json({ results }, { status: HTTP_STATUS_CODE.OK });
  } catch (e) {
    if (
      e instanceof AutoScheduleConflictError ||
      (e instanceof HttpError && e.statusCode < 500)
    ) {
      return errorResponse(new ConflictError(e.message, e.details));
    }
    console.error("[POST /api/routes/auto-schedule]", e);
    return errorResponse(e);
  }
}
