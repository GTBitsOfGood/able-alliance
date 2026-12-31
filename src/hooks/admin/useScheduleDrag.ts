"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type MouseEvent,
} from "react";
import {
  ScheduleRideKind,
  type ScheduleRide,
  type ScheduleShift,
  type TimeRequest,
} from "@/types/autoSchedule";
import { belowDragThreshold, clamp, scrollAtEdge } from "@/utils/calendarDrag";
import { toast } from "react-toast";
import { estimateTravelMinutes } from "@/utils/rideScheduling";

type Preview = {
  ride: ScheduleRide;
  driverId: string;
  request: TimeRequest | null;
};

type Gesture = {
  ride: ScheduleRide;
  pointerId: number;
  x: number;
  y: number;
  anchor: number;
  track: HTMLElement;
  preview?: Preview;
};

export function useScheduleDrag(
  start: number,
  duration: number,
  disabled: boolean,
  onReassign: (rideId: string, shiftId: string) => Promise<void>,
  shifts: ScheduleShift[],
) {
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const [target, setTarget] = useState<Preview | null>(null);
  const [pending, setPending] = useState<TimeRequest | null>(null);

  function cancel() {
    gesture.current = null;
    setTarget(null);
  }

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") cancel();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);

  function begin(event: PointerEvent<HTMLButtonElement>, ride: ScheduleRide) {
    if (disabled || !event.isPrimary || event.button !== 0) return;
    const track = event.currentTarget.closest<HTMLElement>("[data-ride-track]");
    if (!track) return;

    suppressClick.current = false;
    gesture.current = {
      ride,
      track,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      anchor: event.clientX - track.getBoundingClientRect().left,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId || disabled) return;
    if (!drag.preview && belowDragThreshold(drag, event)) return;
    suppressClick.current = true;

    const grid = event.currentTarget;
    const scroll = grid.parentElement!;
    const bounds = scroll.getBoundingClientRect();
    const header = grid.firstElementChild!;
    const top = header.getBoundingClientRect().bottom;
    const left = header.firstElementChild!.getBoundingClientRect().right;
    scroll.scrollLeft += scrollAtEdge(event.clientX, left, bounds.right);
    scroll.scrollTop += scrollAtEdge(event.clientY, top, bounds.bottom);

    const { ride, track } = drag;
    const origin = ride.shift?.driver.id ?? ScheduleRideKind.Unassigned;
    let driverId = origin;
    if (ride.kind === ScheduleRideKind.Proposed) {
      const y = clamp(event.clientY, top, bounds.bottom - 1);
      const rows = grid.querySelectorAll<HTMLElement>("[data-driver-id]");
      const row = Array.from(rows).find(
        (item) => item.getBoundingClientRect().bottom > y,
      );
      const id = row?.dataset.driverId;
      if (id && id !== ScheduleRideKind.Unassigned) driverId = id;
    }

    // Reassignments keep the pickup time. Horizontal moves keep the driver.
    let request: TimeRequest | null = null;
    if (driverId === origin) {
      const rect = track.getBoundingClientRect();
      const delta = Math.round(
        ((event.clientX - rect.left - drag.anchor) * duration) / rect.width,
      );
      const pickup = clamp(
        ride.start + delta,
        start,
        start + duration - (ride.end - ride.start),
      );
      const dropoff =
        pickup +
        (ride.estimatedDropoff === null
          ? estimateTravelMinutes(ride.pickup, ride.dropoff)
          : ride.estimatedDropoff - ride.start);
      request = {
        ride,
        start: pickup,
        end: pickup + ride.end - ride.start,
        dropoff,
        valid: pickup >= ride.tripWindowStart && dropoff <= ride.tripWindowEnd,
      };
    }

    if (
      drag.preview?.driverId === driverId &&
      drag.preview.request?.start === request?.start
    )
      return;
    drag.preview = { ride, driverId, request };
    setTarget(drag.preview);
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    cancel();
    if (disabled || !drag.preview) return;
    const { driverId, request, ride } = drag.preview;
    if (!request) {
      const shift = shifts.find(
        (shift) =>
          shift.driver.id === driverId &&
          shift.start <= ride.start &&
          shift.end >= ride.end,
      );
      if (shift) void onReassign(ride.id, shift.id);
      else toast.warn("That driver has no shift covering the whole ride.");
    } else if (request.valid && request.start !== ride.start)
      setPending(request);
  }

  function onClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (suppressClick.current && event.detail > 0) {
      event.preventDefault();
      event.stopPropagation();
    }
    suppressClick.current = false;
  }

  return {
    target,
    pending,
    begin,
    gridEvents: {
      onPointerMove: move,
      onPointerUp: finish,
      onPointerCancel: cancel,
      onLostPointerCapture: cancel,
      onClickCapture,
    },
    dismiss: () => setPending(null),
  };
}
