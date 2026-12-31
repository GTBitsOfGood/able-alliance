"use client";

import { useState } from "react";
import { studentInitials } from "@/utils/adminSchedule";
import Button from "@/components/ui/Button";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import { useScheduleDrag } from "@/hooks/admin/useScheduleDrag";
import ReviewValue from "@/components/ReviewValue";
import { MINUTES_PER_DAY } from "@/utils/dateEst";
import {
  formatMinutes,
  formatMinuteRange,
  SERVICE_START_MINUTES,
  SERVICE_END_MINUTES,
} from "@/utils/rideTiming";
import {
  ScheduleRideKind,
  type AutoSchedulePlan,
  type TimeRequest,
  type ScheduleRide,
  type ScheduleShift,
} from "@/types/autoSchedule";
import { legendGroups, rideTiles } from "@/styles/scheduleTiles";
import ScheduleRideBlock from "./ScheduleRideBlock";
import { UserType } from "@db/generated/enums";

const HOUR_WIDTH_REM = 26;

interface ScheduleTimelineProps {
  drivers: AutoSchedulePlan["drivers"];
  rideRows: ScheduleRide[];
  generated: boolean;
  scheduledIds: Set<string>;
  busy: boolean;
  stale: boolean;
  validating: boolean;
  onEditTime: (request: TimeRequest, force: boolean) => void;
  shifts: ScheduleShift[];
  onReassign: (rideId: string, shiftId: string) => Promise<void>;
  onRideClick: (rideId: string) => void;
}

export default function ScheduleTimeline({
  drivers,
  rideRows,
  generated,
  scheduledIds,
  busy,
  stale,
  validating,
  onReassign,
  shifts,
  onEditTime,
  onRideClick,
}: ScheduleTimelineProps) {
  const hasUnassigned = rideRows.some(
    (ride) => ride.kind === ScheduleRideKind.Unassigned,
  );
  const [confirmForce, setConfirmForce] = useState(false);
  const requestedSlots = rideRows.flatMap(
    (ride) => ride.changeRequest?.requested ?? [],
  );
  const spans = [
    ...drivers.flatMap((d) => d.shifts),
    ...rideRows,
    ...requestedSlots,
    ...rideRows.map((ride) => ({
      start: ride.tripWindowStart,
      end: ride.tripWindowEnd,
    })),
  ];
  const start = Math.min(
    SERVICE_START_MINUTES,
    ...spans.map((s) => Math.max(0, Math.floor(s.start / 60) * 60)),
  );
  const end = Math.max(
    SERVICE_END_MINUTES,
    ...spans.map((s) => Math.min(MINUTES_PER_DAY, Math.ceil(s.end / 60) * 60)),
  );
  const duration = end - start;
  const pct = (minute: number) =>
    ((Math.max(start, Math.min(end, minute)) - start) / duration) * 100;
  const firstHour = Math.ceil(start / 60) * 60;
  const hours = Array.from(
    { length: Math.ceil((end - firstHour) / 60) },
    (_, i) => firstHour + i * 60,
  );

  const drag = useScheduleDrag(
    start,
    duration,
    busy || stale,
    onReassign,
    shifts,
  );
  const source = drag.target?.ride;
  const candidate = drag.target?.request;
  const pending = drag.pending;

  function spanStyle(from: number, to: number) {
    return { left: `${pct(from)}%`, width: `${pct(to) - pct(from)}%` };
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-[1.2rem] last:pb-[3.2rem]"
      aria-label="Driver schedule"
    >
      <div className="@container sticky top-0 z-6 flex flex-wrap items-center justify-between gap-[1.6rem] gap-y-[1.2rem] bg-solid-bg-base py-[0.8rem]">
        <h3 className="font-heading text-desktop-heading-4 font-bold">
          {generated ? "Proposed Schedule" : "Daily Schedule"}
        </h3>
        <div
          className="flex flex-wrap items-center gap-x-[1.8rem] gap-y-4 font-paragraph font-medium text-grey-text-strong
            @max-[82rem]:flex-col @max-[82rem]:items-start @max-[50rem]:grid @max-[50rem]:w-full @max-[50rem]:grid-cols-[auto_1fr]"
          role="group"
          aria-label="Schedule legend"
        >
          {legendGroups.map((group) => (
            <ul
              className="flex flex-wrap items-center gap-x-[1.4rem] gap-y-[0.8rem] text-desktop-small @max-[50rem]:grid
                @min-[82rem]:not-first:border-l @min-[82rem]:not-first:border-grey-off-state @min-[82rem]:not-first:pl-[1.8rem]"
              key={group.label}
              aria-label={group.label}
            >
              {group.tiles.map(({ label, style }) => (
                <li className={legendItem} key={label}>
                  <i className={`${swatch} ${style}`} aria-hidden />
                  {label}
                </li>
              ))}
              {group.tiles.includes(rideTiles.change) && (
                <li className={legendItem}>
                  <span className="flex gap-[0.3rem]" aria-hidden>
                    {group.tiles.map((tile) => (
                      <i
                        key={tile.label}
                        className={`${swatch} ${tile.style} border-2! bg-transparent!`}
                      />
                    ))}
                  </span>
                  Requested time
                </li>
              )}
            </ul>
          ))}
        </div>
      </div>
      <span id="schedule-drag-help" className="sr-only">
        Drag along a row to change the pickup time. Proposed assignments can
        also move between drivers.
      </span>
      <p
        className="m-0 min-h-(--text-mobile-paragraph-2--line-height) text-mobile-paragraph-2 text-brand-text"
        role="status"
        aria-live="polite"
      >
        {validating
          ? "Checking shifts, travel time, ride conflicts, and vehicle requirements…"
          : candidate
            ? `${formatMinuteRange(candidate.start, candidate.dropoff)} · ${!candidate.valid ? "Outside trip window" : candidate.start === source?.start ? "Current time" : "Drop to preview a time request"}`
            : drag.target
              ? "Reassign driver at the current pickup time."
              : ""}
      </p>
      {!drivers.length && !hasUnassigned ? (
        <p className="rounded-[0.4rem] border border-grey-stroke-weak px-8 py-16 text-center text-grey-text-weak">
          No rides or driver shifts on this day.
        </p>
      ) : (
        <div
          className="max-h-224 max-w-full overflow-auto rounded-[0.8rem] border border-grey-stroke-weak"
          tabIndex={0}
          role="region"
          aria-label="Scrollable driver timeline"
        >
          <div
            {...drag.gridEvents}
            style={{ minWidth: `${18 + (duration / 60) * HOUR_WIDTH_REM}rem` }}
          >
            <div className="grid grid-cols-[18rem_1fr] first:sticky first:top-0 first:z-4">
              <div
                className="sticky left-0 z-5 flex h-[3.6rem] flex-col justify-center border-r border-r-grey-stroke-weak bg-brand-surface
                  px-[1.2rem] py-4 text-desktop-small whitespace-nowrap"
              >
                {source ? (
                  <>
                    <b>Trip window</b>
                    {formatMinuteRange(
                      source.tripWindowStart,
                      source.tripWindowEnd,
                    )}
                  </>
                ) : (
                  UserType.Driver
                )}
              </div>
              <div className="relative h-[3.6rem] overflow-hidden bg-brand-surface text-desktop-small">
                {hours.map((h) => (
                  <span
                    className="absolute inset-y-0 border-l border-grey-stroke-weak p-4 text-desktop-small font-semibold whitespace-nowrap text-grey-text-weak"
                    key={h}
                    style={{ left: `${pct(h)}%` }}
                  >
                    {formatMinutes(h)}
                  </span>
                ))}
                {source && (
                  <div
                    className="pointer-events-none absolute inset-y-0 border-x-2 border-b-4 bg-brand-stroke-weak text-brand-text"
                    style={spanStyle(
                      source.tripWindowStart,
                      source.tripWindowEnd,
                    )}
                  />
                )}
                {candidate && (
                  <div
                    className={`pointer-events-none absolute inset-y-0 flex items-center border-0 bg-brand-text px-[0.6rem] whitespace-nowrap text-solid-bg-base ${!candidate.valid ? "bg-status-red-text!" : ""}`}
                    style={{ left: `${pct(candidate.start)}%` }}
                  >
                    {formatMinutes(candidate.start)}
                  </div>
                )}
              </div>
            </div>
            {[
              ...drivers.map((d) => ({
                id: d._id,
                name: d.name,
                shifts: d.shifts,
              })),
              ...(hasUnassigned
                ? [
                    {
                      id: ScheduleRideKind.Unassigned,
                      name: "Unassigned",
                      shifts: [],
                    },
                  ]
                : []),
            ].map((driver) => {
              const isDropTarget =
                drag.target?.driverId === driver.id && !candidate;
              const rides = rideRows.filter((r) =>
                driver.id === ScheduleRideKind.Unassigned
                  ? r.kind === ScheduleRideKind.Unassigned
                  : r.kind !== ScheduleRideKind.Unassigned &&
                    r.shift?.driver.id === driver.id,
              );

              // Place real bookings first so previews never displace a ride.
              const lanes: { start: number; end: number }[][] = [];

              function place(slot: { start: number; end: number }) {
                let lane = lanes.findIndex((slots) =>
                  slots.every(
                    (other) =>
                      other.end <= slot.start || other.start >= slot.end,
                  ),
                );
                if (lane < 0) lane = lanes.push([]) - 1;
                lanes[lane].push(slot);
                const left = pct(slot.start);

                return { left, width: pct(slot.end) - left, lane };
              }

              const bookings = rides.map((ride) => ({
                ride,
                position: place(ride),
              }));
              const blocks = bookings.map(({ ride, position }) => {
                const requested = ride.changeRequest?.requested;
                return {
                  ride,
                  position,
                  preview: requested ? place(requested) : null,
                };
              });

              return (
                <div
                  key={driver.id}
                  role="group"
                  aria-label={`Schedule for ${driver.name}`}
                  data-driver-id={driver.id}
                  className="grid grid-cols-[18rem_1fr] first:sticky first:top-0 first:z-4"
                >
                  <div
                    className={`sticky left-0 z-3 flex flex-col justify-center gap-[0.2rem] border-r border-b border-grey-stroke-weak px-[1.2rem] py-4 ${isDropTarget ? "bg-brand-surface" : "bg-solid-bg-base"}`}
                  >
                    <strong className="text-mobile-paragraph-2 font-semibold">
                      {driver.name}
                    </strong>
                    <small className="text-desktop-small text-grey-text-weak">
                      {driver.shifts.length
                        ? driver.shifts
                            .map((s) => formatMinuteRange(s.start, s.end))
                            .join(", ")
                        : driver.id === ScheduleRideKind.Unassigned
                          ? `${rides.length} awaiting assignment`
                          : "No shift today"}
                    </small>
                  </div>
                  <div
                    data-ride-track
                    className={`relative overflow-hidden border-b border-grey-stroke-weak ${
                      driver.id === ScheduleRideKind.Unassigned
                        ? "bg-solid-bg-base"
                        : "bg-[#f2f4f8]"
                    } ${isDropTarget ? "after:pointer-events-none after:absolute after:inset-0 after:z-3 after:border-2 after:border-dashed after:border-brand-text after:bg-brand-fill" : ""}`}
                    style={{
                      height: `${Math.max(1, lanes.length) * 7.2}rem`,
                    }}
                  >
                    {driver.shifts.map((shift) => (
                      <div
                        key={shift.start}
                        className="absolute inset-y-0 bg-solid-bg-base"
                        style={{
                          left: `${pct(shift.start)}%`,
                          width: `${pct(shift.end) - pct(shift.start)}%`,
                        }}
                      />
                    ))}
                    {hours.map((hour) => (
                      <i
                        key={hour}
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 border-l border-l-grey-stroke-weak"
                        style={{ left: `${pct(hour)}%` }}
                      />
                    ))}
                    {source &&
                      drag.target?.driverId === driver.id &&
                      !candidate && (
                        <div
                          aria-hidden
                          className="pointer-events-none absolute z-3 grid h-[6.4rem] place-items-center overflow-hidden rounded-[0.4rem] bg-brand-surface p-[0.4rem] text-desktop-small font-semibold whitespace-nowrap text-brand-text [border:0.2rem_solid_currentColor]"
                          style={{
                            ...spanStyle(source.start, source.end),
                            top: "0.4rem",
                          }}
                        >
                          {studentInitials(source.studentName)}
                        </div>
                      )}
                    {blocks.map(({ ride, position, preview }) => (
                      <div
                        key={ride.id}
                        className="contents
                          [&:has([data-schedule-ride]:is(:hover,_:focus-visible,[data-state='open']))_[data-schedule-ride]:not(:hover,_:focus-visible,[data-state='open'])]:border-status-blue-text
                          [&:has([data-schedule-ride]:is(:hover,_:focus-visible,[data-state='open']))_[data-schedule-ride]:not(:hover,_:focus-visible,[data-state='open'])]:bg-brand-surface
                          [&:has([data-schedule-ride]:is(:hover,_:focus-visible,[data-state='open']))_[data-schedule-ride]:not(:hover,_:focus-visible,[data-state='open'])]:text-brand-text
                          [&:has([data-schedule-ride]:is(:hover,_:focus-visible,[data-state='open']))_[data-schedule-ride]:not(:hover,_:focus-visible,[data-state='open'])]:shadow-[inset_0_0_0_0.2rem_var(--color-status-blue-text)]"
                      >
                        <ScheduleRideBlock
                          ride={ride}
                          {...position}
                          disabled={
                            busy ||
                            stale ||
                            (ride.kind === ScheduleRideKind.Existing &&
                              !scheduledIds.has(ride.id))
                          }
                          dragging={source?.id === ride.id}
                          onMoveStart={drag.begin}
                          onRideClick={onRideClick}
                        />
                        {candidate?.ride.id === ride.id && (
                          <div
                            aria-hidden
                            className={`pointer-events-none absolute z-3 grid h-[6.4rem] place-items-center overflow-hidden rounded-[0.4rem] bg-brand-surface p-[0.4rem] text-desktop-small font-semibold whitespace-nowrap text-brand-text [border:0.2rem_solid_currentColor] ${!candidate.valid ? "bg-solid-bg-base! text-status-red-text!" : ""}`}
                            style={{
                              ...spanStyle(candidate.start, candidate.end),
                              top: `${position.lane * 7.2 + 0.4}rem`,
                            }}
                          >
                            {studentInitials(ride.studentName)}
                          </div>
                        )}
                        {preview && (
                          <ScheduleRideBlock
                            ride={ride}
                            {...preview}
                            preview
                            onRideClick={onRideClick}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
      {pending && (
        <ConfirmActionModal
          open
          key={confirmForce ? "force" : "request"}
          variant={confirmForce ? "destructive" : "primary"}
          title={
            confirmForce
              ? "Force edit this ride?"
              : "Request a new pickup time?"
          }
          description={
            confirmForce
              ? `This will move ${pending.ride.studentName}’s pickup from ${formatMinutes(pending.ride.start)} to ${formatMinutes(pending.start)} without their approval.`
              : `${pending.ride.studentName}’s current ride stays in place until they accept the new pickup time.`
          }
          cancelLabel={confirmForce ? "Back" : "Cancel"}
          confirmLabel={confirmForce ? "Confirm force edit" : "Request change"}
          confirmDisabled={busy || stale}
          leadingAction={
            !confirmForce && (
              <Button
                variant="secondary"
                size="large"
                className="border-[currentColor] text-status-red-text"
                onClick={() => setConfirmForce(true)}
              >
                Force edit
              </Button>
            )
          }
          onOpenChange={(open) => {
            if (open) return;
            if (confirmForce) setConfirmForce(false);
            else drag.dismiss();
          }}
          onConfirm={() => {
            onEditTime(pending, confirmForce);
            setConfirmForce(false);
            drag.dismiss();
          }}
        >
          <div className="grid grid-cols-2 gap-[1.6rem]">
            <div className="flex flex-col gap-[0.4rem] wrap-anywhere">
              Pickup
              <ReviewValue
                compact
                time
                label="pickup"
                original={formatMinutes(pending.ride.start)}
                proposed={formatMinutes(pending.start)}
              />
              {pending.ride.pickupName}
            </div>
            <div className="flex flex-col gap-[0.4rem] text-right wrap-anywhere">
              Est. drop-off
              <ReviewValue
                compact
                time
                label="drop-off"
                original={formatMinutes(
                  pending.dropoff - (pending.start - pending.ride.start),
                )}
                proposed={formatMinutes(pending.dropoff)}
              />
              {pending.ride.dropoffName}
            </div>
          </div>
          <p>
            Trip window ·{" "}
            {formatMinuteRange(
              pending.ride.tripWindowStart,
              pending.ride.tripWindowEnd,
            )}
          </p>
        </ConfirmActionModal>
      )}
    </section>
  );
}

const legendItem =
  "flex items-center gap-[0.6rem] whitespace-nowrap text-desktop-small";
const swatch = "h-[1.6rem] w-[1.8rem] flex-none rounded-[0.4rem]";
