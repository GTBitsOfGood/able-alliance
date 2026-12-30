"use client";

import ConfirmActionModal from "@/components/ConfirmActionModal/ConfirmActionModal";

interface ScheduleApplyBarProps {
  assignmentCount: number;
  unassignedCount: number;
  edited: boolean;
  busy: boolean;
  stale: boolean;
  applying: boolean;
  confirmOpen: boolean;
  setConfirmOpen: (open: boolean) => void;
  apply: () => Promise<void>;
}

export default function ScheduleApplyBar({
  assignmentCount,
  unassignedCount,
  edited,
  busy,
  stale,
  applying,
  confirmOpen,
  setConfirmOpen,
  apply,
}: ScheduleApplyBarProps) {
  return (
    <>
      <footer
        className="sticky bottom-0 z-6 mt-auto flex items-center gap-[1.6rem] border-t border-t-grey-stroke-weak bg-solid-bg-base
          px-0 py-[1.6rem] shadow-[0_-1rem_1rem_var(--color-solid-bg-base)] max-tablet:flex-wrap max-tablet:gap-4"
      >
        <p className="flex-1 text-desktop-small text-grey-text-weak max-tablet:basis-full">
          Applies only the {assignmentCount} proposed{" "}
          {assignmentCount === 1 ? "ride" : "rides"}.
          {unassignedCount > 0 &&
            ` ${unassignedCount} unassigned ${unassignedCount === 1 ? "ride stays" : "rides stay"} in Rides.`}
        </p>
        <span className="text-desktop-small text-grey-stroke-strong max-tablet:max-w-[40%]">
          {edited
            ? "You have unsaved changes"
            : "Proposed assignments are not booked"}
        </span>
        <button
          className="cursor-pointer rounded-[0.4rem] border border-brand-text bg-brand-text px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-solid-bg-base enabled:hover:bg-brand-pressed disabled:cursor-not-allowed disabled:opacity-50 max-tablet:ml-auto"
          disabled={busy || stale || !assignmentCount}
          onClick={() => setConfirmOpen(true)}
        >
          Apply {assignmentCount} assignments
        </button>
      </footer>
      <ConfirmActionModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onConfirm={apply}
        title={`Apply ${assignmentCount} assignments?`}
        description="These proposed rides will be booked. Students and drivers will be notified according to their settings. Existing bookings will be kept."
        confirmLabel={`Apply ${assignmentCount} assignments`}
        confirmingLabel="Applying…"
        cancelLabel="Keep reviewing"
        variant="primary"
        confirming={applying}
        confirmDisabled={stale}
      />
    </>
  );
}
