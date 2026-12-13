"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UserType } from "@db/generated/enums";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { format } from "date-fns";
import { toast } from "react-toast";
import { TimeInput } from "@/components/TimeInput/TimeInput";
import scheduleStyles from "@/components/admin/schedule.module.css";
import BogButton from "@/components/BogButton/BogButton";
import BogDropdown from "@/components/BogDropdown/BogDropdown";
import DatePicker from "@/components/DatePicker/DatePicker";
import BogIcon from "@/components/BogIcon/BogIcon";
import ConfirmActionModal from "@/components/ConfirmActionModal/ConfirmActionModal";
import WeekCalendar from "@/components/admin/WeekCalendar";
import {
  ArrowClockwiseIcon,
  WarningIcon,
  CopyIcon,
} from "@phosphor-icons/react";
import { estDateKey, parseCalendarDate } from "@/utils/dateEst";
import {
  copyShift,
  coverageGaps,
  getShiftServiceError,
  shiftDay,
  shiftConflicts,
  shiftInstant,
  shiftNotices,
  shiftTime,
  shiftWeek,
} from "@/utils/shiftCalendar";
import { nextServiceDate } from "@/utils/rideTiming";
import { SERVICE_START_TIME, SERVICE_END_TIME } from "@/utils/consts";
import type { CalendarShift, ShiftInput, ShiftPlanner } from "@/types/shifts";
import styles from "./styles.module.css";

const colorKey = "shifts.driverOrder";
const driverHues = [215, 158, 270, 37, 186, 315, 90, 239, 172, 290, 52, 201];

function sessionColors({ drivers, shifts }: ShiftPlanner) {
  const ids = new Set<string>();

  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(colorKey) ?? "[]");

    if (Array.isArray(saved))
      for (const id of saved) if (typeof id === "string") ids.add(id);
  } catch {
    // Storage may be unavailable in private browsing.
  }

  for (const driver of drivers) ids.add(driver.id);

  for (const shift of shifts) ids.add(shift.driverId);

  const order = Array.from(ids);

  try {
    sessionStorage.setItem(colorKey, JSON.stringify(order));
  } catch {
    // The current roster still has a stable order.
  }

  return new Map(
    order.map((id, index) => {
      const hue = driverHues[index % driverHues.length];
      const lightness = Math.floor(index / driverHues.length) % 2 ? 32 : 42;

      return [id, `hsl(${hue} 56% ${lightness}%)`];
    }),
  );
}

type Editor = {
  original?: CalendarShift;
  driverId: string;
  vehicleId: string;
  date: string;
  start: string;
  end: string;
};

function editorShift(editor: Editor | null): ShiftInput | null {
  if (!editor?.date || !editor.start || !editor.end) return null;

  try {
    return {
      driverId: editor.driverId,
      vehicleId: editor.vehicleId,
      startsAt: shiftInstant(editor.date, editor.start),
      endsAt: shiftInstant(editor.date, editor.end),
    };
  } catch {
    return null;
  }
}

const countLabel = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? "" : "s"}`;

const label = (date: string) => format(parseCalendarDate(date), "EEE, MMM d");
const inputOf = (shift: ShiftInput): ShiftInput => ({
  driverId: shift.driverId,
  vehicleId: shift.vehicleId,
  startsAt: shift.startsAt,
  endsAt: shift.endsAt,
});

export default function ShiftsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const isAdmin =
    session?.user?.activeType === UserType.Admin ||
    session?.user?.activeType === UserType.SuperAdmin;

  const [selectedDate, setSelectedDate] = useState(() =>
    nextServiceDate(estDateKey(new Date())),
  );

  const week = shiftWeek(selectedDate);
  const [data, setData] = useState<
    (ShiftPlanner & { week: string; colors: Map<string, string> }) | null
  >(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [driverFilter, setDriverFilter] = useState("");
  const [expanded, setExpanded] = useState<"empty" | "partial" | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const sequence = useRef(0);
  const savingRef = useRef(false);
  const current = data?.week === week ? data : null;
  const selectedDriver = data?.drivers.find(
    (driver) => driver.id === driverFilter,
  );

  const driverId = selectedDriver?.id ?? "";
  const busy = loading || saving || !current;

  useEffect(() => {
    if (status !== "loading" && !isAdmin) router.replace("/");
  }, [status, isAdmin, router]);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      const request = ++sequence.current;
      setLoading(true);

      try {
        const response = await fetch(`/api/shifts/planner?week=${week}`, {
          cache: "no-store",
          signal,
        });

        const result = await response.json();

        if (!response.ok)
          throw new Error(result.error || "Unable to load shifts");
        if (request === sequence.current && !signal?.aborted)
          setData({ ...result, week, colors: sessionColors(result) });
      } catch (e) {
        if (request === sequence.current && !signal?.aborted) {
          setData(null);
          toast.error(e instanceof Error ? e.message : "Unable to load shifts");
        }
      } finally {
        if (request === sequence.current && !signal?.aborted) setLoading(false);
      }
    },
    [week],
  );

  useEffect(() => {
    const controller = new AbortController();

    if (isAdmin)
      queueMicrotask(() => {
        if (!controller.signal.aborted) void load(controller.signal);
      });

    return () => controller.abort();
  }, [isAdmin, load]);

  async function mutate(body: unknown, message: string) {
    if (savingRef.current) return false;

    savingRef.current = true;
    setSaving(true);

    try {
      const response = await fetch("/api/shifts/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const result = await response.json();

      if (!response.ok)
        throw new Error(result.error || "Unable to save shifts");

      toast.success(message);
      window.dispatchEvent(new Event("shifts-changed"));
      await load();

      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Unable to save shifts");

      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  async function changeShift(original: CalendarShift, shift: ShiftInput) {
    await mutate(
      {
        action: "update",
        id: original.id,
        expected: inputOf(original),
        shift,
      },
      "Shift updated.",
    );
  }

  function changeWeek(date: string) {
    setSelectedDate(nextServiceDate(date));
  }

  function edit(
    shift?: CalendarShift,
    range?: Pick<ShiftInput, "startsAt" | "endsAt">,
  ) {
    const start = range?.startsAt ?? shift?.startsAt;
    const end = range?.endsAt ?? shift?.endsAt;
    setEditor({
      original: shift,
      driverId: shift?.driverId ?? driverId,
      vehicleId: shift?.vehicleId ?? "",
      date: start ? estDateKey(new Date(start)) : selectedDate,
      start: start ? shiftTime(start) : "09:00",
      end: end ? shiftTime(end) : "12:00",
    });
    setDeleting(false);
  }

  const draft = editorShift(editor);

  async function saveEditor() {
    if (!editor) return;
    if (!draft?.driverId || !draft.vehicleId) {
      toast.warn("Choose a driver, vehicle, and start and end times.");

      return;
    }

    try {
      const shift = draft;
      const serviceError = getShiftServiceError(shift);

      if (serviceError) {
        toast.warn(serviceError);

        return;
      }

      const body = editor.original
        ? {
            action: "update",
            id: editor.original.id,
            expected: inputOf(editor.original),
            shift,
          }
        : { action: "create", shifts: [shift] };

      if (
        await mutate(body, editor.original ? "Shift updated." : "Shift added.")
      )
        setEditor(null);
    } catch {
      toast.error("Enter valid dates and times.");
    }
  }

  const copyCandidates = (current?.previous ?? []).filter((s) => {
    if (driverId && s.driverId !== driverId) return false;

    const startDay = estDateKey(new Date(s.startsAt));
    const copied = copyShift(s);

    return (
      startDay >= shiftDay(week, -7) &&
      startDay < week &&
      !getShiftServiceError(copied) &&
      new Date(copied.startsAt) > new Date() &&
      current?.drivers.some((d) => d.id === s.driverId) &&
      current?.vehicles.some((v) => v.id === s.vehicleId) &&
      !current?.shifts.some(
        (existing) =>
          existing.driverId === copied.driverId &&
          existing.vehicleId === copied.vehicleId &&
          existing.startsAt === copied.startsAt &&
          existing.endsAt === copied.endsAt,
      )
    );
  });

  const days = useMemo(() => {
    const drivers = new Set(current?.drivers.map((d) => d.id));
    const vehicles = new Set(current?.vehicles.map((v) => v.id));
    const active =
      current?.shifts.filter(
        (s) => drivers.has(s.driverId) && vehicles.has(s.vehicleId),
      ) ?? [];

    return Array.from({ length: 5 }, (_, i) => {
      const day = shiftDay(week, i);
      const shifts =
        current?.shifts.filter(
          (s) => estDateKey(new Date(s.startsAt)) === day,
        ) ?? [];

      return { day, shifts, gaps: coverageGaps(day, active) };
    });
  }, [current, week]);

  const locked =
    !!editor?.original && new Date(editor.original.startsAt) <= new Date();

  const itineraryLocked = locked || !!editor?.original?._count.routes;
  const editorConflicts =
    draft && current && !deleting && !locked
      ? shiftConflicts(current.shifts, draft, editor?.original?.id)
      : [];

  const notices = current ? shiftNotices(current) : [];
  const expandedDays = notices.find((n) => n.kind === expanded)?.dates ?? [];

  function driverOption(id: string) {
    if (!id) return "All drivers";

    const driver = data?.drivers.find((d) => d.id === id);
    const person = driver ?? editor?.original?.driver;
    if (!person) return null;

    return (
      <>
        <span
          className={styles.driverDot}
          style={{ backgroundColor: data?.colors.get(id) }}
        />
        {person.firstName} {person.lastName}
        {!driver && " (archived)"}
      </>
    );
  }

  if (status === "loading" || !isAdmin) return null;

  return (
    <div className={`${scheduleStyles.page} ${styles.page}`}>
      <header className={styles.heading}>
        <h1 className="text-heading-1">Shifts</h1>
        {notices.length > 0 && (
          <div className={styles.notices}>
            <span>Next 2 weeks</span>
            {notices.map(({ kind, label }) => (
              <button
                key={kind}
                className={styles[kind]}
                aria-expanded={expanded === kind}
                onClick={() => setExpanded(expanded === kind ? null : kind)}
              >
                <WarningIcon weight="fill" size={18} aria-hidden="true" />
                {label}
                <BogIcon
                  name={expanded === kind ? "chevron-up" : "chevron-down"}
                  size={14}
                />
              </button>
            ))}
          </div>
        )}
      </header>

      {expandedDays.length > 0 && (
        <div className={styles.dayLinks}>
          {expandedDays.map((day) => (
            <button
              key={day}
              disabled={saving}
              onClick={() => {
                changeWeek(day);
                setExpanded(null);
              }}
            >
              {label(day)}
            </button>
          ))}
        </div>
      )}

      <div className={styles.toolbar} role="group" aria-label="Shift actions">
        <DatePicker
          mode="week"
          compact
          ready
          selectedDate={selectedDate}
          onDateChange={changeWeek}
          allowPastWeeks
          disabled={saving}
        />
        <BogDropdown
          name="driverFilter"
          className={styles.driverFilter}
          aria-label="Filter by driver"
          placeholder="All drivers"
          disabled={busy}
          value={driverId}
          options={["", ...(data?.drivers.map((d) => d.id) ?? [])]}
          renderOption={driverOption}
          onSelectionChange={(value) => {
            if (typeof value === "string") setDriverFilter(value);
          }}
        />
        <button
          className={scheduleStyles.btnSecondary}
          aria-label="Copy previous week"
          title="Copy previous week"
          disabled={busy}
          onClick={() => {
            setSelected(new Set(copyCandidates.map((s) => s.id)));
            setCopyOpen(true);
          }}
        >
          <CopyIcon size={18} />
          <span className={styles.copyLabel}>Copy previous week</span>
        </button>
        <button
          className={scheduleStyles.btnPrimary}
          disabled={
            busy || !current?.drivers.length || !current?.vehicles.length
          }
          onClick={() => edit()}
        >
          <BogIcon name="plus" size={18} /> Add shift
        </button>
        <button
          className={scheduleStyles.iconButton}
          aria-label="Refresh shifts"
          title="Refresh shifts"
          disabled={busy}
          onClick={() => {
            void load();
          }}
        >
          <ArrowClockwiseIcon size={20} />
        </button>
      </div>

      <section className={scheduleStyles.section} aria-label="Weekly shifts">
        {loading && !current && (
          <div className={scheduleStyles.empty} role="status">
            Loading shifts…
          </div>
        )}
        {!loading && !current && (
          <div className={scheduleStyles.empty}>
            <p>Unable to load shifts.</p>
            <button
              className={scheduleStyles.btnSecondary}
              onClick={() => void load()}
            >
              Try again
            </button>
          </div>
        )}
        {current && (
          <>
            {(!current.drivers.length || !current.vehicles.length) && (
              <p className={scheduleStyles.help}>
                Add active drivers and vehicles in the directory before
                scheduling shifts.
              </p>
            )}
            <WeekCalendar
              days={days}
              colors={current.colors}
              driverId={driverId}
              disabled={busy}
              onCreate={(range) => edit(undefined, range)}
              onEdit={edit}
              onChange={changeShift}
              key={week}
            />
          </>
        )}
      </section>

      <ConfirmActionModal
        open={!!editor}
        onOpenChange={(open) => {
          if (!open) {
            setEditor(null);
          }
        }}
        title={
          deleting
            ? "Delete this shift?"
            : editor?.original
              ? "Edit shift"
              : "Add shift"
        }
        leadingAction={
          editor?.original &&
          !itineraryLocked &&
          !deleting && (
            <BogButton
              type="button"
              variant="secondary"
              size="large"
              className={styles.delete}
              disabled={saving}
              onClick={() => setDeleting(true)}
            >
              Delete shift
            </BogButton>
          )
        }
        confirmLabel={deleting ? "Delete shift" : "Save shift"}
        cancelLabel="Cancel"
        variant={deleting ? "destructive" : "primary"}
        confirming={saving}
        confirmDisabled={
          locked || (deleting && itineraryLocked) || editorConflicts.length > 0
        }
        onConfirm={async () => {
          if (deleting && editor?.original) {
            if (
              await mutate(
                {
                  action: "delete",
                  id: editor.original.id,
                  expected: inputOf(editor.original),
                },
                "Shift deleted.",
              )
            )
              setEditor(null);
          } else await saveEditor();
        }}
      >
        {editor && (
          <div className={styles.form}>
            {locked && <p>Past shifts cannot be changed.</p>}
            {!locked && itineraryLocked && (
              <p>Only the driver can change once rides are assigned.</p>
            )}
            {deleting ? (
              <p>
                This removes {editor.original?.driver.firstName}’s shift on{" "}
                {label(editor.date)}.
              </p>
            ) : (
              <fieldset disabled={saving || locked} className={styles.fields}>
                <BogDropdown
                  name="driver"
                  label="Driver"
                  aria-label="Driver"
                  placeholder="Choose a driver"
                  value={editor.driverId}
                  disabled={saving || locked}
                  options={current?.drivers.map((d) => d.id) ?? []}
                  renderOption={driverOption}
                  onSelectionChange={(value) => {
                    if (typeof value === "string")
                      setEditor({ ...editor, driverId: value });
                  }}
                />
                <BogDropdown
                  name="vehicle"
                  label="Vehicle"
                  aria-label="Vehicle"
                  placeholder="Choose a vehicle"
                  value={editor.vehicleId}
                  disabled={saving || itineraryLocked}
                  options={current?.vehicles.map((v) => v.id) ?? []}
                  renderOption={(id) => {
                    const vehicle = current?.vehicles.find((v) => v.id === id);

                    return vehicle
                      ? `${vehicle.name} · ${vehicle.vehicleId}`
                      : `${editor.original?.vehicle.name} (archived)`;
                  }}
                  onSelectionChange={(value) => {
                    if (typeof value === "string")
                      setEditor({ ...editor, vehicleId: value });
                  }}
                />
                <label>
                  Date
                  <input
                    type="date"
                    disabled={itineraryLocked}
                    required
                    value={editor.date}
                    onChange={(e) =>
                      setEditor({ ...editor, date: e.target.value })
                    }
                  />
                </label>
                <div className={styles.formRow}>
                  <label>
                    Start time
                    <TimeInput
                      value={editor.start}
                      min={SERVICE_START_TIME}
                      max={
                        editor.end && editor.end < SERVICE_END_TIME
                          ? editor.end
                          : SERVICE_END_TIME
                      }
                      disabled={saving || itineraryLocked}
                      onChange={(start) => setEditor({ ...editor, start })}
                      aria-label="Start time"
                    />
                  </label>
                  <label>
                    End time
                    <TimeInput
                      value={editor.end}
                      min={
                        editor.start && editor.start > SERVICE_START_TIME
                          ? editor.start
                          : SERVICE_START_TIME
                      }
                      max={SERVICE_END_TIME}
                      disabled={saving || itineraryLocked}
                      onChange={(end) => setEditor({ ...editor, end })}
                      aria-label="End time"
                    />
                  </label>
                </div>
                <div className={styles.conflictList} role="status">
                  {editorConflicts.map(({ id, message }) => (
                    <div key={id}>{message}</div>
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        )}
      </ConfirmActionModal>

      <ConfirmActionModal
        open={copyOpen}
        onOpenChange={(open) => {
          setCopyOpen(open);
        }}
        title={
          selectedDriver
            ? `Copy previous week for ${selectedDriver.firstName} ${selectedDriver.lastName}`
            : "Copy previous week"
        }
        confirmLabel={`Copy ${countLabel(selected.size, "shift")}`}
        variant="primary"
        cancelLabel="Cancel"
        confirming={saving}
        confirmDisabled={!selected.size}
        onConfirm={async () => {
          if (
            await mutate(
              {
                action: "create",
                shifts: copyCandidates
                  .filter((s) => selected.has(s.id))
                  .map(copyShift),
              },
              "Selected shifts copied.",
            )
          )
            setCopyOpen(false);
        }}
      >
        <div className={styles.copyList}>
          {!copyCandidates.length && <p>No shifts available to copy.</p>}
          {copyCandidates.map((s) => {
            const copied = copyShift(s);

            return (
              <label className={styles.copyItem} key={s.id}>
                <input
                  type="checkbox"
                  disabled={saving}
                  checked={selected.has(s.id)}
                  onChange={(e) =>
                    setSelected((previous) => {
                      const next = new Set(previous);

                      if (e.target.checked) next.add(s.id);
                      else next.delete(s.id);

                      return next;
                    })
                  }
                />
                <span>
                  <strong>
                    {s.driver.firstName} {s.driver.lastName}
                  </strong>
                  <small>
                    {label(estDateKey(new Date(copied.startsAt)))} ·{" "}
                    {shiftTime(copied.startsAt)}–{shiftTime(copied.endsAt)} ·{" "}
                    {s.vehicle.name}
                  </small>
                </span>
              </label>
            );
          })}
        </div>
      </ConfirmActionModal>
    </div>
  );
}
