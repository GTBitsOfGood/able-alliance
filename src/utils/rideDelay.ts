export type RideDelay = {
  studentDelayMinutes?: number | null;
  driverDelayMinutes?: number | null;
};

export function getTotalDelayMinutes(ride: RideDelay): number {
  return (ride.studentDelayMinutes ?? 0) + (ride.driverDelayMinutes ?? 0);
}
