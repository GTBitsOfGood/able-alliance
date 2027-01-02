"use client";

import { toast } from "react-toast";
import { apiRequest } from "@/lib/apiClient";
import { ICON_SIZES } from "@/styles/iconSizes";
import {
  ArrowLeftIcon,
  CalendarDotsIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { Popover } from "radix-ui";
import DatePickerModal from "@/components/ui/DatePickerModal";
import Link from "next/link";
import {
  estDateKey,
  estNowWallClock,
  parseCalendarDate,
  toEstUtc,
} from "@/utils/dateEst";
import { useRouter } from "next/navigation";
import { useLocations } from "@/hooks/useLocations";
import {
  SERVICE_END_TIME,
  SERVICE_START_TIME,
  RIDE_TIME_INCREMENT_MINUTES,
} from "@/constants/ridePolicy";
import { TimeInput } from "@/components/ui/TimeInput";
import RecurrenceFields from "@/components/RecurrenceFields";
import Switch from "@/components/ui/Switch";
import Button from "@/components/ui/Button";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { RideTimingNote } from "@/components/RideTimingNote";
import {
  getEarliestPickupTime,
  getTripWindowBounds,
  getRideTimingError,
} from "@/utils/rideTiming";
import { RecurrenceFrequency } from "@/schemas/rideSeries";

type RideDraft = {
  date: string;
  pickupTime: string;
  windowFrom: string;
  windowTo: string;
  pickup: string;
  dropoff: string;
  recurring: boolean;
  frequency: RecurrenceFrequency;
  repeatsOn: number[];
  ends: string;
};

// Ride dates are New York days (see toEstUtc), so "today" follows the
// New York clock, not the browser's.
function todayKey(): string {
  return estDateKey(new Date());
}

// Today, or the following Monday if today is a weekend.
function defaultRideDate(): string {
  const date = estNowWallClock();
  while (
    date.getDay() === 0 ||
    date.getDay() === 6 ||
    !getEarliestPickupTime(date)
  ) {
    date.setDate(date.getDate() + 1);
  }
  return format(date, "yyyy-MM-dd");
}

const newRide = (): RideDraft => ({
  date: defaultRideDate(),
  pickupTime: "",
  windowFrom: "",
  windowTo: "",
  pickup: "",
  dropoff: "",
  recurring: false,
  frequency: RecurrenceFrequency.weekly,
  repeatsOn: [],
  ends: "",
});

function weekdayOf(date: string) {
  return parseCalendarDate(date).getDay();
}

function isWeekday(date: string) {
  const weekday = weekdayOf(date);
  return weekday >= 1 && weekday <= 5;
}

export default function BatchRidePage() {
  const router = useRouter();
  const { locations, loading, error: locationsError } = useLocations();
  const [rides, setRides] = useState<RideDraft[]>(() => [newRide()]);
  const [openCalendar, setOpenCalendar] = useState<number | null>(null);
  const firstRideDate = parseCalendarDate(defaultRideDate());
  const [submitting, setSubmitting] = useState(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const locationOptions = locations
    .map(({ name }) => ({ value: name, label: name }))
    .toSorted((a, b) => a.label.localeCompare(b.label));
  const [error, setError] = useState<string | null>(null);
  function showError(message: string) {
    setError(message);
    toast.error(message);
  }

  const displayedError = error ?? locationsError;

  useEffect(() => {
    if (loading || locationsError) return;
    const names = new Set(locations.map((location) => location.name));

    // Preserve every draft field except stops that are no longer available.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRides((current) =>
      current.map((ride) => {
        const pickup = names.has(ride.pickup) ? ride.pickup : "";
        const dropoff = names.has(ride.dropoff) ? ride.dropoff : "";
        return pickup === ride.pickup && dropoff === ride.dropoff
          ? ride
          : { ...ride, pickup, dropoff };
      }),
    );
  }, [locations, loading, locationsError]);

  useEffect(() => {
    if (displayedError) {
      errorRef.current?.focus();
      errorRef.current?.scrollIntoView({ block: "center" });
    }
  }, [displayedError]);

  function updateRide(index: number, patch: Partial<RideDraft>) {
    setRides((current) =>
      current.map((ride, rideIndex) => {
        if (rideIndex !== index) return ride;
        const next = { ...ride, ...patch };
        if (
          patch.date &&
          ride.repeatsOn.length === 1 &&
          ride.repeatsOn[0] === weekdayOf(ride.date)
        ) {
          next.repeatsOn = [weekdayOf(patch.date)];
        }
        if (patch.recurring && !next.repeatsOn.length)
          next.repeatsOn = [weekdayOf(next.date)];
        if (patch.date && next.pickupTime) {
          const earliest = getEarliestPickupTime(parseCalendarDate(patch.date));
          if (earliest && next.pickupTime < earliest)
            next.pickupTime = earliest;
        }
        if (next.pickupTime !== ride.pickupTime) {
          const bounds = getTripWindowBounds(next.pickupTime);
          next.windowFrom = bounds.from;
          next.windowTo = bounds.to;
        }
        return next;
      }),
    );
  }

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    for (const [index, ride] of rides.entries()) {
      if (
        !ride.date ||
        !ride.pickup ||
        !ride.dropoff ||
        !ride.pickupTime ||
        !ride.windowFrom ||
        !ride.windowTo
      ) {
        showError(`Please complete Ride #${index + 1}.`);
        return;
      }
      if (!isWeekday(ride.date)) {
        showError(
          `Ride #${index + 1} must be scheduled Monday through Friday.`,
        );
        return;
      }
      if (ride.date < todayKey()) {
        showError(`Ride #${index + 1} cannot be scheduled in the past.`);
        return;
      }
      if (ride.pickup === ride.dropoff) {
        showError(
          `Ride #${index + 1} must have different pickup and drop-off locations.`,
        );
        return;
      }
      const start = toEstUtc(ride.date, ride.windowFrom);
      const end = toEstUtc(ride.date, ride.windowTo);
      const pickup = toEstUtc(ride.date, ride.pickupTime);
      const timingError = getRideTimingError({
        scheduledPickupTime: pickup,
        tripWindowStart: start,
        tripWindowEnd: end,
      });
      if (timingError) {
        showError(`Ride #${index + 1}: ${timingError}`);
        return;
      }
      if (ride.recurring) {
        if (!ride.repeatsOn.includes(weekdayOf(ride.date))) {
          showError(
            `Ride #${index + 1} must repeat on the day of its first ride.`,
          );
          return;
        }
        if (ride.ends && ride.ends < ride.date) {
          showError(`Ride #${index + 1} must end on or after its first ride.`);
          return;
        }
      }
    }

    setSubmitting(true);
    try {
      await apiRequest("/api/routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rides: rides.map((ride) => {
            const pickup = toEstUtc(ride.date, ride.pickupTime);
            return {
              pickupLocation: locations.find(
                (location) => location.name === ride.pickup,
              )?.id,
              dropoffLocation: locations.find(
                (location) => location.name === ride.dropoff,
              )?.id,
              scheduledPickupTime: pickup.toISOString(),
              tripWindowStart: toEstUtc(
                ride.date,
                ride.windowFrom,
              ).toISOString(),
              tripWindowEnd: toEstUtc(ride.date, ride.windowTo).toISOString(),
              ...(ride.recurring
                ? {
                    recurring: {
                      frequency: ride.frequency,
                      daysOfWeek: ride.repeatsOn,
                      ...(ride.ends ? { endsOn: ride.ends } : {}),
                    },
                  }
                : {}),
            };
          }),
        }),
      });
      toast.success("Ride requests submitted.");
      router.push("/rides");
    } catch (reason) {
      toast.error(
        reason instanceof Error ? reason.message : "Failed to request rides.",
      );
      setSubmitting(false);
    }
  }

  if (loading)
    return (
      <main className={styles.main}>
        <p>Loading...</p>
      </main>
    );

  return (
    <div className="min-h-[calc(100vh-8rem)] bg-solid-bg-base">
      {displayedError && (
        <div
          ref={errorRef}
          tabIndex={-1}
          className="sticky top-0 z-300 max-h-[50dvh] scroll-my-[1.6rem] overflow-y-auto bg-[#fde8e8] px-8 py-[1.2rem] text-status-red-text [font:400_1.6rem/2.4rem_var(--font-paragraph)]"
          role="alert"
        >
          {displayedError}
        </div>
      )}
      <main className={styles.main}>
        <Link
          href="/rides"
          className="inline-flex items-center gap-[0.4rem] text-[1.6rem] leading-[2.4rem] text-[#201014] no-underline"
        >
          <ArrowLeftIcon size={ICON_SIZES.control} aria-hidden="true" /> Back to
          rides
        </Link>
        <h1 className="m-[1.6rem_0_0.8rem] font-heading text-[3.8rem] leading-[4.8rem] text-[#210d13]">
          Request Multiple Rides
        </h1>
        <RideTimingNote inline className="m-[0_0_3.2rem]" />
        <form onSubmit={submit}>
          <div className="flex flex-col gap-[1.6rem]">
            {rides.map((ride, index) => {
              const selectedDate = parseCalendarDate(ride.date);
              const earliest = getEarliestPickupTime(selectedDate);

              return (
                <section
                  className="border-b border-b-[#dedbdd] pb-[1.6rem]"
                  key={index}
                >
                  <div className="flex h-[4.8rem] items-center justify-between bg-status-grey px-[1.2rem] py-0">
                    <h2 className="font-paragraph text-[1.8rem] leading-[normal] font-semibold text-[#210d13]">
                      Ride #{index + 1}
                    </h2>
                    {rides.length > 1 && (
                      <Button
                        type="button"
                        className="m-[0.4rem_0.8rem_0.4rem_0]! inline-flex items-center gap-[0.8rem] rounded-[0.4rem]! border! border-status-red-text! bg-status-red-fill! px-[1.2rem]! py-[0.8rem]! text-[1.4rem]! font-semibold text-status-red-text! hover:bg-status-red-stroke-weak!"
                        aria-label={`Remove ride ${index + 1}`}
                        onClick={() =>
                          setRides((current) =>
                            current.filter(
                              (_, rideIndex) => rideIndex !== index,
                            ),
                          )
                        }
                      >
                        <TrashIcon
                          size={ICON_SIZES.inline}
                          aria-hidden="true"
                        />
                        Remove
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-[10.6rem_10.7rem_24.4rem_minmax(0,1fr)_minmax(0,1fr)_7.5rem] items-end gap-[clamp(1.6rem,2.8vw,3.2rem)] pt-[1.2rem] compact-form:grid-cols-2">
                    <div className={fieldLabel}>
                      Ride Date
                      <Popover.Root
                        open={openCalendar === index}
                        onOpenChange={(open) =>
                          setOpenCalendar(open ? index : null)
                        }
                      >
                        <Popover.Trigger asChild>
                          <button
                            type="button"
                            className={`${fieldInput} flex cursor-pointer items-center justify-between gap-[0.4rem] hover:bg-grey-fill-weak`}
                            aria-label={`Ride ${index + 1} date, ${format(selectedDate, "MMMM d, yyyy")}`}
                          >
                            {format(selectedDate, "MM/dd/yy")}
                            <CalendarDotsIcon
                              size={ICON_SIZES.inline}
                              aria-hidden="true"
                            />
                          </button>
                        </Popover.Trigger>
                        <Popover.Portal>
                          <DatePickerModal
                            mode="date"
                            selectedDate={selectedDate}
                            minDate={firstRideDate}
                            onSelect={(date) =>
                              updateRide(index, {
                                date: format(date, "yyyy-MM-dd"),
                              })
                            }
                            onClose={() => setOpenCalendar(null)}
                            shortcuts={[]}
                            align="start"
                            ariaLabel={`Choose ride ${index + 1} date`}
                          />
                        </Popover.Portal>
                      </Popover.Root>
                    </div>
                    <label className={fieldLabel}>
                      Pickup Time
                      <TimeInput
                        minuteIncrement={RIDE_TIME_INCREMENT_MINUTES}
                        inputClassName={fieldInput}
                        value={ride.pickupTime}
                        onChange={(value) =>
                          updateRide(index, { pickupTime: value })
                        }
                        min={earliest ?? SERVICE_END_TIME}
                        max={SERVICE_END_TIME}
                        disabled={!earliest}
                        aria-label={`Ride ${index + 1} pickup time`}
                      />
                    </label>
                    <label
                      className={`${fieldLabel} min-w-0 compact-form:col-span-2`}
                    >
                      Trip Window
                      <span className="flex items-center gap-[0.8rem]">
                        <TimeInput
                          minuteIncrement={RIDE_TIME_INCREMENT_MINUTES}
                          className="min-w-0 flex-1"
                          inputClassName={fieldInput}
                          value={ride.windowFrom}
                          onChange={(value) =>
                            updateRide(index, { windowFrom: value })
                          }
                          min={SERVICE_START_TIME}
                          max={ride.pickupTime}
                          disabled={!ride.pickupTime}
                          aria-label={`Ride ${index + 1} earliest pickup`}
                        />
                        <span>—</span>
                        <TimeInput
                          minuteIncrement={RIDE_TIME_INCREMENT_MINUTES}
                          className="min-w-0 flex-1"
                          inputClassName={fieldInput}
                          value={ride.windowTo}
                          onChange={(value) =>
                            updateRide(index, { windowTo: value })
                          }
                          min={ride.pickupTime}
                          max={SERVICE_END_TIME}
                          disabled={!ride.pickupTime}
                          aria-label={`Ride ${index + 1} latest drop-off`}
                        />
                      </span>
                    </label>
                    <label className={fieldLabel}>
                      Pickup Location
                      <SearchableSelect
                        inputClassName={fieldInput}
                        value={ride.pickup}
                        onChange={(pickup) => updateRide(index, { pickup })}
                        options={locationOptions.filter(
                          (option) => option.value !== ride.dropoff,
                        )}
                        placeholder="Search pickup location"
                        aria-label={`Ride ${index + 1} pickup location`}
                      />
                    </label>
                    <label className={fieldLabel}>
                      Dropoff Location
                      <SearchableSelect
                        inputClassName={fieldInput}
                        value={ride.dropoff}
                        onChange={(dropoff) => updateRide(index, { dropoff })}
                        options={locationOptions.filter(
                          (option) => option.value !== ride.pickup,
                        )}
                        placeholder="Search dropoff location"
                        aria-label={`Ride ${index + 1} dropoff location`}
                      />
                    </label>
                    <label className={`${fieldLabel} items-start`}>
                      Recurring
                      <Switch
                        className="h-[3.2rem] compact-form:h-[4.4rem]"
                        checked={ride.recurring}
                        onCheckedChange={(checked) =>
                          updateRide(index, { recurring: checked })
                        }
                      />
                    </label>
                  </div>
                  {ride.recurring && (
                    <RecurrenceFields
                      frequency={ride.frequency}
                      onFrequencyChange={(frequency) =>
                        updateRide(index, { frequency })
                      }
                      daysOfWeek={ride.repeatsOn}
                      endsOn={ride.ends}
                      minDate={ride.date}
                      onDaysChange={(repeatsOn) =>
                        updateRide(index, { repeatsOn })
                      }
                      onEndChange={(ends) => updateRide(index, { ends })}
                    />
                  )}
                </section>
              );
            })}
          </div>
          <Button
            type="button"
            className="mt-[2.4rem] rounded-[0.4rem]! border! border-[#1f438b]! bg-transparent! px-[1.6rem]! py-4! text-[1.6rem]! leading-[normal]! font-semibold text-[#1f438b]!"
            disabled={rides.length >= 25 || submitting}
            onClick={() => setRides((current) => [...current, newRide()])}
          >
            Add ride request
          </Button>
          <div className="mt-[11.2rem] flex items-center justify-end gap-[3.2rem] text-[1.6rem] text-[#796c6e] compact-form:flex-col compact-form:items-stretch compact-form:gap-[1.2rem]">
            <span>
              You are requesting <b>{rides.length}</b> ride(s).
            </span>
            <Button
              type="submit"
              variant="primary"
              size="large"
              className="h-[4.8rem]! w-[22.3rem] cursor-pointer rounded-[0.4rem]! border-0 bg-[#1f438b]! text-[1.8rem]!
                leading-[normal]! font-semibold text-white disabled:cursor-wait disabled:opacity-60
                compact-form:w-full"
              disabled={submitting}
            >
              {submitting ? "Submitting..." : "Submit"}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}

const styles = {
  main: "max-w-[107.4rem] my-0 mx-auto p-[6.4rem_0_8rem] compact-form:p-[2.4rem_1.6rem_6rem]",
};

const fieldText =
  "font-paragraph text-[1.2rem] leading-[1.6rem] font-normal text-grey-text-strong compact-form:text-[1.6rem] compact-form:leading-8";

const fieldLabel = `flex min-w-0 flex-col gap-[0.8rem] ${fieldText}`;
const fieldInput = `h-[3.2rem] w-full min-w-0 rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken px-[0.8rem]
  placeholder:text-grey-text-weak focus-visible:outline-2 focus-visible:outline-brand-text compact-form:h-[4.4rem] ${fieldText}`;
