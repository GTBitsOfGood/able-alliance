"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import {
  CalendarDotsIcon,
  CaretLeftIcon,
  CaretRightIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { Popover } from "radix-ui";
import {
  addDays,
  addMonths,
  addYears,
  startOfMonth,
  startOfYear,
  startOfWeek,
  differenceInCalendarWeeks,
  format,
} from "date-fns";
import DatePickerModal, {
  type DatePickerMode,
} from "@/components/ui/DatePickerModal";
import {
  estDateKey,
  estDayRange,
  estWeekRange,
  parseCalendarDate,
} from "@/utils/dateEst";

export default function DatePicker({
  weekOffset = 0,
  onWeekChange,
  mode: requestedMode,
  compact = false,
  shortcutDirection = "next",
  maxDate,
  ready,
  disabled = false,
  selectedDate,
  onDateChange,
  allowPastWeeks = false,
  appearance = "week",
  now,
}: {
  /** Use the schedule's clock so the heading and rides roll over together. */
  now?: number;
  appearance?: "week" | "date";
  mode?: DatePickerMode;
  compact?: boolean;
  shortcutDirection?: "previous" | "next";
  maxDate?: Date;
  weekOffset?: number;
  onWeekChange?: (offset: number) => void;
  ready: boolean;
  disabled?: boolean;
  /** Enable exact weekday selection while retaining the shared week navigator. */
  selectedDate?: string;
  onDateChange?: (date: string) => void;
  /** Allow browsing ride history or previous schedules. */
  allowPastWeeks?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const referenceDate = now === undefined ? new Date() : new Date(now);
  const currentWeek = parseCalendarDate(
    estDateKey(estWeekRange(0, referenceDate)[0]),
  );
  const selectedWeek = parseCalendarDate(
    estDateKey(estWeekRange(weekOffset, referenceDate)[0]),
  );
  const monday = addDays(selectedWeek, 1);
  const friday = addDays(selectedWeek, 5);
  const selectedDay = selectedDate ? parseCalendarDate(selectedDate) : monday;
  const rangeFormat =
    monday.getFullYear() === friday.getFullYear() ? "MMMM d" : "MMMM d, yyyy";
  const rangeLabel = `${format(monday, rangeFormat)} - ${format(friday, rangeFormat)}`;
  const mode: DatePickerMode =
    requestedMode ?? (onDateChange ? "date" : "week");
  const shift =
    mode === "month"
      ? addMonths
      : mode === "year"
        ? addYears
        : (date: Date, amount: number) => addDays(date, amount * 7);
  const periodStart =
    mode === "month"
      ? startOfMonth
      : mode === "year"
        ? startOfYear
        : (date: Date) =>
            requestedMode === "week"
              ? startOfWeek(date, { weekStartsOn: 1 })
              : addDays(date, 1 - date.getDay());
  const periodName =
    mode === "month" ? "month" : mode === "year" ? "year" : "week";
  const today = parseCalendarDate(estDateKey(referenceDate));
  const current = periodStart(today);
  const displayLabel =
    mode === "month"
      ? format(selectedDay, "MMMM yyyy")
      : mode === "year"
        ? format(selectedDay, "yyyy")
        : selectedDate
          ? `${format(periodStart(selectedDay), rangeFormat)} - ${format(addDays(periodStart(selectedDay), 4), rangeFormat)}`
          : rangeLabel;
  function changePeriod(amount: number) {
    if (onDateChange)
      onDateChange(format(shift(selectedDay, amount), "yyyy-MM-dd"));
    else
      onWeekChange?.(
        Math.max(allowPastWeeks ? -Infinity : 0, weekOffset + amount),
      );
  }

  function selectWeek(offset: number) {
    const targetOffset = allowPastWeeks ? offset : Math.max(0, offset);
    if (onDateChange) {
      const targetMonday = addDays(currentWeek, targetOffset * 7 + 1);
      onDateChange(format(targetMonday, "yyyy-MM-dd"));
    } else {
      onWeekChange?.(targetOffset);
    }
    setOpen(false);
  }

  const shortcuts =
    mode === "date"
      ? [
          {
            label: "Today",
            date: parseCalendarDate(
              estDateKey(estDayRange(0, referenceDate)[0]),
            ),
          },
          {
            label: "Tomorrow",
            date: parseCalendarDate(
              estDateKey(estDayRange(1, referenceDate)[0]),
            ),
          },
        ]
      : shortcutDirection === "previous"
        ? [
            { label: `Previous ${periodName}`, date: shift(current, -1) },
            { label: `This ${periodName}`, date: current },
          ]
        : [
            { label: `This ${periodName}`, date: current },
            { label: `Next ${periodName}`, date: shift(current, 1) },
          ];

  const weekButton = `group flex cursor-pointer items-center justify-center border-grey-stroke-weak enabled:hover:bg-grey-fill-weak disabled:cursor-default ${focusStyle ?? ""} ${compact ? "p-[0.6rem]" : "p-[1.2rem] max-tablet:p-[0.6rem]"}`;

  return (
    <nav
      className={
        appearance === "date"
          ? "flex items-center gap-4 font-paragraph text-mobile-paragraph-2 text-grey-text-strong"
          : `grid rounded-[0.8rem] bg-status-grey ${
              compact
                ? "min-h-[5.6rem] w-2xl max-w-full shrink-0 grid-cols-[4.4rem_minmax(0,1fr)_4.4rem]"
                : "min-h-32 grid-cols-[4.8rem_minmax(0,1fr)_4.8rem] tablet:min-h-[9.2rem] tablet:grid-cols-[8.4rem_minmax(0,1fr)_8.4rem]"
            }`
      }
      aria-label={
        appearance === "date"
          ? "Schedule date"
          : onDateChange
            ? "Browse schedule by week"
            : "Browse rides by week"
      }
    >
      {appearance === "week" && (
        <button
          type="button"
          className={`${weekButton ?? ""} rounded-l-[0.8rem] border-r`}
          aria-label="Previous week"
          disabled={
            !ready ||
            disabled ||
            (!allowPastWeeks && !selectedDate && weekOffset === 0)
          }
          onClick={() => changePeriod(-1)}
        >
          <CaretLeftIcon
            size={ICON_SIZES.control}
            className="group-disabled:opacity-15"
            aria-hidden="true"
          />
        </button>
      )}
      {appearance === "date" && <span>Date</span>}
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <button
            type="button"
            className={`cursor-pointer items-center enabled:hover:bg-grey-fill-weak ${focusStyle ?? ""} ${
              appearance === "date"
                ? "inline-flex justify-between gap-8 rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken p-[0.8rem] disabled:cursor-not-allowed disabled:opacity-50"
                : `flex min-w-0 flex-col justify-center text-center font-paragraph text-grey-text-weak ${
                    compact
                      ? "gap-[0.2rem] px-[1.2rem] py-[0.6rem] text-desktop-small"
                      : "gap-[0.4rem] px-[0.8rem] py-[1.2rem] text-mobile-paragraph-1 tablet:px-[1.2rem] tablet:text-desktop-paragraph-1"
                  }`
            }`}
            disabled={!ready || disabled}
            aria-label={
              appearance === "date"
                ? `Choose schedule date, ${format(selectedDay, "MMMM d, yyyy")}`
                : `Choose ${periodName}, ${displayLabel}`
            }
          >
            {appearance === "date" ? (
              <>
                <span>{format(selectedDay, "MM/dd/yy")}</span>
                <CalendarDotsIcon
                  size={ICON_SIZES.control}
                  weight="regular"
                  aria-hidden="true"
                />
              </>
            ) : (
              <>
                <span>
                  {mode === "month"
                    ? "Month of"
                    : mode === "year"
                      ? "Year"
                      : "Week of"}
                </span>
                <span
                  className={`font-heading font-normal text-grey-text-strong max-tablet:text-balance ${
                    compact
                      ? "text-desktop-paragraph-2"
                      : "text-desktop-heading-4 tablet:text-desktop-heading-2"
                  }`}
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {ready ? displayLabel : "Loading…"}
                </span>
              </>
            )}
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <DatePickerModal
            mode={mode}
            selectedDate={selectedDay}
            onClose={() => setOpen(false)}
            onSelect={(date) => {
              if (onDateChange) onDateChange(format(date, "yyyy-MM-dd"));
              else selectWeek(differenceInCalendarWeeks(date, currentWeek));
            }}
            maxDate={maxDate}
            minDate={!allowPastWeeks && !onDateChange ? currentWeek : undefined}
            shortcuts={shortcuts}
            ariaLabel={
              onDateChange ? "Choose a schedule date" : "Choose a week"
            }
          />
        </Popover.Portal>
      </Popover.Root>
      {appearance === "week" && (
        <button
          type="button"
          className={`${weekButton ?? ""} rounded-r-[0.8rem] border-l`}
          aria-label="Next week"
          disabled={
            !ready ||
            disabled ||
            (!!maxDate && shift(periodStart(selectedDay), 1) > maxDate)
          }
          onClick={() => changePeriod(1)}
        >
          <CaretRightIcon
            size={ICON_SIZES.control}
            className="group-disabled:opacity-15"
            aria-hidden="true"
          />
        </button>
      )}
    </nav>
  );
}

const focusStyle =
  "focus-visible:outline-2 focus-visible:outline-offset-[0.3rem] focus-visible:outline-brand-text";
