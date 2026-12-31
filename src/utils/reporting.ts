import {
  eachDayOfInterval,
  eachMonthOfInterval,
  format,
  isValid,
  subDays,
} from "date-fns";
import { fromZonedTime } from "date-fns-tz";
import { RouteStatus } from "@db/generated/enums";
import type { UserResponse } from "@/types/api";
import type { RouteEntry, VehicleEntry } from "@/types/admin";
import type {
  ActivityRow,
  DashboardBreakdown,
  DashboardDetailSection,
  DashboardEntity,
  LocationPair,
  LocationRow,
} from "@/types/reporting";
import {
  ActivityDirection,
  DashboardSection,
  ReportingPeriod,
} from "@/types/reportingEnums";
import {
  EST_TIME_ZONE,
  estDateKey,
  estTimeStr,
  parseCalendarDate,
} from "@/utils/dateEst";
import { getTotalDelayMinutes } from "@/utils/rideDelay";
import {
  formatMinutes,
  formatMinuteRange,
  isPickupInServiceHours,
  isServiceDate,
  SERVICE_END_MINUTES,
  SERVICE_START_MINUTES,
  timeToMinutes,
} from "@/utils/rideTiming";
import {
  PICKUP_INTERVAL_MINUTES,
  activityOutcomeKeys,
  outcomeByStatus,
  reportingPeriods,
} from "@/constants/reporting";

export function compareReportingTotals(
  current: number,
  previous: number,
  period: ReportingPeriod,
) {
  const label = reportingPeriods[period].singularLabel;

  return {
    value:
      previous === 0
        ? current === 0
          ? 0
          : null
        : (current - previous) / previous,
    increaseIsGood: true,
    description: `${current.toLocaleString()} in the selected ${label} vs ${previous.toLocaleString()} in the previous ${label}. Compares full reporting periods, including future scheduled rides.`,
  };
}

export function getReportingRange(view: string | null, date: string | null) {
  const period: ReportingPeriod =
    view === ReportingPeriod.Monthly || view === ReportingPeriod.Yearly
      ? view
      : ReportingPeriod.Weekly;
  const { start, shift } = reportingPeriods[period];
  const today = estDateKey(new Date());
  const parsedDate =
    date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? parseCalendarDate(date) : null;
  const anchor =
    date &&
    parsedDate &&
    isValid(parsedDate) &&
    format(parsedDate, "yyyy-MM-dd") === date &&
    date <= today
      ? date
      : today;
  const first = start(parseCalendarDate(anchor), { weekStartsOn: 1 });
  const end = shift(first, 1);
  const last = subDays(end, period === ReportingPeriod.Weekly ? 3 : 1);
  const firstKey = format(first, "yyyy-MM-dd");
  const previousStart = shift(first, -1);
  // Avoid year zero in report links.
  const previous =
    previousStart.getFullYear() > 0
      ? format(previousStart, "yyyy-MM-dd")
      : null;
  const nextKey = format(end, "yyyy-MM-dd");
  const next = nextKey <= today ? nextKey : null;

  let label: string;
  if (period === ReportingPeriod.Yearly) {
    label = format(first, "yyyy");
  } else if (period === ReportingPeriod.Monthly) {
    label = format(first, "MMMM yyyy");
  } else {
    const firstFormat =
      first.getFullYear() === last.getFullYear() ? "MMM d" : "MMM d, yyyy";
    const lastFormat =
      first.getMonth() === last.getMonth() ? "d, yyyy" : "MMM d, yyyy";
    label = `${format(first, firstFormat)}–${format(last, lastFormat)}`;
  }

  return {
    period,
    anchor,
    previous,
    next,
    current: firstKey <= today && today < nextKey,
    label,
    first,
    end,
    last,
  };
}

export function getPeriodRides(
  rides: RouteEntry[],
  { first, end }: ReturnType<typeof getReportingRange>,
) {
  const from = fromZonedTime(first, EST_TIME_ZONE);
  const until = fromZonedTime(end, EST_TIME_ZONE);

  return rides.flatMap((ride) => {
    const pickupTime = new Date(ride.scheduledPickupTime);
    if (pickupTime < from || pickupTime >= until) return [];

    const day = estDateKey(pickupTime);
    return isServiceDate(day) ? [{ ride, pickupTime, day }] : [];
  });
}

type PeriodRides = ReturnType<typeof getPeriodRides>;

export function summarizeRides(
  rides: PeriodRides,
  { period, first, last }: ReturnType<typeof getReportingRange>,
) {
  const monthlyBuckets = period === ReportingPeriod.Yearly;
  const interval = { start: first, end: last };
  const dates = monthlyBuckets
    ? eachMonthOfInterval(interval)
    : eachDayOfInterval(interval).filter((date) =>
        isServiceDate(format(date, "yyyy-MM-dd")),
      );
  const bucketKey = monthlyBuckets ? "yyyy-MM" : "yyyy-MM-dd";
  const labelFormat =
    period === ReportingPeriod.Yearly
      ? "MMM"
      : period === ReportingPeriod.Monthly
        ? "d"
        : "EEE, MMM d";
  const volume = new Map(
    dates.map((date) => [
      format(date, bucketKey),
      {
        label: format(date, labelFormat),
        fullLabel: format(date, monthlyBuckets ? "MMMM" : "EEE, MMM d"),
        count: 0,
      },
    ]),
  );
  const outcomes = { Completed: 0, Cancelled: 0, "No-show": 0, Open: 0 };
  const studentsServed = new Set<string>();
  const pickupsByTime = new Map<number, number>(
    Array.from(
      {
        length: Math.ceil(
          (SERVICE_END_MINUTES - SERVICE_START_MINUTES) /
            PICKUP_INTERVAL_MINUTES,
        ),
      },
      (_, index) => [
        SERVICE_START_MINUTES + index * PICKUP_INTERVAL_MINUTES,
        0,
      ],
    ),
  );
  const weekdayDemand = Array.from({ length: 5 }, () =>
    Array<number>(pickupsByTime.size).fill(0),
  );
  const total = rides.length;
  let needsAttention = 0;

  for (const { ride, pickupTime, day } of rides) {
    const bucket = volume.get(monthlyBuckets ? day.slice(0, 7) : day);
    if (bucket) bucket.count += 1;

    const outcome = outcomeByStatus[ride.status];
    outcomes[outcome] += 1;

    if (ride.status === RouteStatus.Completed)
      studentsServed.add(ride.studentId);
    if (
      ride.status === RouteStatus.Requested ||
      ride.status === RouteStatus.ActionRequiredByAdmin
    ) {
      needsAttention += 1;
    }

    const minuteOfDay = timeToMinutes(estTimeStr(pickupTime));
    if (isPickupInServiceHours(minuteOfDay)) {
      const index = Math.min(
        Math.floor(
          (minuteOfDay - SERVICE_START_MINUTES) / PICKUP_INTERVAL_MINUTES,
        ),
        pickupsByTime.size - 1,
      );
      const start = SERVICE_START_MINUTES + index * PICKUP_INTERVAL_MINUTES;
      pickupsByTime.set(start, (pickupsByTime.get(start) ?? 0) + 1);
      weekdayDemand[parseCalendarDate(day).getDay() - 1][index] += 1;
    }
  }

  const pickupTimes = [...pickupsByTime.entries()]
    .sort(([a], [b]) => a - b)
    .map(([minuteOfDay, count]) => ({
      minuteOfDay,
      count,
      label: formatMinutes(Math.max(minuteOfDay, SERVICE_START_MINUTES)),
      fullLabel: formatMinuteRange(
        Math.max(minuteOfDay, SERVICE_START_MINUTES),
        Math.min(minuteOfDay + PICKUP_INTERVAL_MINUTES, SERVICE_END_MINUTES),
      ),
    }));
  const peakCount = Math.max(0, ...pickupTimes.map(({ count }) => count));
  const peakTimes = pickupTimes.filter(
    ({ count }) => count > 0 && count === peakCount,
  );
  const finished = total - outcomes.Open;

  return {
    total,
    volume: [...volume.values()],
    outcomes,
    needsAttention,
    studentsServed: studentsServed.size,
    completionRate: finished ? outcomes.Completed / finished : null,
    pickupTimes,
    weekdayDemand,
    peakTimes,
    peakCount,
  };
}

function rankRows(a: { name: string; total: number }, b: typeof a) {
  return b.total - a.total || a.name.localeCompare(b.name);
}

export function userEntity(
  user: Pick<
    UserResponse,
    "id" | "firstName" | "lastName" | "preferredName" | "username"
  >,
): DashboardEntity {
  return {
    id: user.id,
    name: `${user.preferredName || user.firstName} ${user.lastName}`,
    detail: user.username,
  };
}

export function vehicleEntity({
  id,
  name,
  vehicleId,
}: Pick<VehicleEntry, "id" | "name" | "vehicleId">): DashboardEntity {
  return { id, name, detail: vehicleId };
}

function getActivityEntity(
  ride: RouteEntry,
  section: Exclude<DashboardDetailSection, DashboardSection.Locations>,
) {
  if (section === DashboardSection.Vehicles)
    return ride.shift?.vehicle ? vehicleEntity(ride.shift?.vehicle) : null;

  const user =
    section === DashboardSection.Students ? ride.student : ride.shift?.driver;
  return user ? userEntity(user) : null;
}

function summarizeLocations(
  rides: PeriodRides,
  directory: DashboardEntity[],
): LocationRow[] {
  const locations = new Map<string, LocationRow>();
  for (const { id, name, latitude, longitude } of directory) {
    locations.set(id, {
      id,
      name,
      latitude,
      longitude,
      total: 0,
      pickups: 0,
      dropoffs: 0,
    });
  }

  function recordStop(entity: DashboardEntity, direction: ActivityDirection) {
    const location = locations.get(entity.id) ?? {
      ...entity,
      total: 0,
      pickups: 0,
      dropoffs: 0,
    };
    location[direction] += 1;
    location.total += 1;
    locations.set(entity.id, location);
  }

  for (const { ride } of rides) {
    recordStop(ride.pickup, ActivityDirection.Pickups);
    recordStop(ride.dropoff, ActivityDirection.Dropoffs);
  }

  return [...locations.values()].sort(rankRows);
}

export function summarizeBreakdown(
  rides: PeriodRides,
  section: DashboardDetailSection,
  directory: DashboardEntity[],
): DashboardBreakdown {
  if (section === DashboardSection.Locations) {
    const pairs = new Map<string, LocationPair>();
    for (const { ride } of rides) {
      const id = `${ride.pickup.id}:${ride.dropoff.id}`;
      const pair = pairs.get(id) ?? {
        id,
        pickup: ride.pickup.name,
        dropoff: ride.dropoff.name,
        count: 0,
      };
      pair.count += 1;
      pairs.set(id, pair);
    }
    return {
      section,
      rows: summarizeLocations(rides, directory),
      pairs: [...pairs.values()].sort(
        (a, b) =>
          b.count - a.count ||
          a.pickup.localeCompare(b.pickup) ||
          a.dropoff.localeCompare(b.dropoff),
      ),
    };
  }

  type ActivityCounts = Omit<
    ActivityRow,
    "completedDays" | "completedParticipants"
  > & {
    completedDays: Set<string>;
    completedParticipants: Set<string>;
  };
  function emptyActivity(entity: DashboardEntity): ActivityCounts {
    return {
      ...entity,
      total: 0,
      statuses: Object.fromEntries(
        Object.values(RouteStatus).map((status) => [status, 0]),
      ) as Record<RouteStatus, number>,
      completed: 0,
      open: 0,
      cancelled: 0,
      studentCancelled: 0,
      noShows: 0,
      delayed: 0,
      delayMinutes: 0,
      completedDays: new Set<string>(),
      completedParticipants: new Set<string>(),
    };
  }
  const activity = new Map(
    directory.map((entity) => [entity.id, emptyActivity(entity)]),
  );
  let unassigned = 0;
  for (const { ride, day } of rides) {
    const entity = getActivityEntity(ride, section);
    if (!entity) {
      unassigned += 1;
      continue;
    }

    const row = activity.get(entity.id) ?? emptyActivity(entity);
    row.total += 1;
    row.statuses[ride.status] += 1;
    row[activityOutcomeKeys[outcomeByStatus[ride.status]]] += 1;

    if (section === DashboardSection.Students) {
      if (ride.status === RouteStatus.CancelledByStudent)
        row.studentCancelled += 1;
      if (getTotalDelayMinutes(ride) > 0) {
        row.delayed += 1;
        row.delayMinutes += getTotalDelayMinutes(ride);
      }
    } else if (ride.status === RouteStatus.Completed) {
      row.completedDays.add(day);
      const participant =
        section === DashboardSection.Drivers
          ? ride.studentId
          : ride.shift?.driverId;
      if (participant) row.completedParticipants.add(participant);
    }
    activity.set(entity.id, row);
  }

  return {
    section,
    rows: [...activity.values()].sort(rankRows).map((row) => ({
      ...row,
      completedDays: row.completedDays.size,
      completedParticipants: row.completedParticipants.size,
    })),
    total: rides.length - unassigned,
    unassigned,
  };
}
