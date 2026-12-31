"use client";

import { ICON_SIZES } from "@/utils/iconSizes";
import { useState, type CSSProperties } from "react";
import {
  CarIcon,
  ChartBarIcon,
  MapPinIcon,
  SteeringWheelIcon,
  UsersIcon,
} from "@phosphor-icons/react";
import { useDashboardBreakdown } from "@/hooks/admin/useStatistics";
import { dashboardRideStatuses } from "@/constants/reporting";
import {
  type DashboardBreakdown as Breakdown,
  type DashboardDetailSection,
} from "@/types/reporting";
import Checkbox from "@/components/ui/Checkbox";
import DashboardChart from "./DashboardChart";
import DashboardMetrics from "./DashboardMetrics";
import DashboardReportState from "./DashboardReportState";
import LocationsMap from "@/components/admin/LocationsMap";
import { DashboardSection } from "@/types/reportingEnums";

const activityLabels = {
  [DashboardSection.Students]: {
    name: "Student",
    plural: "students",
    Icon: UsersIcon,
  },
  [DashboardSection.Drivers]: {
    name: "Driver",
    plural: "drivers",
    Icon: SteeringWheelIcon,
  },
  [DashboardSection.Vehicles]: {
    name: "Vehicle",
    plural: "vehicles",
    Icon: CarIcon,
  },
};

function breakdownContent(breakdown: Breakdown) {
  if (breakdown.section === DashboardSection.Locations) {
    const { rows } = breakdown;
    const active = rows.filter(({ total }) => total > 0).length;
    const stops = rows.reduce((sum, { total }) => sum + total, 0);

    return {
      Icon: MapPinIcon,
      plural: DashboardSection.Locations,
      title: "Stops by Location",
      metrics: [
        {
          label: "Locations with rides",
          value: active,
          total: rows.length,
          Icon: MapPinIcon,
        },
        {
          label: "Average rides per location",
          value: active ? stops / active : 0,
          info: "Counts pickups and drop-offs across locations with at least one ride in this period. Excludes locations with zero rides.",
          Icon: ChartBarIcon,
        },
      ],
      series: ["Pickups", "Drop-offs"] as const,
      seriesColors: ["--color-brand-text", "--color-brand-accent"],
      chart: rows.map(({ id, name, pickups, dropoffs }) => ({
        id,
        label: name,
        counts: [pickups, dropoffs],
      })),
    };
  }

  const { rows, total } = breakdown;
  const { name, plural, Icon } = activityLabels[breakdown.section];
  const active = rows.filter(({ total }) => total > 0).length;
  return {
    Icon,
    plural,
    title: `Rides by ${name}`,
    metrics: [
      {
        label: `${name}s with rides`,
        value: active,
        total: rows.length,
        Icon,
      },
      {
        label: `Average rides per ${name.toLowerCase()}`,
        value: active ? total / active : 0,
        info: `Average across ${plural} with at least one ride in this period. Excludes ${plural} with zero rides.`,
        Icon: ChartBarIcon,
      },
    ],
    series:
      breakdown.section === DashboardSection.Vehicles
        ? ["Rides"]
        : dashboardRideStatuses.map(({ label }) => label),
    seriesColors:
      breakdown.section === DashboardSection.Vehicles
        ? ["--color-brand-text"]
        : dashboardRideStatuses.map(({ color }) => color),
    chart: rows.map(({ id, name, total, statuses }) => ({
      id,
      label: name,
      counts:
        breakdown.section === DashboardSection.Vehicles
          ? [total]
          : dashboardRideStatuses.map(({ statuses: group }) =>
              group.reduce((total, status) => total + statuses[status], 0),
            ),
    })),
  };
}

export default function DashboardBreakdown({
  section,
}: {
  section: DashboardDetailSection;
}) {
  const { breakdown, ...status } = useDashboardBreakdown(section);
  const [hideEmptyLocations, setHideEmptyLocations] = useState(false);
  const locationRows =
    breakdown.section === DashboardSection.Locations
      ? breakdown.rows.filter(({ total }) => !hideEmptyLocations || total > 0)
      : [];
  const { Icon, plural, title, metrics, series, seriesColors, chart } =
    breakdownContent(breakdown);

  return (
    <DashboardReportState {...status}>
      {metrics && <DashboardMetrics metrics={metrics} compact />}
      {section === DashboardSection.Locations && (
        <div
          className="flex flex-wrap items-center gap-[0.8rem_2.4rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base p-[1.6rem] text-(length:--text-mobile-paragraph-2)"
          role="group"
          aria-label="Location settings"
        >
          <strong>Settings</strong>
          <div className="flex items-center gap-[0.8rem] text-(length:--text-mobile-paragraph-2)">
            <Checkbox
              id="hide-empty-locations"
              name="hide-empty-locations"
              checked={hideEmptyLocations}
              onCheckedChange={(checked) =>
                setHideEmptyLocations(checked === true)
              }
              aria-label="Hide locations with no rides"
            />
            <label className="cursor-pointer" htmlFor="hide-empty-locations">
              Hide locations with no rides
            </label>
          </div>
        </div>
      )}

      {breakdown.rows.length > 0 ? (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-[1.6rem]">
          <section
            className="flex min-w-0 scroll-mt-(--layout-content-pad-y) flex-col gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base p-[2.4rem] max-tablet:p-[1.6rem]"
            aria-labelledby="dashboard-ranking"
          >
            <div className="flex flex-wrap items-start justify-between gap-[1.2rem_2.4rem]">
              <div>
                <h2
                  id="dashboard-ranking"
                  className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3"
                >
                  {title}
                </h2>
              </div>
              {series.length > 1 && (
                <ul
                  className="m-[0.4rem_0_0] flex list-none flex-wrap gap-[0.8rem_1.6rem] p-0 text-(length:--text-mobile-paragraph-2)"
                  aria-label="Chart legend"
                >
                  {series.map((label, index) => (
                    <li
                      key={label}
                      className="flex items-center gap-[0.6rem] before:size-4 before:rounded-[0.2rem] before:bg-(--swatch)"
                      style={
                        {
                          "--swatch": `var(${seriesColors[index]})`,
                        } as CSSProperties
                      }
                    >
                      {label}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div
              className="max-h-180 overflow-y-auto"
              role="region"
              aria-label={title}
              tabIndex={0}
            >
              {section === DashboardSection.Locations &&
              locationRows.length === 0 ? (
                <p className="m-0 text-(length:--text-mobile-paragraph-2) text-grey-text-weak">
                  No locations with rides in this period.
                </p>
              ) : (
                <DashboardChart
                  variant="ranking"
                  points={
                    section === DashboardSection.Locations && hideEmptyLocations
                      ? chart.filter(({ counts }) =>
                          counts.some((count) => count > 0),
                        )
                      : chart
                  }
                  series={series}
                  seriesColors={seriesColors}
                  interactive={false}
                  labelTooltips
                />
              )}
            </div>
          </section>

          {breakdown.section === DashboardSection.Locations && (
            <section
              className="flex min-w-0 scroll-mt-(--layout-content-pad-y) flex-col gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base p-[2.4rem] max-tablet:p-[1.6rem]"
              aria-labelledby="location-activity-map"
            >
              <div>
                <h2
                  id="location-activity-map"
                  className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3"
                >
                  Location Activity
                </h2>
                <p className="m-0 mt-[0.4rem] text-(length:--text-mobile-paragraph-2) text-grey-text-weak">
                  Dot size shows pickups and drop-offs.
                </p>
              </div>
              <LocationsMap
                locations={locationRows.flatMap((location) =>
                  typeof location.latitude === "number" &&
                  Number.isFinite(location.latitude) &&
                  typeof location.longitude === "number" &&
                  Number.isFinite(location.longitude)
                    ? [
                        {
                          ...location,
                          latitude: location.latitude,
                          longitude: location.longitude,
                        },
                      ]
                    : [],
                )}
                scaleByActivity
              />
            </section>
          )}

          {breakdown.section === DashboardSection.Locations && (
            <section
              className="flex min-w-0 scroll-mt-(--layout-content-pad-y) flex-col gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base p-[2.4rem] max-tablet:p-[1.6rem]"
              aria-labelledby="location-pairs"
            >
              <div>
                <h2
                  id="location-pairs"
                  className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3"
                >
                  Most Common Trips
                </h2>
              </div>
              {breakdown.pairs.length === 0 ? (
                <p className="m-0 text-(length:--text-mobile-paragraph-2) text-grey-text-weak">
                  No trips in this period.
                </p>
              ) : (
                <ol className="m-0 list-none p-0">
                  {breakdown.pairs
                    .slice(0, 5)
                    .map(({ id, pickup, dropoff, count }, index) => (
                      <li
                        key={id}
                        className="flex items-center gap-[1.2rem] border-b border-grey-stroke-weak py-[1.2rem] last:border-0"
                      >
                        <span
                          className="min-w-[2.4rem] text-(length:--text-mobile-paragraph-2) text-grey-text-weak tabular-nums"
                          aria-hidden="true"
                        >
                          {index + 1}
                        </span>
                        <span className="flex min-w-0 flex-1 flex-wrap gap-[0.4rem_1.2rem] wrap-anywhere">
                          <span>{pickup}</span>
                          <span aria-label="to">→</span>
                          <span>{dropoff}</span>
                        </span>
                        <strong className="shrink-0 text-brand-text tabular-nums">
                          {count.toLocaleString()}{" "}
                          <span className="text-(length:--text-mobile-paragraph-2) font-normal text-grey-text-weak">
                            {count === 1 ? "ride" : "rides"}
                          </span>
                        </strong>
                      </li>
                    ))}
                </ol>
              )}
            </section>
          )}
        </div>
      ) : (
        <section className="grid justify-items-center gap-[0.8rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base px-[1.6rem] py-16 text-center max-tablet:py-[1.6rem]">
          <Icon
            size={ICON_SIZES.illustration}
            className="text-brand-text"
            aria-hidden="true"
          />
          <h2 className="font-heading text-mobile-heading-3 desktop:text-desktop-heading-3">
            No {plural} to show
          </h2>
        </section>
      )}
    </DashboardReportState>
  );
}
