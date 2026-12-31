import { NextResponse } from "next/server";
import { db } from "@db";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";

import {
  estDateKey,
  formatEstDate,
  formatEstTime,
  estTimeStr,
} from "@/utils/dateEst";
import { SortDirection } from "@/types/table";

export async function GET() {
  const { response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;

  try {
    const shifts = await db.shift.findMany({
      where: { endsAt: { gt: new Date() } },
      include: { driver: true, vehicle: true },
      orderBy: { startsAt: SortDirection.Asc },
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
