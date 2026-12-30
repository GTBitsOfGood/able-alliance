"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";

import { addDays, format, startOfWeek } from "date-fns";

import DatePicker from "@/components/DatePicker/DatePicker";
import { estDateKey, parseCalendarDate } from "@/utils/dateEst";
import type { RouteEntry } from "@/types/admin";

interface ScheduleDateNavigationProps {
  date: string;
  routes: RouteEntry[];
  busy: boolean;
  isAdmin: boolean;
  changeDate: (date: string) => void;
}

export default function ScheduleDateNavigation({
  date,
  routes,
  busy,
  isAdmin,
  changeDate,
}: ScheduleDateNavigationProps) {
  const weekStart = startOfWeek(parseCalendarDate(date), { weekStartsOn: 1 });
  const week = Array.from({ length: 5 }, (_, index) =>
    addDays(weekStart, index),
  );

  return (
    <>
      <header className="flex items-center justify-between gap-[1.6rem] max-tablet:flex-wrap max-tablet:items-start">
        <h1 className="font-heading text-mobile-display tablet:text-mobile-heading-1 desktop:text-desktop-heading-1">
          Schedule
        </h1>
        <DatePicker
          appearance="date"
          ready={isAdmin}
          disabled={busy}
          selectedDate={date}
          onDateChange={changeDate}
          allowPastWeeks
        />
      </header>

      <nav
        className="flex items-stretch gap-[1.2rem]"
        aria-label="Schedule days"
      >
        <button
          type="button"
          className="inline-flex min-h-[3.6rem] min-w-[3.6rem] shrink-0 cursor-pointer items-center justify-center rounded-[0.4rem] border-none bg-transparent p-[0.6rem] text-desktop-heading-4 enabled:hover:bg-grey-fill-weak"
          aria-label="Previous week"
          disabled={busy}
          onClick={() =>
            changeDate(
              format(addDays(parseCalendarDate(date), -7), "yyyy-MM-dd"),
            )
          }
        >
          <CaretLeftIcon size={ICON_SIZES.control} aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 overflow-x-auto">
          {week.map((day) => {
            const key = format(day, "yyyy-MM-dd");
            const remaining = routes.filter(
              (r) =>
                r.status === "Requested" &&
                r.scheduledPickupTime &&
                estDateKey(new Date(r.scheduledPickupTime)) === key,
            ).length;

            return (
              <button
                key={key}
                className={`flex min-w-44 flex-1 cursor-pointer flex-col items-start gap-[0.4rem] bg-transparent px-[0.8rem] py-4
                    text-left enabled:hover:bg-brand-fill max-tablet:min-w-42 ${
                      date === key
                        ? "border-b-[0.3rem] border-b-brand-text font-bold text-brand-text"
                        : "border-b border-b-grey-stroke-weak text-grey-text-strong"
                    }`}
                aria-current={date === key ? "date" : undefined}
                disabled={busy}
                onClick={() => changeDate(key)}
              >
                <span>{format(day, "EEE, MMM d")}</span>
                <small className="text-desktop-small font-normal text-grey-text-weak">
                  {remaining ? `${remaining} left` : "No pending requests"}
                </small>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className="inline-flex min-h-[3.6rem] min-w-[3.6rem] shrink-0 cursor-pointer items-center justify-center rounded-[0.4rem] border-none bg-transparent p-[0.6rem] text-desktop-heading-4 enabled:hover:bg-grey-fill-weak"
          aria-label="Next week"
          disabled={busy}
          onClick={() =>
            changeDate(
              format(addDays(parseCalendarDate(date), 7), "yyyy-MM-dd"),
            )
          }
        >
          <CaretRightIcon size={ICON_SIZES.control} aria-hidden="true" />
        </button>
      </nav>
    </>
  );
}
