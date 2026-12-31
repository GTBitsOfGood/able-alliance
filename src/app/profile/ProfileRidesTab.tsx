"use client";

import { apiRequestJson } from "@/lib/apiClient";

import { getTotalDelayMinutes } from "@/utils/rideDelay";

import { RouteStatus, UserType } from "@db/generated/enums";

import { useCallback, useEffect, useMemo, useState } from "react";
import { isRouteDelayed, routeDisplayLabel } from "@/utils/route-status";

import {
  estWeekRange,
  formatEstTime,
  formatEstDate,
  withDelay,
} from "@/utils/dateEst";
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { useLatestRequest } from "@/hooks/useLatestRequest";

import { type RouteResponse as Route } from "@/types/api";

enum RideFilter {
  All = "all",
  ThisWeek = "this-week",
  NextWeek = "next-week",
}

type Filter = RideFilter;

function inRange(iso: string, start: Date, end: Date): boolean {
  const t = new Date(iso).getTime();
  return t >= start.getTime() && t <= end.getTime();
}

function getWeekRange(offset: 0 | 1): [Date, Date] {
  return estWeekRange(offset);
}

function fmtWeekLabel(start: Date, end: Date): string {
  const s = formatEstDate(start, { month: "short", day: "numeric" });
  const e = formatEstDate(end, { month: "short", day: "numeric" });
  return `Week of ${s} - ${e}`;
}

function fmtTime(iso: string, delayMinutes = 0): string {
  return formatEstTime(withDelay(new Date(iso), delayMinutes));
}

function fmtDate(iso: string): string {
  return formatEstDate(new Date(iso), {
    month: "numeric",
    day: "numeric",
    year: "numeric",
  });
}

function statusChipClass(status: Route["status"], delayed = false): string {
  if (delayed) {
    return "bg-status-yellow text-grey-text-strong";
  }
  switch (status) {
    case RouteStatus.Scheduled:
      return "bg-status-yellow text-grey-text-strong";
    case RouteStatus.EnRoute:
    case RouteStatus.Arrived:
    case RouteStatus.Pickedup:
      return "bg-status-yellow text-grey-text-strong";
    case RouteStatus.Completed:
      return "bg-status-green text-status-green-text";
    case RouteStatus.Requested:
      return "bg-admin-bg text-grey-text-strong";
    case RouteStatus.CancelledByStudent:
    case RouteStatus.CancelledByAdmin:
      return "bg-status-yellow text-grey-text-strong";
    case RouteStatus.Missing:
      return "bg-status-pink text-grey-text-strong";
    default:
      return "bg-status-grey text-grey-text-strong";
  }
}

export function ProfileRidesTab({
  userId,
  userType,
}: {
  userId: string;
  userType: typeof UserType.Student | typeof UserType.Driver | "Vehicle";
}) {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // A failed background refresh keeps the current rows and only shows this.
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>(
    userType === "Vehicle" ? RideFilter.ThisWeek : RideFilter.All,
  );

  const beginRequest = useLatestRequest();

  const fetchRides = useCallback(
    async (options?: { silent?: boolean }) => {
      const isLatest = beginRequest();
      const param =
        userType === UserType.Driver
          ? `driver=${userId}`
          : userType === "Vehicle"
            ? `vehicle=${userId}`
            : `student=${userId}`;
      try {
        const routesData = await apiRequestJson<Route[]>(
          `/api/routes?${param}`,
        );
        if (!isLatest()) return;
        setRoutes(Array.isArray(routesData) ? routesData : []);
        setError(null);
        setRefreshError(null);
      } catch {
        if (!isLatest()) return;
        if (options?.silent) {
          setRefreshError(
            "Couldn't refresh rides. Showing the last loaded data.",
          );
        } else {
          setError("Failed to load rides.");
        }
      } finally {
        if (isLatest()) setLoading(false);
      }
    },
    [userId, userType, beginRequest],
  );

  useEffect(() => {
    // This effect starts an asynchronous API request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchRides();
  }, [fetchRides]);

  useRouteUpdates(() => {
    void fetchRides({ silent: true });
  });

  const filtered = useMemo(() => {
    if (filter === RideFilter.All) return routes;
    const offset = filter === RideFilter.ThisWeek ? 0 : 1;
    const [s, e] = getWeekRange(offset);
    return routes.filter((r) => inRange(r.scheduledPickupTime, s, e));
  }, [routes, filter]);

  const [thisWeekStart, thisWeekEnd] = getWeekRange(0);
  const [nextWeekStart, nextWeekEnd] = getWeekRange(1);
  const weekLabel =
    filter === RideFilter.ThisWeek
      ? fmtWeekLabel(thisWeekStart, thisWeekEnd)
      : fmtWeekLabel(nextWeekStart, nextWeekEnd);

  return (
    <div className="flex flex-col gap-[1.6rem] px-0 py-[2.4rem]">
      {/* Filter tabs */}
      {userType === "Vehicle" ? (
        <>
          <div className="flex gap-0 [border-bottom:1px_solid_rgba(34,7,11,0.12)]">
            <button
              type="button"
              className={`${styles.tabBtn} ${filter === RideFilter.ThisWeek ? styles.tabBtnActive : styles.tabBtnInactive}`}
              onClick={() => setFilter(RideFilter.ThisWeek)}
            >
              This week
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${filter === RideFilter.NextWeek ? styles.tabBtnActive : styles.tabBtnInactive}`}
              onClick={() => setFilter(RideFilter.NextWeek)}
            >
              Next week
            </button>
          </div>
          <span className="mt-[2.4rem] mb-[1.6rem] font-heading text-[2.4rem] leading-[3.2rem] text-grey-text-strong">
            {weekLabel}
          </span>
        </>
      ) : (
        <div className="flex gap-8">
          <button
            type="button"
            className={`${styles.filterBtn} ${filter === RideFilter.All ? styles.filterBtnActive : styles.filterBtnOutline}`}
            onClick={() => setFilter(RideFilter.All)}
          >
            All
          </button>
          <button
            type="button"
            className={`${styles.filterBtn} ${filter === RideFilter.ThisWeek ? styles.filterBtnActive : styles.filterBtnOutline}`}
            onClick={() => setFilter(RideFilter.ThisWeek)}
          >
            This week
          </button>
          <button
            type="button"
            className={`${styles.filterBtn} ${filter === RideFilter.NextWeek ? styles.filterBtnActive : styles.filterBtnOutline}`}
            onClick={() => setFilter(RideFilter.NextWeek)}
          >
            Next week
          </button>
        </div>
      )}

      {loading && (
        <p className="px-0 py-8 font-paragraph text-[1.4rem] text-(--color-grey-text-weak,#6b7280)">
          Loading…
        </p>
      )}
      {error && <p className={styles.errorMsg}>{error}</p>}
      {!error && refreshError && (
        <p className={styles.errorMsg} role="status">
          {refreshError}
        </p>
      )}

      {!loading && !error && (
        <div className="w-full overflow-hidden rounded-[0.8rem] [border:1px_solid_var(--color-grey-stroke-weak,#e5e7eb)]">
          <table className="w-full table-auto border-collapse font-paragraph text-[1.4rem]">
            <thead>
              <tr className="bg-brand-surface [border-bottom:1px_solid_rgba(34,7,11,0.1)]">
                {userType === "Vehicle" ? (
                  <th className={styles.th}>Student</th>
                ) : userType === UserType.Driver ? (
                  <th className={styles.th}>Student</th>
                ) : (
                  <th className={styles.th}>Driver</th>
                )}
                {userType === "Vehicle" ? (
                  <th className={styles.th}>Driver</th>
                ) : (
                  <th className={styles.th}>Vehicle ID</th>
                )}
                <th className={styles.th}>Date</th>
                <th className={styles.th}>Pickup</th>
                <th className={styles.th}>Dropoff</th>
                <th className={styles.th}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-8 py-[3.2rem] text-center text-[1.4rem] text-(--color-grey-text-weak,#6b7280)"
                  >
                    No rides found.
                  </td>
                </tr>
              ) : (
                filtered.map((route) => {
                  const col1 =
                    userType === UserType.Student
                      ? route.driver
                        ? `${route.driver.firstName} ${route.driver.lastName}`.trim()
                        : "—"
                      : `${route.student.preferredName || route.student.firstName} ${route.student.lastName}`.trim();
                  const col2 =
                    userType === "Vehicle"
                      ? route.driver
                        ? `${route.driver.firstName} ${route.driver.lastName}`.trim()
                        : "—"
                      : (route.vehicle?.vehicleId ?? "—");
                  const pickup = `${fmtTime(route.scheduledPickupTime, getTotalDelayMinutes(route))} @ ${route.pickup.name}`;
                  const dropoff = route.estimatedDropoffTime
                    ? `${fmtTime(route.estimatedDropoffTime, getTotalDelayMinutes(route))} @ ${route.dropoff.name}`
                    : `— @ ${route.dropoff.name}`;
                  return (
                    <tr
                      key={route.id}
                      className="[border-bottom:1px_solid_rgba(34,7,11,0.05)] last:[border-bottom:none] hover:bg-solid-bg-sunken"
                    >
                      <td className={styles.td}>{col1}</td>
                      <td className={styles.td}>{col2}</td>
                      <td className={styles.td}>
                        {fmtDate(route.scheduledPickupTime)}
                      </td>
                      <td className={styles.td}>{pickup}</td>
                      <td className={styles.td}>{dropoff}</td>
                      <td className={styles.td}>
                        <span
                          className={`inline-block rounded-[2.4rem] px-[1.2rem] py-[0.4rem] text-[1.2rem] font-normal whitespace-nowrap ${statusChipClass(route.status, isRouteDelayed(route))}`}
                        >
                          {routeDisplayLabel(route)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const styles = {
  filterBtn:
    "min-w-[5.4rem] cursor-pointer rounded-[0.8rem] border-none px-[1.6rem] py-[0.8rem] font-paragraph text-[1.8rem] leading-[2.4rem] [transition:background_0.15s,color_0.15s]",
  filterBtnActive: "bg-[#416ebc] text-white font-semibold",
  filterBtnOutline:
    "bg-status-grey text-grey-text-strong font-normal hover:bg-[#e0dede]",
  errorMsg:
    "text-[1.4rem] font-paragraph text-(--color-status-red-text,#991b1b) py-8 px-0",
  th: `profileRides-th relative p-[1.6rem] text-left font-paragraph text-[1.6rem] font-bold whitespace-nowrap
        text-grey-text-strong [&+.profileRides-th::before]:absolute [&+.profileRides-th::before]:top-1/2
        [&+.profileRides-th::before]:left-0 [&+.profileRides-th::before]:h-[2.2rem]
        [&+.profileRides-th::before]:w-px [&+.profileRides-th::before]:transform-[translateY(-50%)]
        [&+.profileRides-th::before]:bg-[rgba(34,7,11,0.15)] [&+.profileRides-th::before]:[content:'']`,
  td: "p-[1.6rem] text-[rgba(34,7,11,0.7)] text-[1.4rem] whitespace-nowrap",
  tabBtn:
    "-mb-px cursor-pointer border-b-2 px-8 pt-[0.8rem] pb-4 font-paragraph text-[1.6rem] transition-colors",
  tabBtnInactive:
    "border-transparent text-grey-stroke-strong hover:text-grey-text-strong",
  tabBtnActive: "text-grey-text-strong border-grey-text-strong font-semibold",
};
