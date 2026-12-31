"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import { CalendarBlankIcon, WarningCircleIcon } from "@phosphor-icons/react";
import PickupDemandHeatmap from "@/components/admin/dashboard/PickupDemandHeatmap";
import DashboardChart from "@/components/admin/dashboard/DashboardChart";
import DashboardMetrics from "@/components/admin/dashboard/DashboardMetrics";
import DashboardReportState from "@/components/admin/dashboard/DashboardReportState";
import { useStatistics } from "@/hooks/admin/useStatistics";
import { ReportingPeriod } from "@/types/reportingEnums";

const outcomeColors = {
  Completed: "--color-status-green-text",
  Cancelled: "--color-status-red-text",
  "No-show": "--color-status-amber-text",
  Open: "--color-brand-accent",
} as const;

const number = new Intl.NumberFormat("en-US");
const percent = new Intl.NumberFormat("en-US", {
  style: "percent",
  maximumFractionDigits: 1,
});

export default function DashboardPage() {
  const { period, stats, changes, ...status } = useStatistics();
  const hasRides = stats.total > 0;
  const outcomes = (
    Object.keys(stats.outcomes) as (keyof typeof stats.outcomes)[]
  ).map((label) => ({
    label,
    count: stats.outcomes[label],
    color: outcomeColors[label],
  }));
  const completion =
    stats.completionRate === null ? null : percent.format(stats.completionRate);
  const metrics = [
    {
      label: "Total rides",
      value: stats.total,
      info: "Includes all ride statuses",
      change: changes?.total,
      Icon: CalendarBlankIcon,
    },
    {
      label: "Needs admin attention",
      value: stats.needsAttention,
      info: "Requests and changes to review",
      Icon: WarningCircleIcon,
    },
  ];

  return (
    <DashboardReportState {...status}>
      <DashboardMetrics metrics={metrics} compact />

      {hasRides ? (
        <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] items-start gap-[1.6rem] max-tablet:grid-cols-[minmax(0,1fr)]">
          <section
            className="flex min-w-0 scroll-mt-(--layout-content-pad-y) flex-col gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base p-[2.4rem] max-tablet:p-[1.6rem]"
            aria-labelledby="ride-volume"
          >
            <div>
              <h2
                id="ride-volume"
                className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3"
              >
                {period === ReportingPeriod.Yearly
                  ? "Rides by Month"
                  : "Rides by Day"}
              </h2>
            </div>
            <DashboardChart points={stats.volume} variant="volume" />
          </section>

          <section
            className="flex min-w-0 scroll-mt-(--layout-content-pad-y) flex-col gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base p-[2.4rem] max-tablet:p-[1.6rem]"
            aria-labelledby="ride-outcomes"
          >
            <div>
              <h2
                id="ride-outcomes"
                className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3"
              >
                Ride Outcomes
              </h2>
            </div>
            <DashboardChart
              points={outcomes}
              variant="outcomes"
              valueLabel={completion}
            />
            <dl className="grid grid-cols-2 gap-x-[1.6rem] gap-y-[0.8rem] text-(length:--text-mobile-paragraph-2) max-tablet:grid-cols-1">
              {outcomes.map(({ label, count, color }) => (
                <div
                  key={label}
                  className="flex items-baseline justify-between gap-[0.4rem]"
                >
                  <dt>
                    <i
                      className="mr-[0.6rem] inline-block size-[0.9rem] rounded-full"
                      style={{ backgroundColor: `var(${color})` }}
                      aria-hidden
                    />
                    {label}
                  </dt>
                  <dd className="font-bold">{number.format(count)}</dd>
                </div>
              ))}
            </dl>
          </section>

          <PickupDemandHeatmap
            intervals={stats.pickupTimes}
            counts={stats.weekdayDemand}
          />

          <section
            className="col-span-full flex min-w-0 scroll-mt-(--layout-content-pad-y) flex-col gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base p-[2.4rem] max-tablet:p-[1.6rem]"
            aria-labelledby="pickup-hours"
          >
            <div>
              <h2
                id="pickup-hours"
                className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3"
              >
                Pickup Demand
              </h2>
              <p className="m-0 mt-[0.4rem] text-(length:--text-mobile-paragraph-2) text-grey-text-weak">
                15-minute intervals
              </p>
            </div>
            <DashboardChart points={stats.pickupTimes} variant="distribution" />
          </section>
        </div>
      ) : (
        <section className="grid justify-items-center gap-[0.8rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base px-[1.6rem] py-16 text-center max-tablet:py-[1.6rem]">
          <CalendarBlankIcon
            size={ICON_SIZES.illustration}
            className="text-brand-text"
            aria-hidden="true"
          />
          <h2 className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3">
            No rides in this period
          </h2>
        </section>
      )}
    </DashboardReportState>
  );
}
