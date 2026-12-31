"use client";

import { shiftVehicleLabel } from "@/utils/shiftLabels";

import { type PointerEvent } from "react";
import { RouteStatus } from "@db/generated/enums";
import { routeStatusLabels } from "@/utils/routeStatus";
import { studentInitials } from "@/utils/adminSchedule";
import { formatMinutes } from "@/utils/rideTiming";
import { type ScheduleRide, ScheduleRideKind } from "@/types/autoSchedule";
import { rideTiles } from "@/styles/scheduleTiles";
import ScheduleRidePreview from "./ScheduleRidePreview";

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
    : ride.kind === ScheduleRideKind.Unassigned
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
        data-schedule-ride
        className={`@container absolute z-2 flex h-[6.4rem] min-w-[0.4rem] cursor-pointer flex-col justify-center rounded-[0.7rem] px-[0.2rem] py-[0.4rem] text-left text-desktop-small font-medium shadow-[0_0_0_1px_var(--color-solid-bg-base),0_1px_2px_rgb(24_55_119/10%)] hover:shadow-[0_0_0_0.2rem_var(--color-brand-stroke-strong)] data-[state=open]:shadow-[0_0_0_0.2rem_var(--color-brand-stroke-strong)] ${draggable ? "cursor-grab touch-none select-none active:cursor-grabbing" : ""} ${tileStyle ?? ""} ${preview ? "border-2! bg-transparent!" : ""} ${
          !preview &&
          ride.needsReview &&
          ride.kind !== ScheduleRideKind.Unassigned
            ? "[outline:0.2rem_solid_var(--color-status-red-text)] -outline-offset-2"
            : ""
        } ${dragging ? "opacity-50" : ""}`}
        data-movable={draggable ? "" : undefined}
        onPointerDown={(event) => {
          if (draggable) onMoveStart(event, ride);
        }}
        style={{
          left: `${left}%`,
          width: `${width}%`,
          top: `${lane * 7.2 + 0.4}rem`,
        }}
        aria-label={`${ride.studentName}, ${formatMinutes(start)}, ${preview ? "Requested time" : ride.changeRequest ? routeStatusLabels[ride.changeRequest.status] : ride.kind === ScheduleRideKind.Existing ? "scheduled" : ride.kind}. Preview ride`}
      >
        <span
          className="hidden text-center text-[1.3rem] leading-[1.8rem] font-bold @max-[10rem]:block
            @max-[2.4rem]:self-center @max-[2.4rem]:text-[1.1rem] @max-[2.4rem]:[text-orientation:upright] @max-[2.4rem]:[writing-mode:vertical-rl]"
          aria-hidden
        >
          {studentInitials(ride.studentName)}
        </span>
        <strong className="mx-[clamp(0rem,5cqi,0.6rem)] truncate text-[1.3rem] leading-[1.8rem] @max-[10rem]:hidden">
          {ride.studentName}
        </strong>
        <span className="mx-[clamp(0rem,5cqi,0.6rem)] truncate text-desktop-small tabular-nums @max-[10rem]:mx-0 @max-[10rem]:text-center @max-[5.6rem]:hidden">
          {formatMinutes(start)}
        </span>
        <small className="mx-[clamp(0rem,5cqi,0.6rem)] mt-[0.2rem] truncate text-desktop-small opacity-84 @max-[10rem]:hidden">
          {preview
            ? "Requested time"
            : ride.changeRequest
              ? label
              : ride.shift
                ? shiftVehicleLabel(ride.shift.vehicle)
                : label}
        </small>
      </button>
    </ScheduleRidePreview>
  );
}
