import { NextRequest, NextResponse } from "next/server";
import { RouteStatus } from "@db/generated/enums";
import { db } from "@db";
import { getUserFromRequest, isAdmin } from "@/utils/authUser";
import { ArgumentError, NotFoundError, errorResponse } from "@/utils/errors";
import { getUserById } from "@/server/actions/UserAction";
import { adminRouteInclude, withRouteAssignment } from "@/server/queries";
import {
  estDateKey,
  estTimeStr,
  formatEstDate,
  formatEstTime,
} from "@/utils/dateEst";
import { shiftDay, shiftInstant } from "@/utils/shiftCalendar";
import { isValidId } from "@/utils/ids";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ driverId: string }> },
) {
  const user = await getUserFromRequest().catch(() => null);

  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(user.activeType))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const { driverId } = await params;
    const date =
      request.nextUrl.searchParams.get("date") ?? estDateKey(new Date());

    if (!isValidId(driverId) || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      throw new ArgumentError("Invalid driver or date");

    const start = new Date(shiftInstant(date, "00:00"));
    const end = new Date(shiftInstant(shiftDay(date, 1), "00:00"));
    const window = { startsAt: { lt: end }, endsAt: { gt: start } };
    const driver = await getUserById(driverId, window);
    const { shifts } = driver;

    if (!shifts.length)
      throw new NotFoundError("No shift scheduled for this date");

    const routes = await db.route.findMany({
      where: {
        OR: [
          { shiftId: { in: shifts.map((s) => s.id) } },
          {
            status: RouteStatus.Requested,
            OR: shifts.map((s) => ({
              scheduledPickupTime: { gte: s.startsAt, lt: s.endsAt },
            })),
          },
        ],
      },
      include: adminRouteInclude,
      orderBy: { scheduledPickupTime: "asc" },
    });

    const assignments = routes.map(withRouteAssignment);
    const scheduledRoutes = assignments.filter((r) => r.shiftId !== null);
    const requestedRoutes = assignments.filter(
      (r) => r.status === RouteStatus.Requested,
    );

    return NextResponse.json({
      driver,
      date,
      dayName: formatEstDate(shifts[0].startsAt, { weekday: "long" }),
      shifts: shifts.map((shift) => ({
        id: shift.id,
        vehicle: shift.vehicle,
        startTime: estTimeStr(shift.startsAt),
        endTime: estTimeStr(shift.endsAt),
        startTimeLabel: formatEstTime(shift.startsAt),
        endTimeLabel: formatEstTime(shift.endsAt),
        shiftStartIso: shift.startsAt.toISOString(),
        shiftEndIso: shift.endsAt.toISOString(),
        scheduledRoutes: scheduledRoutes.filter((r) => r.shiftId === shift.id),
        requestedRoutes: requestedRoutes.filter(
          (r) =>
            r.scheduledPickupTime >= shift.startsAt &&
            r.scheduledPickupTime < shift.endsAt,
        ),
      })),
      scheduledRoutes,
      requestedRoutes,
    });
  } catch (error) {
    return errorResponse(error);
  }
}
