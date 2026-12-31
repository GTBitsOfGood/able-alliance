import { addDays, format, startOfWeek } from "date-fns";
import { fromZonedTime, formatInTimeZone } from "date-fns-tz";
import {
  EST_TIME_ZONE,
  estDateKey,
  minutesFromEstDate,
  parseCalendarDate,
} from "./dateEst";
import { SERVICE_START_TIME, SERVICE_END_TIME } from "@/constants/ridePolicy";
import {
  formatMinuteRange,
  isServiceDate,
  SERVICE_HOURS_LABEL,
  SERVICE_START_MINUTES,
  SERVICE_END_MINUTES,
} from "./rideTiming";
import {
  type CalendarShift,
  type ShiftInput,
  type ShiftCoverageSummary,
} from "@/types/shifts";

export enum ShiftCoverage {
  Empty = "empty",
  Partial = "partial",
}

export const dateKey = (date: Date) => format(date, "yyyy-MM-dd");
export const shiftWeek = (date: string) =>
  dateKey(startOfWeek(parseCalendarDate(date), { weekStartsOn: 1 }));

export const shiftDay = (date: string, offset: number) =>
  dateKey(addDays(parseCalendarDate(date), offset));

export const shiftInstant = (date: string, time: string) =>
  fromZonedTime(`${date}T${time}:00`, EST_TIME_ZONE).toISOString();

export const shiftTime = (instant: string) =>
  formatInTimeZone(instant, EST_TIME_ZONE, "HH:mm");

export function copyShift(shift: ShiftInput): ShiftInput {
  const move = (instant: string) => {
    const day = formatInTimeZone(instant, EST_TIME_ZONE, "yyyy-MM-dd");

    return shiftInstant(shiftDay(day, 7), shiftTime(instant));
  };

  return {
    driverId: shift.driverId,
    vehicleId: shift.vehicleId,
    startsAt: move(shift.startsAt),
    endsAt: move(shift.endsAt),
  };
}

export function getShiftServiceError(
  shift: Pick<ShiftInput, "startsAt" | "endsAt">,
): string | null {
  const start = new Date(shift.startsAt);
  const end = new Date(shift.endsAt);

  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()))
    return "Enter valid shift dates and times.";

  const day = estDateKey(start);

  if (
    !isServiceDate(day) ||
    estDateKey(end) !== day ||
    start >= end ||
    start < new Date(shiftInstant(day, SERVICE_START_TIME)) ||
    end > new Date(shiftInstant(day, SERVICE_END_TIME))
  ) {
    return `Shifts must start and end on a weekday between ${SERVICE_HOURS_LABEL} Eastern.`;
  }

  return null;
}

export function coverageGaps(
  day: string,
  shifts: readonly { startsAt: string | Date; endsAt: string | Date }[],
) {
  const intervals = shifts
    .map((shift) => ({
      start: minutesFromEstDate(new Date(shift.startsAt), day),
      end: minutesFromEstDate(new Date(shift.endsAt), day),
    }))
    .sort((a, b) => a.start - b.start);

  const gaps: { start: number; end: number }[] = [];
  let covered = SERVICE_START_MINUTES;

  for (const { start, end } of intervals) {
    if (start >= SERVICE_END_MINUTES) break;
    if (start > covered) gaps.push({ start: covered, end: start });

    covered = Math.max(covered, end);
    if (covered >= SERVICE_END_MINUTES) break;
  }

  if (covered < SERVICE_END_MINUTES)
    gaps.push({ start: covered, end: SERVICE_END_MINUTES });

  return gaps;
}

export function shiftNotices({
  emptyDays,
  missingDays,
}: Pick<ShiftCoverageSummary, "emptyDays" | "missingDays">) {
  const partialDays = missingDays.filter((day) => !emptyDays.includes(day));
  const groups = [
    {
      kind: ShiftCoverage.Empty,
      dates: emptyDays,
      description: "without shifts",
    },
    {
      kind: ShiftCoverage.Partial,
      dates: partialDays,
      description: "with coverage gaps",
    },
  ] as const;

  return groups
    .filter((group) => group.dates.length > 0)
    .map(({ kind, dates, description }) => ({
      kind,
      dates,
      label: `${dates.length} ${dates.length === 1 ? "day" : "days"} ${description}`,
    }));
}

export function shiftConflicts(
  shifts: CalendarShift[],
  candidate: ShiftInput,
  originalId?: string,
) {
  const start = Date.parse(candidate.startsAt);
  const end = Date.parse(candidate.endsAt);
  if (!(start < end)) return [];

  return shifts.flatMap((shift) => {
    if (
      shift.id === originalId ||
      Date.parse(shift.startsAt) >= end ||
      Date.parse(shift.endsAt) <= start
    )
      return [];

    const driver = shift.driverId === candidate.driverId;
    const vehicle = shift.vehicleId === candidate.vehicleId;
    if (!driver && !vehicle) return [];

    const name = `${shift.driver.firstName} ${shift.driver.lastName}`;
    const startDate = new Date(shift.startsAt);
    const day = estDateKey(startDate);
    const when = formatMinuteRange(
      minutesFromEstDate(startDate, day),
      minutesFromEstDate(new Date(shift.endsAt), day),
    );

    const message =
      driver && vehicle
        ? `${name} and ${shift.vehicle.name} are booked ${when}.`
        : driver
          ? `${name} is booked ${when}.`
          : `${shift.vehicle.name} is booked by ${name} ${when}.`;

    return [{ id: shift.id, message }];
  });
}
