"use client";

import type { PointerEvent } from "react";

import { RouteStatus } from "@db/generated/enums";
import { routeStatusLabels } from "@/utils/route-status";
import { studentInitials } from "@/utils/adminSchedule";
import { formatMinutes } from "@/utils/rideTiming";
import type { ScheduleRide } from "@/types/autoSchedule";

import { rideTiles } from "./scheduleTiles";
import ScheduleRidePreview from "./ScheduleRidePreview";
import styles from "./schedule.module.css";

interface ScheduleRideBlockProps {
  ride: ScheduleRide;
  left: number;
  width: number;
  lane: number;
  preview?: boolean;
  disabled?: boolean;
  dragging?: boolean;
  onMoveStart?: (
    event: PointerEvent<HTMLButtonElement>,
    ride: ScheduleRide,
  ) => void;
  onRideClick: (rideId: string) => void;
}

export default function ScheduleRideBlock({
  ride,
  left,
  width,
  lane,
  preview = false,
  disabled,
  dragging,
  onMoveStart,
  onRideClick,
}: ScheduleRideBlockProps) {
  const start =
    preview && ride.changeRequest?.requested
      ? ride.changeRequest.requested.start
      : ride.start;
  const tone = ride.changeRequest
    ? ride.changeRequest.status === RouteStatus.ActionRequiredByStudent
      ? "studentChange"
      : "change"
    : ride.kind === "unassigned"
      ? "requested"
      : ride.kind;
  const { style: tileStyle, label } = rideTiles[tone];
  const draggable =
    !preview && !disabled && !ride.changeRequest && !!onMoveStart;

  return (
    <ScheduleRidePreview
      ride={ride}
      side={preview && lane > 0 ? "bottom" : "top"}
      onViewAssignment={() => onRideClick(ride.id)}
    >
      <button
        aria-describedby={draggable ? "schedule-drag-help" : undefined}
        className={`${styles.ride} ${tileStyle} ${preview ? styles.requestedSlot : ""} ${!preview && ride.needsReview && ride.kind !== "unassigned" ? styles.conflict : ""} ${dragging ? styles.dragging : ""}`}
        data-movable={draggable ? "" : undefined}
        onPointerDown={(event) => {
          if (draggable) onMoveStart(event, ride);
        }}
        style={{
          left: `${left}%`,
          width: `${width}%`,
          top: `${lane * 7.2 + 0.4}rem`,
        }}
        aria-label={`${ride.studentName}, ${formatMinutes(start)}, ${preview ? "Requested time" : ride.changeRequest ? routeStatusLabels[ride.changeRequest.status] : ride.kind === "existing" ? "scheduled" : ride.kind}. Preview ride`}
      >
        <span className={styles.initials} aria-hidden>
          {studentInitials(ride.studentName)}
        </span>
        <strong className={styles.tileName}>{ride.studentName}</strong>
        <span className={styles.tileTime}>{formatMinutes(start)}</span>
        <small className={styles.tileDetail}>
          {preview
            ? "Requested time"
            : ride.changeRequest
              ? label
              : ride.vehicleLabel || label}
        </small>
      </button>
    </ScheduleRidePreview>
  );
}
