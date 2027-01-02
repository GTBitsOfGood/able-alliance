import { ICON_SIZES } from "@/styles/iconSizes";
import { useRef, useState, useEffect, useMemo, type PointerEvent } from "react";
import { WarningIcon } from "@phosphor-icons/react";
import { format } from "date-fns";
import { type CalendarShift, type ShiftInput } from "@/types/shifts";
import {
  estDateKey,
  minutesFromEstDate,
  parseCalendarDate,
} from "@/utils/dateEst";
import { toast } from "react-toast";
import { belowDragThreshold, clamp, scrollAtEdge } from "@/utils/calendarDrag";
import { shiftConflicts, shiftInstant } from "@/utils/shiftCalendar";
import {
  formatMinutes,
  formatMinuteRange,
  minutesToTime,
  SERVICE_START_MINUTES as START,
  SERVICE_END_MINUTES as END,
} from "@/utils/rideTiming";

enum CalendarInteraction {
  Create = "create",
  Move = "move",
  Start = "start",
  End = "end",
}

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
    extension?: CalendarInteraction.Start | CalendarInteraction.End;
    addedMinutes: number;
    conflicts: ReturnType<typeof shiftConflicts>;
  };
type Gesture = DragSource & {
  mode: CalendarInteraction;
  initial: Range;
  anchor: number;
  x: number;
  y: number;
  pointerId: number;
  preview?: Preview;
};

function minuteAt(y: number, rect: DOMRect) {
  const offset = ((y - rect.top) / rect.height) * (END - START);

  return clamp(START + Math.round(offset / 15) * 15, START, END);
}

function dragRange(drag: Gesture, day: string, minute: number): Range {
  const { initial, anchor, mode } = drag;
  switch (mode) {
    case CalendarInteraction.Create: {
      const start = Math.min(anchor, minute, END - 15);

      return { ...initial, start, end: Math.max(anchor, minute, start + 15) };
    }
    case CalendarInteraction.Move: {
      const duration = initial.end - initial.start;
      const start = clamp(
        initial.start + minute - anchor,
        START,
        END - duration,
      );

      return { day, start, end: start + duration };
    }
    case CalendarInteraction.Start:
      return { ...initial, start: Math.min(initial.end - 15, minute) };
    case CalendarInteraction.End:
      return { ...initial, end: Math.max(initial.start + 15, minute) };
  }
}

function times({ day, start, end }: Range) {
  return {
    startsAt: shiftInstant(day, minutesToTime(start)),
    endsAt: shiftInstant(day, minutesToTime(end)),
  };
}

function ShiftDetails({
  shift,
  time,
  className,
}: {
  shift: CalendarShift;
  time: string;
  className?: string;
}) {
  return (
    <span className={`*:block *:text-balance ${className ?? ""}`}>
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
  driverIds,
  vehicleIds,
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
  driverIds: string[];
  vehicleIds: string[];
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
        const visible = shifts.filter(
          (shift) =>
            (!driverIds.length || driverIds.includes(shift.driverId)) &&
            (!vehicleIds.length || vehicleIds.includes(shift.vehicleId)),
        );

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
    [days, driverIds, vehicleIds],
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
        ? CalendarInteraction.Create
        : edge === CalendarInteraction.Start || edge === CalendarInteraction.End
          ? edge
          : CalendarInteraction.Move,
      x: event.clientX,
      y: event.clientY,
      pointerId: event.pointerId,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.preview && belowDragThreshold(drag, event)) return;

    const grid = event.currentTarget;
    const scroll = grid.parentElement!;
    const bounds = scroll.getBoundingClientRect();
    scroll.scrollTop += scrollAtEdge(
      event.clientY,
      bounds.top + 40,
      bounds.bottom,
    );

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
      drag.mode === CalendarInteraction.Start ||
      drag.mode === CalendarInteraction.End
        ? drag.mode
        : undefined;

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
    <div className="relative min-w-0">
      <div
        role="status"
        className="pointer-events-none absolute top-[0.8rem] left-1/2 z-5 w-max max-w-[95%] -translate-x-1/2
          rounded-[0.6rem] border border-status-red-stroke-weak bg-solid-bg-base px-[1.2rem] py-[0.8rem]
          text-mobile-paragraph-2 font-semibold text-status-red-text
          shadow-[0_0.2rem_0.8rem_var(--color-grey-stroke-weak)] empty:hidden"
      >
        {preview?.conflicts.slice(0, 2).map(({ id, message }) => (
          <div key={id}>{message}</div>
        ))}
        {preview && preview.conflicts.length > 2 && (
          <div>+{preview.conflicts.length - 2} more</div>
        )}
      </div>
      <div className="max-h-[max(40rem,calc(100dvh-22rem))] overflow-auto rounded-[0.8rem] border border-grey-stroke-weak">
        <div
          className="grid min-w-336 grid-cols-[9rem_repeat(5,minmax(15rem,1fr))] grid-rows-[auto_98rem]"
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
                <span className="flex items-center justify-center gap-[0.6rem]">
                  {format(parseCalendarDate(day), "EEE, MMM d")}
                  {(!count || gaps.length > 0) && (
                    <WarningIcon
                      weight="fill"
                      size={ICON_SIZES.inline}
                      className={
                        !count
                          ? "text-status-red-text"
                          : "text-status-amber-icon"
                      }
                      aria-label={!count ? "No shifts" : "Coverage gaps"}
                      role="img"
                    />
                  )}
                </span>
                <small className="font-normal text-grey-text-weak">
                  {(driverIds.length > 0 || vehicleIds.length > 0) && count > 0
                    ? `${blocks.length} of `
                    : null}
                  {count} {count === 1 ? "shift" : "shifts"}
                </small>
              </div>
            );
          })}
          <div className="relative">
            {slots
              .filter((t) => t === START || t % 60 === 0)
              .map((t) => (
                <span
                  className="absolute right-4 text-(length:--text-desktop-small) text-grey-text-weak"
                  key={t}
                  style={{ top: percent(t - START) }}
                >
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
                className="group/day relative touch-none border-l border-grey-stroke-weak select-none aria-[current]:bg-brand-fill"
                data-day={day}
                aria-current={day === today ? "date" : undefined}
              >
                {slots.map((t) => (
                  <button
                    key={t}
                    disabled={disabled}
                    className="block w-full cursor-pointer border-t border-t-grey-stroke-weak bg-transparent p-0 first:border-0
                                odd:border-dashed focus-visible:bg-brand-surface enabled:hover:bg-brand-surface"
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
                    className="pointer-events-none absolute inset-x-0 overflow-hidden pl-4 text-desktop-small text-grey-text-weak"
                    key={start}
                    role="img"
                    aria-label={`No coverage on ${day} from ${formatMinuteRange(start, end)}`}
                    style={{
                      top: percent(start - START),
                      height: percent(end - start),
                    }}
                  >
                    {count > 0 && (
                      <>
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-[0.2rem] left-[0.2rem] w-1 rounded-2xl bg-status-yellow"
                        />
                        <span className="opacity-0 group-focus-within/day:opacity-100 group-hover/day:opacity-100">
                          {formatMinuteRange(start, end)}
                        </span>
                      </>
                    )}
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
                      className={`${styles.event ?? ""} group/event cursor-pointer overflow-hidden hover:z-1 hover:[outline:0.2rem_solid_var(--driver-color)]
                        focus-visible:z-1 focus-visible:[outline:0.2rem_solid_var(--driver-color)]
                        data-conflict:[outline:0.2rem_dashed_var(--color-status-red-text)] data-conflict:-outline-offset-2
                        data-dragging:opacity-35 data-movable:cursor-grab`}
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
                          <span
                            className={styles.handle}
                            data-edge={CalendarInteraction.Start}
                          />
                          <span
                            className={styles.handle}
                            data-edge={CalendarInteraction.End}
                          />
                        </>
                      )}
                      <ShiftDetails shift={shift} time={time} />
                    </button>
                  );
                })}
                {preview?.day === day && position && (
                  <div
                    className={`${styles.event ?? ""} pointer-events-none z-3 shadow-[0_0.4rem_1.2rem_var(--color-grey-stroke-strong)]
                        [outline:0.2rem_solid_var(--driver-color)] data-conflict:bg-[color-mix(in_srgb,var(--color-status-red-text)_9%,var(--color-solid-bg-base))]
                        data-conflict:outline-status-red-text`}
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
                        className="absolute left-0 bg-[color-mix(in_srgb,var(--driver-color)_22%,transparent)]
                          data-[edge='end']:bottom-0 data-[edge='end']:[border-top:1px_dashed_var(--driver-color)]
                          data-[edge='start']:top-0 data-[edge='start']:[border-bottom:1px_dashed_var(--driver-color)]"
                        data-edge={preview.extension}
                        style={{
                          height: `${(100 * preview.addedMinutes) / (preview.end - preview.start)}%`,
                        }}
                      />
                    )}
                    {preview.original ? (
                      <ShiftDetails
                        className={`sticky top-28 rounded-[0.3rem] ${!preview.conflicts.length ? "only:bg-(--driver-surface)" : ""}`}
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

const styles = {
  weekHeading: `sticky top-0 z-4 flex flex-col justify-center border-b border-b-grey-stroke-weak bg-solid-bg-base p-4
      text-center font-semibold aria-[current]:text-brand-text
      aria-[current]:shadow-[inset_0_-0.3rem_var(--color-brand-text)]`,
  event: `absolute flex flex-col rounded-[0.6rem] border border-solid-bg-base
      p-[min(0.5rem,1%)_0.6rem] text-left text-(length:--text-desktop-small) leading-6
      text-[color-mix(in_srgb,var(--driver-color)_58%,var(--color-grey-text-strong))]
      [--driver-surface:color-mix(in_srgb,var(--driver-color)_14%,var(--color-solid-bg-base))]
      bg-(--driver-surface) border-l-[0.3rem] border-l-(--driver-color) *:w-full *:flex-none
      *:wrap-anywhere *:whitespace-normal`,
  handle: `absolute left-0 h-[min(0.7rem,25%)] cursor-ns-resize data-[edge=start]:top-0 data-[edge=end]:bottom-0
      after:mx-auto after:my-[0.2rem] after:hidden after:h-[0.2rem] after:w-[2.4rem] after:rounded-2xl after:bg-(--driver-color)
      group-hover/event:after:block group-focus-visible/event:after:block`,
};
