"use client";

import { RouteStatus } from "@db/generated/enums";
import { useRef } from "react";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import ScheduleDateNavigation from "@/components/admin/schedule/ScheduleDateNavigation";
import ScheduleSummary from "@/components/admin/schedule/ScheduleSummary";
import { ScheduleReviewContext } from "@/components/admin/schedule/ScheduleRidePreview";
import ScheduleTimeline from "@/components/admin/schedule/ScheduleTimeline";
import ScheduleAssignmentsTable from "@/components/admin/schedule/ScheduleAssignmentsTable";
import ScheduleApplyBar from "@/components/admin/schedule/ScheduleApplyBar";
import { formatMinutes } from "@/utils/rideTiming";
import { useAdminSchedule } from "@/hooks/admin/useAdminSchedule";
import { RideReviewAction } from "@/types/api";

export default function SchedulePage() {
  const schedule = useAdminSchedule();
  const tableRefs = useRef(new Map<string, HTMLTableRowElement>());

  function focusRide(rideId: string) {
    const row = tableRefs.current.get(rideId);
    row?.scrollIntoView({ behavior: "smooth", block: "center" });
    row?.focus({ preventScroll: true });
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[2.8rem] px-(--layout-admin-pad-x) pt-(--layout-content-pad-y) font-paragraph text-mobile-paragraph-2 text-grey-text-strong max-tablet:gap-8 [&_:is(button,input,select,a):focus-visible]:[outline:0.2rem_solid_var(--color-brand-text)] [&_:is(button,input,select,a):focus-visible]:outline-offset-2 [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-50">
      <ScheduleDateNavigation
        date={schedule.date}
        routes={schedule.routes}
        busy={schedule.busy}
        isAdmin={schedule.isAdmin}
        changeDate={schedule.changeDate}
      />
      <ScheduleSummary
        date={schedule.date}
        hasPlan={schedule.plan !== null}
        rideCount={schedule.rideRows.length}
        requestedCount={schedule.draft.length + schedule.unassignedCount}
        driverCount={
          schedule.drivers.filter((driver) => driver.shifts.length).length
        }
        generatedAt={schedule.generatedAt}
        generated={schedule.generated}
        loading={schedule.loading}
        generating={schedule.generating}
        busy={schedule.busy}
        isAdmin={schedule.isAdmin}
        onGenerate={schedule.generate}
        onRefresh={() => void schedule.load(schedule.date)}
      />
      {schedule.loading && (
        <div
          className="rounded-[0.4rem] border border-grey-stroke-weak px-8 py-16 text-center text-grey-text-weak"
          role="status"
        >
          {schedule.generating
            ? "Generating proposed assignments…"
            : "Loading daily schedule…"}
        </div>
      )}
      {!schedule.loading && !schedule.plan && (
        <div className="rounded-[0.4rem] border border-grey-stroke-weak px-8 py-16 text-center text-grey-text-weak">
          <p>Unable to load this day’s schedule.</p>
          <button
            className="cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => void schedule.load(schedule.date)}
          >
            Try again
          </button>
        </div>
      )}
      {!schedule.loading && schedule.plan && (
        <ScheduleReviewContext
          value={{
            disabled: schedule.busy || schedule.stale || !schedule.isAdmin,
            requestReview: (ride, action) =>
              schedule.setReviewAction({ ride, action }),
            undoTime: schedule.undoTime,
          }}
        >
          <ScheduleTimeline
            onEditTime={schedule.editTime}
            drivers={schedule.drivers}
            rideRows={schedule.rideRows}
            generated={schedule.generated}
            scheduledIds={
              new Set(
                schedule.routes
                  .filter((route) => route.status === RouteStatus.Scheduled)
                  .map((route) => route.id),
              )
            }
            busy={schedule.busy}
            stale={schedule.stale}
            validating={schedule.validating}
            onReassign={(rideId, driverId) =>
              schedule.updateAssignment(rideId, "driverId", driverId)
            }
            onRideClick={focusRide}
          />
          <ScheduleAssignmentsTable
            rideRows={schedule.rideRows}
            drivers={schedule.plan.drivers}
            vehicles={schedule.vehicles}
            generated={schedule.generated}
            busy={schedule.busy}
            stale={schedule.stale}
            tableRefs={tableRefs}
            onAssignmentChange={schedule.updateAssignment}
          />
        </ScheduleReviewContext>
      )}
      {schedule.generated && schedule.plan && (
        <ScheduleApplyBar
          assignmentCount={schedule.draft.length}
          unassignedCount={schedule.unassignedCount}
          edited={schedule.edited}
          busy={schedule.busy}
          stale={schedule.stale}
          applying={schedule.applying}
          confirmOpen={schedule.confirmOpen}
          setConfirmOpen={schedule.setConfirmOpen}
          apply={schedule.apply}
        />
      )}
      {schedule.reviewAction && (
        <ConfirmActionModal
          open
          onOpenChange={(open) => {
            if (!open) schedule.setReviewAction(null);
          }}
          onConfirm={() => {
            if (schedule.reviewAction)
              return schedule.decide(
                schedule.reviewAction.ride,
                schedule.reviewAction.action,
              );
          }}
          variant={
            schedule.reviewAction.action === RideReviewAction.Decline
              ? "destructive"
              : "primary"
          }
          title={
            schedule.reviewAction.action === RideReviewAction.Accept
              ? "Accept requested changes?"
              : schedule.reviewAction.action === RideReviewAction.DeclineKeep
                ? "Deny requested changes?"
                : "Deny changes and cancel ride?"
          }
          description={
            schedule.reviewAction.action === RideReviewAction.Accept
              ? `Accepting will update ${schedule.reviewAction.ride.studentName}’s ride to the requested details.`
              : schedule.reviewAction.action === RideReviewAction.DeclineKeep
                ? `Denying will keep ${schedule.reviewAction.ride.studentName}’s original ${formatMinutes(schedule.reviewAction.ride.start)} ride from ${schedule.reviewAction.ride.pickupName} to ${schedule.reviewAction.ride.dropoffName}.`
                : `Denying these changes will cancel ${schedule.reviewAction.ride.studentName}’s ${formatMinutes(schedule.reviewAction.ride.start)} ride from ${schedule.reviewAction.ride.pickupName} to ${schedule.reviewAction.ride.dropoffName}.`
          }
          confirmLabel={
            schedule.reviewAction.action === RideReviewAction.Accept
              ? "Accept changes"
              : schedule.reviewAction.action === RideReviewAction.DeclineKeep
                ? "Deny & keep original"
                : "Deny & cancel ride"
          }
          confirmingLabel={
            schedule.reviewAction.action === RideReviewAction.Accept
              ? "Accepting…"
              : schedule.reviewAction.action === RideReviewAction.DeclineKeep
                ? "Declining…"
                : "Cancelling…"
          }
          confirming={schedule.reviewing}
          confirmDisabled={schedule.busy || schedule.stale}
          cancelLabel="Go back"
        />
      )}
      <ConfirmActionModal
        open={schedule.pendingAction !== null}
        onOpenChange={(open) => {
          if (!open) schedule.dismissDiscard();
        }}
        onConfirm={schedule.confirmDiscard}
        title="Discard assignment changes?"
        description="Your assignment edits have not been applied. Continuing will discard these edits."
        confirmLabel={
          schedule.pendingAction?.type === "regenerate"
            ? "Discard and regenerate"
            : "Discard and change date"
        }
        cancelLabel="Keep editing"
      />
    </div>
  );
}
