"use client";

import { useState } from "react";
import { studentInitials } from "@/utils/adminSchedule";
import BogButton from "@/components/BogButton/BogButton";
import ConfirmActionModal from "@/components/ConfirmActionModal/ConfirmActionModal";
import { useScheduleDrag, type TimeRequest } from "@/hooks/useScheduleDrag";
import ReviewValue from "@/components/ReviewValue/ReviewValue";

import { MINUTES_PER_DAY } from "@/utils/dateEst";
import {
  formatMinutes,
  formatMinuteRange,
  SERVICE_START_MINUTES,
  SERVICE_END_MINUTES,
} from "@/utils/rideTiming";
import type { AutoSchedulePlan, ScheduleRide } from "@/types/autoSchedule";

import { legendGroups, rideTiles } from "./scheduleTiles";
import ScheduleRideBlock from "./ScheduleRideBlock";
import styles from "./schedule.module.css";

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
  onReassign: (rideId: string, driverId: string) => Promise<void>;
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
  onEditTime,
  onRideClick,
}: ScheduleTimelineProps) {
  const hasUnassigned = rideRows.some((ride) => ride.kind === "unassigned");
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

  const drag = useScheduleDrag(start, duration, busy || stale, onReassign);
  const source = drag.target?.ride;
  const candidate = drag.target?.request;
  const pending = drag.pending;

  function spanStyle(from: number, to: number) {
    return { left: `${pct(from)}%`, width: `${pct(to) - pct(from)}%` };
  }

  return (
    <section className={styles.section} aria-label="Driver schedule">
      <div className={styles.sectionHeader}>
        <h3>{generated ? "Proposed Schedule" : "Daily Schedule"}</h3>
        <div
          className={styles.legend}
          role="group"
          aria-label="Schedule legend"
        >
          {legendGroups.map((group) => (
            <ul key={group.label} aria-label={group.label}>
              {group.tiles.map(({ label, style }) => (
                <li key={label}>
                  <i className={style} aria-hidden />
                  {label}
                </li>
              ))}
              {group.tiles.includes(rideTiles.change) && (
                <li>
                  <span className={styles.outlinePair} aria-hidden>
                    {group.tiles.map((tile) => (
                      <i
                        key={tile.label}
                        className={`${tile.style} ${styles.requestedSlot}`}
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
      <p className={styles.dragStatus} role="status" aria-live="polite">
        {validating
          ? "Checking shifts, travel time, ride conflicts, and vehicle requirements…"
          : candidate
            ? `${formatMinuteRange(candidate.start, candidate.dropoff)} · ${!candidate.valid ? "Outside trip window" : candidate.start === source?.start ? "Current time" : "Drop to preview a time request"}`
            : drag.target
              ? "Reassign driver at the current pickup time."
              : ""}
      </p>
      {!drivers.length && !hasUnassigned ? (
        <p className={styles.empty}>No rides or driver shifts on this day.</p>
      ) : (
        <div
          className={styles.timelineScroll}
          tabIndex={0}
          role="region"
          aria-label="Scrollable driver timeline"
        >
          <div
            className={styles.timeline}
            {...drag.gridEvents}
            style={{ minWidth: `${18 + (duration / 60) * HOUR_WIDTH_REM}rem` }}
          >
            <div className={styles.timelineRow}>
              <div className={styles.axisDriver}>
                {source ? (
                  <>
                    <b>Trip window</b>
                    {formatMinuteRange(
                      source.tripWindowStart,
                      source.tripWindowEnd,
                    )}
                  </>
                ) : (
                  "Driver"
                )}
              </div>
              <div className={styles.axis}>
                {hours.map((h) => (
                  <span key={h} style={{ left: `${pct(h)}%` }}>
                    {formatMinutes(h)}
                  </span>
                ))}
                {source && (
                  <div
                    className={styles.windowBand}
                    style={spanStyle(
                      source.tripWindowStart,
                      source.tripWindowEnd,
                    )}
                  />
                )}
                {candidate && (
                  <div
                    className={`${styles.pickupMarker} ${candidate.valid ? "" : styles.invalidTime}`}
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
                ? [{ id: "unassigned", name: "Unassigned", shifts: [] }]
                : []),
            ].map((driver) => {
              const rides = rideRows.filter((r) =>
                driver.id === "unassigned"
                  ? r.kind === "unassigned"
                  : r.kind !== "unassigned" && r.driverId === driver.id,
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
                  className={`${styles.timelineRow} ${drag.target?.driverId === driver.id && !candidate ? styles.dropTarget : ""}`}
                >
                  <div className={styles.driver}>
                    <strong>{driver.name}</strong>
                    <small>
                      {driver.shifts.length
                        ? driver.shifts
                            .map((s) => formatMinuteRange(s.start, s.end))
                            .join(", ")
                        : driver.id === "unassigned"
                          ? `${rides.length} awaiting assignment`
                          : "No shift today"}
                    </small>
                  </div>
                  <div
                    data-ride-track
                    className={`${styles.track} ${driver.id === "unassigned" ? styles.unassignedTrack : ""}`}
                    style={{
                      height: `${Math.max(1, lanes.length) * 7.2}rem`,
                    }}
                  >
                    {driver.shifts.map((shift) => (
                      <div
                        key={shift.start}
                        className={styles.shift}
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
                        className={styles.hourLine}
                        style={{ left: `${pct(hour)}%` }}
                      />
                    ))}
                    {source &&
                      drag.target?.driverId === driver.id &&
                      !candidate && (
                        <div
                          aria-hidden
                          className={styles.timeGhost}
                          style={{
                            ...spanStyle(source.start, source.end),
                            top: "0.4rem",
                          }}
                        >
                          {studentInitials(source.studentName)}
                        </div>
                      )}
                    {blocks.map(({ ride, position, preview }) => (
                      <div key={ride.id} className={styles.ridePair}>
                        <ScheduleRideBlock
                          ride={ride}
                          {...position}
                          disabled={
                            busy ||
                            stale ||
                            (ride.kind === "existing" &&
                              !scheduledIds.has(ride.id))
                          }
                          dragging={source?.id === ride.id}
                          onMoveStart={drag.begin}
                          onRideClick={onRideClick}
                        />
                        {candidate?.ride.id === ride.id && (
                          <div
                            aria-hidden
                            className={`${styles.timeGhost} ${candidate.valid ? "" : styles.invalidTime}`}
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
              <BogButton
                variant="secondary"
                size="large"
                className={styles.forceEdit}
                onClick={() => setConfirmForce(true)}
              >
                Force edit
              </BogButton>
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
          <div className={styles.requestTimes}>
            <div>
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
            <div>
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
