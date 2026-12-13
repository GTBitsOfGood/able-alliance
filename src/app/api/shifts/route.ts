import { NextResponse } from "next/server";
import { db } from "@db";
import { getUserFromRequest, isAdmin } from "@/utils/authUser";
import { errorResponse } from "@/utils/errors";
import {
  estDateKey,
  formatEstDate,
  formatEstTime,
  estTimeStr,
} from "@/utils/dateEst";

export async function GET() {
  const user = await getUserFromRequest().catch(() => null);

  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!isAdmin(user.activeType))
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const shifts = await db.shift.findMany({
      where: { endsAt: { gt: new Date() } },
      include: { driver: true, vehicle: true },
      orderBy: { startsAt: "asc" },
    });

    return NextResponse.json(
      shifts.map((s) => ({
        id: s.id,
        driverId: s.driverId,
        driverName: `${s.driver.firstName} ${s.driver.lastName}`,
        date: estDateKey(s.startsAt),
        dateLabel: formatEstDate(s.startsAt, { month: "long", day: "numeric" }),
        dayName: formatEstDate(s.startsAt, { weekday: "long" }),
        startTime: formatEstTime(s.startsAt),
        endTime: formatEstTime(s.endsAt),
        startTime24: estTimeStr(s.startsAt),
        endTime24: estTimeStr(s.endsAt),
        vehicle: s.vehicle,
      })),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
