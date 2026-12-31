import { ScheduleRideKind, type ScheduleRide } from "@/types/autoSchedule";

interface ScheduleStatusChipProps {
  kind: ScheduleRide["kind"];
  needsReview?: boolean;
}

export default function ScheduleStatusChip({
  kind,
  needsReview = false,
}: ScheduleStatusChipProps) {
  return (
    <span
      className={`inline-block rounded-[99rem] border border-transparent px-[1.2rem] py-[0.4rem] text-desktop-small whitespace-nowrap text-grey-text-strong ${
        needsReview || kind === ScheduleRideKind.Unassigned
          ? "bg-status-pink"
          : kind === ScheduleRideKind.Existing
            ? "bg-status-yellow"
            : "bg-brand-surface"
      }`}
    >
      {needsReview
        ? "Needs Review"
        : kind === ScheduleRideKind.Existing
          ? "Scheduled"
          : kind === ScheduleRideKind.Proposed
            ? "Proposed"
            : "Requested"}
    </span>
  );
}
