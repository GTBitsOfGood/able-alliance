"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { Popover } from "radix-ui";
import { XIcon } from "@phosphor-icons/react";

import { RouteStatus } from "@db/generated/enums";
import type { ScheduleRide } from "@/types/autoSchedule";
import type { RideReviewAction } from "@/utils/reviewRideChange";
import { formatMinutes, formatMinuteRange } from "@/utils/rideTiming";

import ReviewValue from "@/components/ReviewValue/ReviewValue";
import RideStatusChip from "./RideStatusChip";
import styles from "./schedule.module.css";

export const ScheduleReviewContext = createContext<{
  disabled: boolean;
  requestReview: (ride: ScheduleRide, action: RideReviewAction) => void;
  undoTime: (id: string) => void;
} | null>(null);

interface ScheduleRidePreviewProps {
  ride: ScheduleRide;
  children: ReactElement;
  side?: "top" | "bottom";
  onViewAssignment?: () => void;
}

const dropoffTime = (time: number | null) =>
  time === null ? "No estimate" : formatMinutes(time);

export default function ScheduleRidePreview({
  ride,
  children,
  side = "top",
  onViewAssignment,
}: ScheduleRidePreviewProps) {
  const [mode, setMode] = useState<"hover" | "pinned" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function close() {
    window.clearTimeout(timer.current);
    setMode(null);
  }

  function leave() {
    window.clearTimeout(timer.current);
    if (mode === "hover") timer.current = window.setTimeout(close, 180);
  }

  const requested = ride.changeRequest?.requested;
  const windowLabel = formatMinuteRange(
    ride.tripWindowStart,
    ride.tripWindowEnd,
  );
  const review = useContext(ScheduleReviewContext);
  const proposed = requested ?? ride;

  return (
    <Popover.Root
      open={!!mode}
      onOpenChange={(open) => (open ? setMode("pinned") : close())}
    >
      <Popover.Trigger
        asChild
        onPointerEnter={(event) => {
          window.clearTimeout(timer.current);
          if (!mode && event.pointerType === "mouse" && !event.buttons)
            timer.current = window.setTimeout(() => setMode("hover"), 180);
        }}
        onPointerLeave={leave}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) {
            window.clearTimeout(timer.current);
            setMode("hover");
          }
        }}
        onClick={(event) => {
          window.clearTimeout(timer.current);
          if (mode === "hover" && !event.defaultPrevented) {
            event.preventDefault();
            setMode("pinned");
            content.current?.focus({ preventScroll: true });
          }
        }}
        onPointerDown={() => window.clearTimeout(timer.current)}
        onPointerMove={(event) => {
          if (event.buttons && mode) close();
        }}
      >
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          ref={content}
          className={styles.ridePreview}
          side={side}
          sideOffset={8}
          collisionPadding={12}
          aria-label={`Ride for ${ride.studentName}`}
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            if (mode === "hover") event.preventDefault();
          }}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onPointerEnter={() => window.clearTimeout(timer.current)}
          onPointerLeave={leave}
        >
          <div className={styles.previewHeader}>
            <h4>{ride.studentName}</h4>
            <Popover.Close aria-label="Close ride preview">
              <XIcon size={18} />
            </Popover.Close>
          </div>
          {ride.changeRequest ? (
            <RideStatusChip status={ride.changeRequest.status} />
          ) : (
            <span className={`${styles.chip} ${styles[ride.kind]}`}>
              {ride.kind === "existing"
                ? "Scheduled"
                : ride.kind === "proposed"
                  ? "Proposed"
                  : "Requested"}
            </span>
          )}
          <div className={styles.itinerary}>
            <div>
              <small>Pickup</small>
              <ReviewValue
                compact
                time
                label="pickup time"
                original={formatMinutes(ride.start)}
                proposed={formatMinutes(proposed.start)}
              />
              <ReviewValue
                compact
                label="pickup location"
                original={ride.pickupName}
                proposed={proposed.pickupName}
              />
            </div>
            <div>
              <small>Est. drop-off</small>
              <ReviewValue
                compact
                time
                label="drop-off time"
                original={dropoffTime(ride.estimatedDropoff)}
                proposed={dropoffTime(proposed.estimatedDropoff)}
              />
              <ReviewValue
                compact
                label="drop-off location"
                original={ride.dropoffName}
                proposed={proposed.dropoffName}
              />
            </div>
          </div>
          <dl className={styles.rideFacts}>
            <dt>Trip window</dt>
            <dd>
              <ReviewValue
                compact
                label="trip window"
                original={windowLabel}
                proposed={formatMinuteRange(
                  proposed.tripWindowStart,
                  proposed.tripWindowEnd,
                )}
              />
            </dd>
            {(ride.end !== ride.estimatedDropoff ||
              proposed.end !== proposed.estimatedDropoff) && (
              <>
                <dt>Reserved until</dt>
                <dd>
                  <ReviewValue
                    compact
                    label="reserved until"
                    original={formatMinutes(ride.end)}
                    proposed={formatMinutes(proposed.end)}
                  />
                </dd>
              </>
            )}
            <dt>Driver</dt>
            <dd>
              {ride.kind === "unassigned" ? "Unassigned" : ride.driverName}
            </dd>
            {ride.vehicleLabel && (
              <>
                <dt>Vehicle</dt>
                <dd>{ride.vehicleLabel}</dd>
              </>
            )}
            {ride.accommodations.length > 0 && (
              <>
                <dt>Accommodations</dt>
                <dd>{ride.accommodations.join(", ")}</dd>
              </>
            )}
          </dl>
          {ride.needsReview && ride.reason && (
            <p className={styles.reason}>{ride.reason}</p>
          )}
          {ride.changeRequest?.status ===
          RouteStatus.ActionRequiredByStudent ? (
            ride.changeRequest.local && review ? (
              <button
                className={styles.btnSecondary}
                onClick={() => {
                  close();
                  review.undoTime(ride.id);
                }}
              >
                Undo request
              </button>
            ) : (
              <p className={styles.help}>
                Waiting for the student to review these changes.
              </p>
            )
          ) : requested && ride.changeRequest?.id && review ? (
            <div className={styles.reviewActions}>
              <button
                disabled={review.disabled}
                className={styles.btnSecondary}
                onClick={() => {
                  close();
                  review.requestReview(ride, "decline_keep");
                }}
              >
                Deny
              </button>
              <button
                disabled={review.disabled}
                className={styles.btnPrimary}
                onClick={() => {
                  close();
                  review.requestReview(ride, "accept");
                }}
              >
                Accept
              </button>
              <button
                disabled={review.disabled}
                className={`${styles.btnSecondary} ${styles.btnDanger}`}
                onClick={() => {
                  close();
                  review.requestReview(ride, "decline");
                }}
              >
                Deny &amp; Cancel
              </button>
              <Link
                prefetch={false}
                className={styles.btnSecondary}
                href={`/rides/${ride.id}/edit`}
                onClick={close}
              >
                Propose Change
              </Link>
            </div>
          ) : ride.changeRequest ? (
            <Link
              prefetch={false}
              className={styles.btnPrimary}
              href={`/rides/${ride.id}${requested ? "/review" : ""}`}
            >
              {requested ? "Review changes" : "View ride"}
            </Link>
          ) : (
            <Popover.Close
              className={styles.btnSecondary}
              onClick={onViewAssignment}
            >
              View assignment
            </Popover.Close>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
