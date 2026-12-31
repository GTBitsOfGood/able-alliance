import {
  ScheduleRideKind,
  type AutoSchedulePlan,
  type ScheduleAssignment,
  type ScheduleRide,
} from "@/types/autoSchedule";

export function studentInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  return (
    parts[0].charAt(0) +
    (parts.length > 1 ? parts[parts.length - 1].charAt(0) : "")
  ).toUpperCase();
}

/** Combine saved rides and the current draft into rows shared by the table and timeline. */
export function buildScheduleRides(
  plan: AutoSchedulePlan | null,
  draft: ScheduleAssignment[],
  generated: boolean,
): ScheduleRide[] {
  const conflictNotes = new Map<string, string[]>();
  for (const conflict of plan?.doubleBookings ?? []) {
    for (const ride of conflict.rides) {
      conflictNotes.set(ride.id, [
        ...(conflictNotes.get(ride.id) ?? []),
        `Double-booked ${conflict.resource}: ${conflict.name}`,
      ]);
    }
  }

  for (const { ride, driverName } of plan?.offShiftBookings ?? []) {
    conflictNotes.set(ride.id, [
      ...(conflictNotes.get(ride.id) ?? []),
      `Outside ${driverName}'s shift`,
    ]);
  }

  const rideRows = [
    ...(plan?.drivers.flatMap((driver) =>
      driver.rides.map((ride) => {
        const assignment = draft.find((a) => a.rideId === ride.id);
        const shift = assignment
          ? (plan.shifts.find((shift) => shift.id === assignment.shiftId) ??
            null)
          : ride.shift;

        return {
          ...ride,
          shift,
          driverName: shift
            ? `${shift.driver.firstName} ${shift.driver.lastName}`
            : driver.name,
          reason: conflictNotes.get(ride.id)?.join(" · ") ?? "",
        };
      }),
    ) ?? []),
    ...(plan?.unassignedChanges.map((ride) => ({
      ...ride,
      kind: ScheduleRideKind.Unassigned as const,
      driverName: "—",
      reason: "",
    })) ?? []),
    ...(plan?.unassigned.map((ride) => ({
      ...ride,
      kind: ScheduleRideKind.Unassigned as const,
      driverName: "—",
      reason: generated ? ride.reason : "Awaiting assignment",
    })) ?? []),
  ].sort(
    (a, b) => a.start - b.start || a.studentName.localeCompare(b.studentName),
  );

  return rideRows.map((ride) => ({
    ...ride,
    needsReview:
      conflictNotes.has(ride.id) ||
      (generated &&
        ride.kind === ScheduleRideKind.Unassigned &&
        !ride.changeRequest),
  }));
}
