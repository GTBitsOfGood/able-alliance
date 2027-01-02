"use client";

import { apiRequest, apiRequestJson } from "@/lib/apiClient";
import { ICON_SIZES } from "@/styles/iconSizes";
import {
  ArrowClockwiseIcon,
  CaretDownIcon,
  CopyIcon,
  PlusIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { UserType } from "@db/generated/enums";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { format } from "date-fns";
import { toast } from "react-toast";
import { TimeInput } from "@/components/ui/TimeInput";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import DatePicker from "@/components/ui/DatePicker";
import Filter from "@/components/ui/Filter";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import WeekCalendar from "@/components/admin/WeekCalendar";
import { estDateKey, parseCalendarDate } from "@/utils/dateEst";
import {
  copyShift,
  coverageGaps,
  getShiftServiceError,
  shiftConflicts,
  ShiftCoverage,
  shiftDay,
  shiftInstant,
  shiftNotices,
  shiftTime,
  shiftWeek,
} from "@/utils/shiftCalendar";
import { nextServiceDate } from "@/utils/rideTiming";
import { SERVICE_START_TIME, SERVICE_END_TIME } from "@/constants/ridePolicy";
import {
  type CalendarShift,
  type ShiftInput,
  type ShiftPlanner,
} from "@/types/shifts";

const toolbarButton =
  "inline-flex min-h-[4.4rem] items-center justify-center gap-[0.6rem]";
const shiftFilter = "min-h-[4.4rem]! px-[1.6rem]! text-desktop-paragraph-2!";
const fieldLabel = "flex min-w-0 flex-1 flex-col gap-[0.6rem]";
const fieldInput =
  "w-full min-w-0 rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-base p-[0.8rem] text-grey-text-strong";

const driverHues = [215, 158, 270, 37, 186, 315, 90, 239, 172, 290, 52, 201];

function driverColors({ drivers, shifts }: ShiftPlanner) {
  const ids = new Set<string>();

  for (const driver of drivers) ids.add(driver.id);

  for (const shift of shifts) ids.add(shift.driverId);

  return new Map(
    Array.from(ids, (id, index) => {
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
  const [driverFilter, setDriverFilter] = useState<string[]>([]);
  const [vehicleFilter, setVehicleFilter] = useState<string[]>([]);
  const [expanded, setExpanded] = useState<ShiftCoverage | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const sequence = useRef(0);
  const savingRef = useRef(false);
  const current = data?.week === week ? data : null;
  const selectedDriver = data?.drivers.find(
    (driver) => driverFilter.length === 1 && driver.id === driverFilter[0],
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
        const result = await apiRequestJson<ShiftPlanner>(
          `/api/shifts/planner?week=${week}`,
          {
            cache: "no-store",
            signal,
          },
        );

        if (request === sequence.current && !signal?.aborted)
          setData({ ...result, week, colors: driverColors(result) });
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
      await apiRequest("/api/shifts/planner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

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
    if (driverFilter.length && !driverFilter.includes(s.driverId)) return false;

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
          className="mr-[0.6rem] inline-block size-4 flex-none self-center rounded-full align-middle"
          style={{ backgroundColor: data?.colors.get(id) }}
        />
        {person.firstName} {person.lastName}
        {!driver && " (archived)"}
      </>
    );
  }

  if (status === "loading" || !isAdmin) return null;

  return (
    <div className="@container flex min-w-0 flex-1 flex-col gap-[1.8rem]! px-(--layout-admin-pad-x) pt-(--layout-content-pad-y) pb-[2.4rem] font-paragraph text-mobile-paragraph-2 text-grey-text-strong max-tablet:gap-8 [&_:is(button,input,select,a):focus-visible]:[outline:0.2rem_solid_var(--color-brand-text)] [&_:is(button,input,select,a):focus-visible]:outline-offset-2 [&_button:disabled]:cursor-not-allowed [&_button:disabled]:opacity-50 [@media(max-width:700px)]:px-[1.6rem]">
      <header className="flex flex-wrap items-center justify-between gap-[1.2rem]">
        <h1 className="m-0 font-heading text-mobile-heading-1 desktop:text-desktop-heading-1">
          Shifts
        </h1>
        {notices.length > 0 && (
          <div className="flex flex-wrap items-center gap-[0.6rem] text-[1.4rem] text-grey-text-weak">
            <span>Next 2 weeks</span>
            {notices.map(({ kind, label }) => (
              <button
                key={kind}
                className={`flex cursor-pointer items-center gap-[0.6rem] rounded-[0.6rem] bg-transparent px-[0.8rem] py-[0.6rem] font-semibold hover:bg-grey-fill-weak aria-expanded:bg-grey-fill-weak ${
                  kind === ShiftCoverage.Partial
                    ? "text-status-amber-text"
                    : "text-status-red-text"
                }`}
                aria-expanded={expanded === kind}
                onClick={() => setExpanded(expanded === kind ? null : kind)}
              >
                <WarningIcon
                  className={
                    kind === ShiftCoverage.Partial
                      ? "text-status-amber-icon"
                      : undefined
                  }
                  weight="fill"
                  size={ICON_SIZES.control}
                  aria-hidden="true"
                />
                {label}
                <CaretDownIcon
                  size={ICON_SIZES.control}
                  className={expanded === kind ? "rotate-180" : undefined}
                  aria-hidden="true"
                />
              </button>
            ))}
          </div>
        )}
      </header>

      {expandedDays.length > 0 && (
        <div className="flex flex-wrap items-center gap-[0.8rem]">
          {expandedDays.map((day) => (
            <button
              key={day}
              className="cursor-pointer border-b border-grey-stroke-weak bg-transparent px-[0.8rem] py-[0.6rem] text-brand-text hover:bg-brand-fill"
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

      <div
        className="flex flex-wrap items-center justify-end gap-4 [&>nav]:w-[min(39rem,100%)] [@container(max-width:49rem)]:justify-between
          [@container(max-width:49rem)]:gap-2 [@container(max-width:78rem)]:[&>nav]:w-full"
        role="group"
        aria-label="Shift actions"
      >
        <DatePicker
          mode="week"
          compact
          ready
          selectedDate={selectedDate}
          onDateChange={changeWeek}
          allowPastWeeks
          disabled={saving}
        />
        <div className="mr-auto flex flex-wrap items-center gap-4">
          <Filter
            className={shiftFilter}
            label="Drivers"
            options={(data?.drivers ?? []).map((driver) => ({
              value: driver.id,
              label: `${driver.firstName} ${driver.lastName}`,
            }))}
            selected={driverFilter}
            onChange={setDriverFilter}
          />
          <Filter
            className={shiftFilter}
            label="Vehicles"
            options={(data?.vehicles ?? []).map((vehicle) => ({
              value: vehicle.id,
              label: `${vehicle.name} · ${vehicle.vehicleId}`,
            }))}
            selected={vehicleFilter}
            onChange={setVehicleFilter}
          />
        </div>
        <button
          className={`cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50 ${toolbarButton ?? ""} [@container(max-width:98rem)]:px-[0.8rem]`}
          aria-label="Copy previous week"
          title="Copy previous week"
          disabled={busy}
          onClick={() => {
            setSelected(new Set(copyCandidates.map((s) => s.id)));
            setCopyOpen(true);
          }}
        >
          <CopyIcon size={ICON_SIZES.control} aria-hidden="true" />
          <span className="[@container(max-width:98rem)]:hidden">
            Copy previous week
          </span>
        </button>
        <button
          className={`cursor-pointer rounded-[0.4rem] border border-brand-text bg-brand-text px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-solid-bg-base enabled:hover:bg-brand-pressed disabled:cursor-not-allowed disabled:opacity-50 ${toolbarButton ?? ""} [@container(max-width:49rem)]:px-[0.6rem]`}
          disabled={
            busy || !current?.drivers.length || !current?.vehicles.length
          }
          onClick={() => edit()}
        >
          <PlusIcon size={ICON_SIZES.control} aria-hidden="true" /> Add shift
        </button>
        <button
          className="inline-flex min-h-[4.4rem] min-w-[3.6rem] shrink-0 cursor-pointer items-center justify-center rounded-[0.4rem] border-none bg-transparent p-[0.6rem] text-desktop-heading-4 enabled:hover:bg-grey-fill-weak [@container(max-width:98rem)]:px-[0.8rem]"
          aria-label="Refresh shifts"
          title="Refresh shifts"
          disabled={busy}
          onClick={() => {
            void load();
          }}
        >
          <ArrowClockwiseIcon size={ICON_SIZES.control} aria-hidden="true" />
        </button>
      </div>

      <section
        className="flex min-w-0 flex-col gap-[1.2rem] last:pb-[3.2rem]"
        aria-label="Weekly shifts"
      >
        {loading && !current && (
          <div
            className="rounded-[0.4rem] border border-grey-stroke-weak px-8 py-16 text-center text-grey-text-weak"
            role="status"
          >
            Loading shifts…
          </div>
        )}
        {!loading && !current && (
          <div className="rounded-[0.4rem] border border-grey-stroke-weak px-8 py-16 text-center text-grey-text-weak">
            <p>Unable to load shifts.</p>
            <button
              className="cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => void load()}
            >
              Try again
            </button>
          </div>
        )}
        {current && (
          <>
            {(!current.drivers.length || !current.vehicles.length) && (
              <p className="m-0 text-mobile-paragraph-2 text-grey-text-weak">
                Add active drivers and vehicles in the directory before
                scheduling shifts.
              </p>
            )}
            <WeekCalendar
              days={days}
              colors={current.colors}
              driverId={driverId}
              driverIds={driverFilter}
              vehicleIds={vehicleFilter}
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
            <Button
              type="button"
              variant="secondary"
              size="large"
              className="font-semibold [--color-brand-hover:var(--color-status-red-stroke-strong)] [--color-brand-stroke-strong:var(--color-status-red-stroke-strong)] [--color-brand-text:var(--color-status-red-text)]"
              disabled={saving}
              onClick={() => setDeleting(true)}
            >
              Delete shift
            </Button>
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
          <div className="flex flex-col gap-[1.6rem] font-paragraph text-desktop-paragraph-2 font-normal">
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
              <fieldset
                disabled={saving || locked}
                className="m-0 flex min-w-0 flex-col gap-[1.6rem] border-0 p-0"
              >
                <Dropdown
                  name="driver"
                  label={UserType.Driver}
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
                <Dropdown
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
                <label className={fieldLabel}>
                  Date
                  <input
                    className={fieldInput}
                    type="date"
                    disabled={itineraryLocked}
                    required
                    value={editor.date}
                    onChange={(e) =>
                      setEditor({ ...editor, date: e.target.value })
                    }
                  />
                </label>
                <div className="flex gap-[1.2rem] [@media(max-width:700px)]:flex-wrap">
                  <label className={fieldLabel}>
                    Start time
                    <TimeInput
                      inputClassName={fieldInput}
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
                  <label className={fieldLabel}>
                    End time
                    <TimeInput
                      inputClassName={fieldInput}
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
                <div
                  className="text-[1.4rem] leading-8 text-status-red-text empty:hidden"
                  role="status"
                >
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
        <div className="max-h-[35vh] overflow-y-auto font-paragraph text-desktop-paragraph-2 font-normal">
          {!copyCandidates.length && <p>No shifts available to copy.</p>}
          {copyCandidates.map((s) => {
            const copied = copyShift(s);

            return (
              <label
                className="flex items-start gap-4 border-b border-b-grey-stroke-weak py-4"
                key={s.id}
              >
                <input
                  className="mt-[0.6rem]"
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
                  <small className="block text-[1.4rem] text-grey-text-weak">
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
