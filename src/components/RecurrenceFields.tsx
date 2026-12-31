"use client";

import Button from "@/components/ui/Button";
import { RecurrenceFrequency } from "@/schemas/rideSeries";

const DAYS = [
  { label: "M", name: "Monday", weekday: 1 },
  { label: "Tu", name: "Tuesday", weekday: 2 },
  { label: "W", name: "Wednesday", weekday: 3 },
  { label: "Th", name: "Thursday", weekday: 4 },
  { label: "F", name: "Friday", weekday: 5 },
];

export default function RecurrenceFields({
  daysOfWeek,
  endsOn,
  onDaysChange,
  onEndChange,
  minDate,
  frequency,
  onFrequencyChange,
  compact = false,
}: {
  daysOfWeek: number[];
  endsOn: string;
  onDaysChange: (days: number[]) => void;
  onEndChange: (date: string) => void;
  minDate?: string;
  frequency: RecurrenceFrequency;
  onFrequencyChange: (frequency: RecurrenceFrequency) => void;
  compact?: boolean;
}) {
  const fieldClass =
    "min-h-[4.4rem] w-full rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken px-[0.8rem] text-grey-text-weak";
  const labelClass = "flex flex-col gap-[0.8rem] text-grey-text-strong";

  return (
    <div
      className={`grid items-end pt-[1.2rem] font-paragraph text-mobile-paragraph-1 desktop:text-desktop-paragraph-2 ${
        compact
          ? "grid-cols-1 gap-8"
          : "grid-cols-[31.4rem_39.8rem_10.7rem] gap-[3.2rem] compact-form:grid-cols-2"
      }`}
    >
      <label className={labelClass}>
        Frequency
        <select
          className={fieldClass}
          value={frequency}
          onChange={(event) =>
            onFrequencyChange(event.target.value as RecurrenceFrequency)
          }
        >
          <option value={RecurrenceFrequency.weekly}>Weekly</option>
          <option value={RecurrenceFrequency.biweekly}>Every two weeks</option>
          <option value={RecurrenceFrequency.monthly}>Monthly</option>
        </select>
      </label>
      {frequency === RecurrenceFrequency.monthly && minDate && (
        <p className="order-1 col-span-full m-0 text-[1.4rem] leading-8 text-grey-text-weak">
          Repeats on the{" "}
          {
            ["first", "second", "third", "fourth", "fifth"][
              Math.floor((Number(minDate.slice(-2)) - 1) / 7)
            ]
          }{" "}
          occurrence of each selected weekday every month.
          {Number(minDate.slice(-2)) > 28
            ? " Months without a fifth occurrence are skipped."
            : ""}
        </p>
      )}

      <fieldset className={compact ? undefined : "compact-form:col-span-2"}>
        <legend className="mb-[0.8rem] text-grey-text-strong">
          Repeats on
        </legend>
        <div className="flex gap-[1.2rem] compact-form:flex-wrap">
          {DAYS.map(({ label, name, weekday }) => (
            <Button
              key={weekday}
              type="button"
              aria-label={name}
              aria-pressed={daysOfWeek.includes(weekday)}
              className={`h-[4.4rem]! rounded-[0.4rem]! border p-0! text-mobile-paragraph-1! desktop:text-desktop-paragraph-2! ${compact ? "min-w-0 flex-1" : "w-28"} ${
                daysOfWeek.includes(weekday)
                  ? "border-brand-text bg-brand-text text-solid-bg-base"
                  : "border-grey-stroke-weak bg-solid-bg-sunken! text-grey-text-weak!"
              }`}
              onClick={() =>
                onDaysChange(
                  daysOfWeek.includes(weekday)
                    ? daysOfWeek.filter((day) => day !== weekday)
                    : [...daysOfWeek, weekday],
                )
              }
            >
              {label}
            </Button>
          ))}
        </div>
      </fieldset>

      <label className={labelClass}>
        Ends
        <input
          className={fieldClass}
          type="date"
          value={endsOn}
          min={minDate}
          onChange={(event) => onEndChange(event.target.value)}
        />
      </label>
    </div>
  );
}
