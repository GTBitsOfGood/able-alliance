"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import Link from "next/link";
import { useRouter, useSelectedLayoutSegment } from "next/navigation";
import { format } from "date-fns";
import {
  CarIcon,
  MapPinIcon,
  SquaresFourIcon,
  SteeringWheelIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import DatePicker from "@/components/ui/DatePicker";
import { dashboardSections, reportingPeriods } from "@/constants/reporting";
import { useReportingRange } from "@/hooks/admin/useStatistics";
import { estDateKey, parseCalendarDate } from "@/utils/dateEst";
import { DashboardSection, ReportingPeriod } from "@/types/reportingEnums";

const sectionIcons = {
  [DashboardSection.Overview]: SquaresFourIcon,
  [DashboardSection.Students]: UsersIcon,
  [DashboardSection.Drivers]: SteeringWheelIcon,
  [DashboardSection.Vehicles]: CarIcon,
  [DashboardSection.Locations]: MapPinIcon,
};

function reportHref(section: string, period: ReportingPeriod, date?: string) {
  const path =
    section === DashboardSection.Overview
      ? "/admin/dashboard"
      : `/admin/dashboard/${section}`;
  const query = new URLSearchParams({ view: period });
  if (date) query.set("date", date);
  return `${path}?${query}`;
}

export default function DashboardNavigation() {
  const router = useRouter();
  const section = useSelectedLayoutSegment() ?? DashboardSection.Overview;
  const { period, anchor, first } = useReportingRange();
  const today = parseCalendarDate(estDateKey(new Date()));
  const mode =
    period === ReportingPeriod.Weekly
      ? "week"
      : period === ReportingPeriod.Monthly
        ? "month"
        : "year";

  function selectDate(date: string) {
    router.push(reportHref(section, period, date), { scroll: false });
  }

  return (
    <>
      <section
        className="flex flex-wrap items-center justify-between gap-[1.2rem] py-[0.4rem] text-(length:--text-mobile-paragraph-2) max-tablet:flex-col max-tablet:items-start"
        aria-label="Reporting period"
      >
        <nav
          className="flex gap-[0.3rem] rounded-[0.6rem] bg-grey-fill-weak p-[0.4rem]"
          aria-label="Report view"
        >
          {Object.entries(reportingPeriods).map(([key, { label }]) => (
            <Link
              key={key}
              className="inline-flex min-h-[3.6rem] items-center justify-center
                rounded-[0.4rem] px-[1.2rem] py-[0.4rem] font-semibold text-brand-text no-underline hover:bg-brand-fill
                focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text active:text-brand-hover aria-current:bg-brand-text
                aria-current:text-solid-bg-base aria-current:hover:bg-brand-hover motion-safe:transition-colors"
              href={reportHref(section, key as ReportingPeriod, anchor)}
              aria-current={key === period ? "true" : undefined}
              prefetch={false}
              scroll={false}
            >
              {label}
            </Link>
          ))}
        </nav>

        <DatePicker
          mode={mode}
          selectedDate={format(first, "yyyy-MM-dd")}
          onDateChange={selectDate}
          ready
          allowPastWeeks
          compact
          shortcutDirection="previous"
          maxDate={today}
        />
      </section>

      <nav
        className="flex gap-2 overflow-x-auto border-b border-grey-stroke-weak"
        aria-label="Dashboard views"
      >
        {(Object.keys(dashboardSections) as DashboardSection[]).map((key) => {
          const Icon = sectionIcons[key];
          return (
            <Link
              key={key}
              className="inline-flex min-h-[4.8rem] flex-[1_0_auto] items-center
                justify-center gap-[0.8rem] border-b-2 border-transparent px-[1.6rem] py-[0.8rem] text-grey-text-weak
                no-underline hover:bg-grey-fill-weak hover:text-grey-text-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-text aria-[current=page]:border-grey-stroke-strong
                aria-[current=page]:font-semibold aria-[current=page]:text-grey-text-strong motion-safe:transition-colors"
              href={reportHref(key, period, anchor)}
              aria-current={key === section ? "page" : undefined}
              prefetch={false}
              scroll={false}
            >
              <span className="inline-flex shrink-0">
                <Icon size={ICON_SIZES.control} aria-hidden="true" />
              </span>
              {dashboardSections[key]}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
