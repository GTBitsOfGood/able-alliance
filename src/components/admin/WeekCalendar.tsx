import { useRef, useState, useEffect, useMemo, type PointerEvent } from "react";
import { WarningIcon } from "@phosphor-icons/react";
import { format } from "date-fns";
import type { CalendarShift, ShiftInput } from "@/types/shifts";
import {
  estDateKey,
  minutesFromEstDate,
  parseCalendarDate,
} from "@/utils/dateEst";
import { toast } from "react-toast";
import { shiftConflicts, shiftInstant } from "@/utils/shiftCalendar";
import {
  formatMinutes,
  formatMinuteRange,
  minutesToTime,
  SERVICE_START_MINUTES as START,
  SERVICE_END_MINUTES as END,
} from "@/utils/rideTiming";
import styles from "./weekCalendar.module.css";

const slots = Array.from(
  { length: Math.ceil((END - START) / 30) },
  (_, i) => START + i * 30,
);

const percent = (minutes: number) => (minutes / (END - START)) * 100 + "%";

type CalendarBlock = { start: number; end: number; shift: CalendarShift };

function layoutDay(blocks: CalendarBlock[], preview: Preview | null) {
  // Replace the dragged shift in the layout while retaining its faded original.
  const items = blocks.map((block) =>
    block.shift.id === preview?.original?.id ? preview : block,
  );
  if (preview && !items.includes(preview)) items.push(preview);

  items.sort((a, b) => a.start - b.start);

  // Each group of overlapping shifts shares a set of equal-width columns.
  let columns: number[] = [];
  let groupEnd = 0;
  const placements = new Map<
    CalendarBlock | Preview,
    { index: number; columns: number[] }
  >();

  for (const item of items) {
    if (item.start >= groupEnd) columns = [];

    const free = columns.findIndex((end) => end <= item.start);
    const index = free === -1 ? columns.length : free;
    columns[index] = item.end;
    groupEnd = Math.max(groupEnd, item.end);
    placements.set(item, { index, columns });
  }

  // Reorder whole columns so crossing another shift's start time never
  // flips the preview to the other side or separates back-to-back shifts.
  const incoming = preview && placements.get(preview);

  if (preview && incoming && incoming.columns.length > 1) {
    const count = incoming.columns.length;
    const preferred = Math.min(count - 1, Math.floor(preview.anchorX * count));
    const order = Array.from({ length: count }, (_, index) => index);
    order.splice(incoming.index, 1);
    order.splice(preferred, 0, incoming.index);

    for (const slot of placements.values()) {
      if (slot.columns === incoming.columns)
        slot.index = order.indexOf(slot.index);
    }
  }

  function position(item: CalendarBlock | Preview) {
    const slot = placements.get(item);
    // Preserve the pickup width when the preview has no neighbors.
    if (preview && (!slot || (item === preview && slot.columns.length === 1))) {
      return { left: preview.left, width: preview.width };
    }

    const count = slot?.columns.length ?? 1;

    return {
      left: ((slot?.index ?? 0) / count) * 100 + "%",
      width: 100 / count + "%",
    };
  }

  return {
    events: blocks.map((block) => ({ ...block, ...position(block) })),
    position: preview && position(preview),
  };
}

type Range = { day: string; start: number; end: number };
type DragSource = {
  anchorX: number;
  original?: CalendarShift;
  left: string;
  width: string;
};
type Preview = Range &
  DragSource & {
    extension?: "start" | "end";
    addedMinutes: number;
    conflicts: ReturnType<typeof shiftConflicts>;
  };
type Gesture = DragSource & {
  mode: "create" | "move" | "start" | "end";
  initial: Range;
  anchor: number;
  x: number;
  y: number;
  pointerId: number;
  preview?: Preview;
};

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

function minuteAt(y: number, rect: DOMRect) {
  const offset = ((y - rect.top) / rect.height) * (END - START);

  return clamp(START + Math.round(offset / 15) * 15, START, END);
}

function dragRange(drag: Gesture, day: string, minute: number): Range {
  const { initial, anchor, mode } = drag;
  switch (mode) {
    case "create": {
      const start = Math.min(anchor, minute, END - 15);

      return { ...initial, start, end: Math.max(anchor, minute, start + 15) };
    }
    case "move": {
      const duration = initial.end - initial.start;
      const start = clamp(
        initial.start + minute - anchor,
        START,
        END - duration,
      );

      return { day, start, end: start + duration };
    }
    case "start":
      return { ...initial, start: Math.min(initial.end - 15, minute) };
    case "end":
      return { ...initial, end: Math.max(initial.start + 15, minute) };
  }
}

function times({ day, start, end }: Range) {
  return {
    startsAt: shiftInstant(day, minutesToTime(start)),
    endsAt: shiftInstant(day, minutesToTime(end)),
  };
}

function ShiftDetails({ shift, time }: { shift: CalendarShift; time: string }) {
  return (
    <span className={styles.details}>
      <strong>
        {shift.driver.firstName} {shift.driver.lastName}
      </strong>
      <span>{shift.vehicle.name}</span>
      <span>{time}</span>
    </span>
  );
}

export default function WeekCalendar({
  days,
  colors,
  driverId,
  disabled,
  onCreate,
  onEdit,
  onChange,
}: {
  days: {
    day: string;
    shifts: CalendarShift[];
    gaps: { start: number; end: number }[];
  }[];
  colors: ReadonlyMap<string, string>;
  driverId: string;
  disabled: boolean;
  onCreate: (range: Pick<ShiftInput, "startsAt" | "endsAt">) => void;
  onEdit: (shift: CalendarShift) => void;
  onChange: (original: CalendarShift, shift: ShiftInput) => Promise<void>;
}) {
  function eventColor(id: string) {
    return { "--driver-color": colors.get(id) ?? "var(--color-brand-accent)" };
  }

  const gesture = useRef<Gesture | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);

  const calendarDays = useMemo(
    () =>
      days.map(({ day, shifts, gaps }) => {
        const visible = driverId
          ? shifts.filter((s) => s.driverId === driverId)
          : shifts;

        return {
          day,
          gaps,
          count: shifts.length,
          blocks: visible.map((shift) => ({
            shift,
            start: minutesFromEstDate(new Date(shift.startsAt), day),
            end: minutesFromEstDate(new Date(shift.endsAt), day),
          })),
        };
      }),
    [days, driverId],
  );

  function cancel() {
    gesture.current = null;
    setPreview(null);
  }

  useEffect(() => {
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") cancel();
    }

    window.addEventListener("keydown", escape);

    return () => window.removeEventListener("keydown", escape);
  }, []);

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (disabled || !event.isPrimary || event.button !== 0) return;

    const target = event.target as HTMLElement;
    const column = target.closest<HTMLElement>("[data-day]");
    const day = column?.dataset.day;
    if (!column || !day) return;

    const button = target.closest<HTMLElement>("[data-event]");
    if (button && !button.hasAttribute("data-movable")) return;

    const original = button
      ? days
          .find((d) => d.day === day)
          ?.shifts.find((s) => s.id === button.dataset.event)
      : undefined;

    const edge = target.dataset.edge;
    const bounds = column.getBoundingClientRect();
    const anchor = minuteAt(event.clientY, bounds);
    const source = button?.getBoundingClientRect();
    const anchorX =
      source && source.width < bounds.width - 2
        ? source.left + source.width / 2
        : event.clientX;

    const initial = {
      day,
      start: original
        ? minutesFromEstDate(new Date(original.startsAt), day)
        : anchor,
      end: original
        ? minutesFromEstDate(new Date(original.endsAt), day)
        : Math.min(anchor + 60, END),
    };

    gesture.current = {
      original,
      anchorX: clamp((anchorX - bounds.left) / bounds.width, 0, 1),
      left: button?.style.left ?? "0%",
      width: button?.style.width ?? "100%",
      initial,
      anchor,
      mode: !original
        ? "create"
        : edge === "start" || edge === "end"
          ? edge
          : "move",
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (
      !drag.preview &&
      Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 5
    )
      return;

    const grid = event.currentTarget;
    const scroll = grid.parentElement!;
    const bounds = scroll.getBoundingClientRect();
    if (event.clientY > bounds.bottom - 32) scroll.scrollTop += 12;
    if (event.clientY < bounds.top + 72) scroll.scrollTop -= 12;

    const rect = grid
      .querySelector<HTMLElement>("[data-day]")!
      .getBoundingClientRect();

    const { day } =
      days[
        clamp(
          Math.floor((event.clientX - rect.left) / rect.width),
          0,
          days.length - 1,
        )
      ];

    const next = dragRange(drag, day, minuteAt(event.clientY, rect));

    if (
      next.day === drag.preview?.day &&
      next.start === drag.preview.start &&
      next.end === drag.preview.end
    )
      return;

    const edge =
      drag.mode === "start" || drag.mode === "end" ? drag.mode : undefined;

    const candidate = {
      ...times(next),
      driverId: drag.original?.driverId ?? driverId,
      vehicleId: drag.original?.vehicleId ?? "",
    };

    const conflicts = shiftConflicts(
      days.find((d) => d.day === next.day)?.shifts ?? [],
      candidate,
      drag.original?.id,
    );

    drag.preview = {
      ...next,
      // Full-width shifts enter a new day from the side they came from.
      anchorX:
        drag.width !== "100%" || next.day === drag.initial.day
          ? drag.anchorX
          : next.day > drag.initial.day
            ? 0
            : 1,
      conflicts,
      extension: edge,
      addedMinutes: edge
        ? next.end - next.start - (drag.initial.end - drag.initial.start)
        : 0,
      original: drag.original,
      left: drag.left,
      width: drag.width,
    };
    setPreview(drag.preview);
  }

  function finish(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;

    cancel();
    if (disabled) return;

    const { original, preview, initial } = drag;

    if (!preview) {
      if (original) onEdit(original);
      else
        onCreate(
          times({ ...initial, start: Math.min(initial.start, END - 15) }),
        );

      return;
    }

    if (!original) return onCreate(times(preview));
    if (preview.conflicts.length) {
      toast.warn(preview.conflicts[0].message);

      return;
    }

    if (
      preview.day !== initial.day ||
      preview.start !== initial.start ||
      preview.end !== initial.end
    ) {
      void onChange(original, {
        ...times(preview),
        driverId: original.driverId,
        vehicleId: original.vehicleId,
      });
    }
  }

  const today = estDateKey(new Date());

  return (
    <div className={styles.calendar}>
      <div role="status" className={styles.conflictNotice}>
        {preview?.conflicts.slice(0, 2).map(({ id, message }) => (
          <div key={id}>{message}</div>
        ))}
        {preview && preview.conflicts.length > 2 && (
          <div>+{preview.conflicts.length - 2} more</div>
        )}
      </div>
      <div className={styles.weekScroll}>
        <div
          className={styles.weekGrid}
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={finish}
          onPointerCancel={cancel}
          onLostPointerCapture={cancel}
        >
          <div className={styles.weekHeading} aria-hidden="true" />
          {calendarDays.map(({ day, count, blocks, gaps }) => {
            return (
              <div
                key={day}
                className={styles.weekHeading}
                title={
                  !count
                    ? "No shifts"
                    : gaps.length
                      ? "Uncovered: " +
                        gaps
                          .map((g) => formatMinuteRange(g.start, g.end))
                          .join(", ")
                      : undefined
                }
                aria-current={day === today ? "date" : undefined}
              >
                <span className={styles.dayName}>
                  {format(parseCalendarDate(day), "EEE, MMM d")}
                  {(!count || gaps.length > 0) && (
                    <WarningIcon
                      weight="fill"
                      size={16}
                      className={!count ? styles.empty : styles.partial}
                      aria-label={!count ? "No shifts" : "Coverage gaps"}
                      role="img"
                    />
                  )}
                </span>
                <small>
                  {driverId && count > 0 ? `${blocks.length} of ` : null}
                  {count} {count === 1 ? "shift" : "shifts"}
                </small>
              </div>
            );
          })}
          <div className={styles.timeAxis}>
            {slots
              .filter((t) => t === START || t % 60 === 0)
              .map((t) => (
                <span key={t} style={{ top: percent(t - START) }}>
                  {formatMinutes(t)}
                </span>
              ))}
          </div>
          {calendarDays.map(({ day, count, gaps, blocks }) => {
            const { events, position } = layoutDay(
              blocks,
              preview?.day === day ? preview : null,
            );

            return (
              <div
                key={day}
                className={styles.weekColumn}
                data-day={day}
                data-empty={!count || undefined}
                aria-current={day === today ? "date" : undefined}
              >
                {slots.map((t) => (
                  <button
                    key={t}
                    disabled={disabled}
                    className={styles.slot}
                    style={{ height: percent(Math.min(30, END - t)) }}
                    aria-label={`Add shift on ${day} at ${formatMinutes(t)}`}
                    onClick={(e) =>
                      e.detail === 0 &&
                      onCreate({
                        startsAt: shiftInstant(day, minutesToTime(t)),
                        endsAt: shiftInstant(
                          day,
                          minutesToTime(Math.min(t + 60, END)),
                        ),
                      })
                    }
                  />
                ))}
                {gaps.map(({ start, end }) => (
                  <div
                    className={styles.gap}
                    key={start}
                    role="img"
                    aria-label={`No coverage on ${day} from ${formatMinuteRange(start, end)}`}
                    style={{
                      top: percent(start - START),
                      height: percent(end - start),
                    }}
                  >
                    {count > 0 && <span>{formatMinuteRange(start, end)}</span>}
                  </div>
                ))}
                {events.map(({ shift, start, end, left, width }) => {
                  const name =
                    shift.driver.firstName + " " + shift.driver.lastName;

                  const time = formatMinuteRange(start, end);
                  const movable =
                    !shift._count.routes &&
                    new Date(shift.startsAt) > new Date();

                  return (
                    <button
                      key={shift.id}
                      data-event={shift.id}
                      data-conflict={
                        preview?.conflicts.some((c) => c.id === shift.id) ||
                        undefined
                      }
                      data-movable={movable || undefined}
                      data-dragging={
                        preview?.original?.id === shift.id || undefined
                      }
                      disabled={disabled}
                      className={styles.event}
                      title={`${name} · ${time} · ${shift.vehicle.name}`}
                      style={{
                        ...eventColor(shift.driverId),
                        top: percent(start - START),
                        height: percent(end - start),
                        left,
                        width,
                      }}
                      onClick={(e) => {
                        if (!movable || e.detail === 0) onEdit(shift);
                      }}
                    >
                      {movable && (
                        <>
                          <span className={styles.handle} data-edge="start" />
                          <span className={styles.handle} data-edge="end" />
                        </>
                      )}
                      <ShiftDetails shift={shift} time={time} />
                    </button>
                  );
                })}
                {preview?.day === day && position && (
                  <div
                    className={`${styles.event} ${styles.preview}`}
                    data-conflict={preview.conflicts.length > 0 || undefined}
                    style={{
                      ...eventColor(preview.original?.driverId ?? driverId),
                      top: percent(preview.start - START),
                      height: percent(preview.end - preview.start),
                      left: position.left,
                      width: position.width,
                    }}
                  >
                    {preview.addedMinutes > 0 && (
                      <span
                        aria-hidden="true"
                        className={styles.extension}
                        data-edge={preview.extension}
                        style={{
                          height: `${(100 * preview.addedMinutes) / (preview.end - preview.start)}%`,
                        }}
                      />
                    )}
                    {preview.original ? (
                      <ShiftDetails
                        shift={preview.original}
                        time={formatMinuteRange(preview.start, preview.end)}
                      />
                    ) : (
                      <strong>
                        {formatMinuteRange(preview.start, preview.end)}
                      </strong>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
