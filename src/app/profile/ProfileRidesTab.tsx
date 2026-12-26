"use client";

import { getTotalDelayMinutes } from "@/utils/rideDelay";

import { RouteStatus } from "@db/generated/enums";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { isRouteDelayed, routeDisplayLabel } from "@/utils/route-status";
import styles from "./profileRides.module.css";
import {
  estWeekRange,
  formatEstTime,
  formatEstDate,
  withDelay,
} from "@/utils/dateEst";
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { useLatestRequest } from "@/hooks/useLatestRequest";

import type { RouteResponse as Route } from "@/types/api";

type Filter = "all" | "this-week" | "next-week";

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

function statusChipStyle(
  status: Route["status"],
  delayed = false,
): React.CSSProperties {
  if (delayed) {
    return {
      background: "var(--color-status-yellow)",
      color: "var(--color-grey-text-strong)",
    };
  }
  switch (status) {
    case RouteStatus.Scheduled:
      return {
        background: "var(--color-status-yellow)",
        color: "var(--color-grey-text-strong)",
      };
    case RouteStatus.EnRoute:
    case RouteStatus.Arrived:
    case RouteStatus.Pickedup:
      return {
        background: "var(--color-status-yellow)",
        color: "var(--color-grey-text-strong)",
      };
    case RouteStatus.Completed:
      return {
        background: "var(--color-status-green)",
        color: "var(--color-status-green-text)",
      };
    case RouteStatus.Requested:
      return {
        background: "var(--color-admin-bg)",
        color: "var(--color-grey-text-strong)",
      };
    case RouteStatus.CancelledByStudent:
    case RouteStatus.CancelledByAdmin:
      return {
        background: "var(--color-status-yellow)",
        color: "var(--color-grey-text-strong)",
      };
    case RouteStatus.Missing:
      return {
        background: "var(--color-status-pink)",
        color: "var(--color-grey-text-strong)",
      };
    default:
      return {
        background: "var(--color-status-grey)",
        color: "var(--color-grey-text-strong)",
      };
  }
}

export function ProfileRidesTab({
  userId,
  userType,
}: {
  userId: string;
  userType: "Student" | "Driver" | "Vehicle";
}) {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // A failed background refresh keeps the current rows and only shows this.
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>(
    userType === "Vehicle" ? "this-week" : "all",
  );

  const beginRequest = useLatestRequest();

  const fetchRides = useCallback(
    async (options?: { silent?: boolean }) => {
      const isLatest = beginRequest();
      const param =
        userType === "Driver"
          ? `driver=${userId}`
          : userType === "Vehicle"
            ? `vehicle=${userId}`
            : `student=${userId}`;
      try {
        const routesRes = await fetch(`/api/routes?${param}`);
        if (!routesRes.ok) throw new Error("Request failed");
        const routesData = await routesRes.json();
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
    if (filter === "all") return routes;
    const offset = filter === "this-week" ? 0 : 1;
    const [s, e] = getWeekRange(offset);
    return routes.filter((r) => inRange(r.scheduledPickupTime, s, e));
  }, [routes, filter]);

  const [thisWeekStart, thisWeekEnd] = getWeekRange(0);
  const [nextWeekStart, nextWeekEnd] = getWeekRange(1);
  const weekLabel =
    filter === "this-week"
      ? fmtWeekLabel(thisWeekStart, thisWeekEnd)
      : fmtWeekLabel(nextWeekStart, nextWeekEnd);

  return (
    <div className={styles.container}>
      {/* Filter tabs */}
      {userType === "Vehicle" ? (
        <>
          <div className={styles.tabRow}>
            <button
              type="button"
              className={`${styles.tabBtn} ${filter === "this-week" ? styles.tabBtnActive : ""}`}
              onClick={() => setFilter("this-week")}
            >
              This week
            </button>
            <button
              type="button"
              className={`${styles.tabBtn} ${filter === "next-week" ? styles.tabBtnActive : ""}`}
              onClick={() => setFilter("next-week")}
            >
              Next week
            </button>
          </div>
          <span className={styles.weekLabel}>{weekLabel}</span>
        </>
      ) : (
        <div className={styles.filterRow}>
          <button
            type="button"
            className={`${styles.filterBtn} ${filter === "all" ? styles.filterBtnActive : styles.filterBtnOutline}`}
            onClick={() => setFilter("all")}
          >
            All
          </button>
          <button
            type="button"
            className={`${styles.filterBtn} ${filter === "this-week" ? styles.filterBtnActive : styles.filterBtnOutline}`}
            onClick={() => setFilter("this-week")}
          >
            This week
          </button>
          <button
            type="button"
            className={`${styles.filterBtn} ${filter === "next-week" ? styles.filterBtnActive : styles.filterBtnOutline}`}
            onClick={() => setFilter("next-week")}
          >
            Next week
          </button>
        </div>
      )}

      {loading && <p className={styles.stateMsg}>Loading…</p>}
      {error && <p className={styles.errorMsg}>{error}</p>}
      {!error && refreshError && (
        <p className={styles.errorMsg} role="status">
          {refreshError}
        </p>
      )}

      {!loading && !error && (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr className={styles.headerRow}>
                {userType === "Vehicle" ? (
                  <th className={styles.th}>Student</th>
                ) : userType === "Driver" ? (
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
                  <td colSpan={6} className={styles.emptyCell}>
                    No rides found.
                  </td>
                </tr>
              ) : (
                filtered.map((route) => {
                  const col1 =
                    userType === "Student"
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
                    <tr key={route.id} className={styles.row}>
                      <td className={styles.td}>{col1}</td>
                      <td className={styles.td}>{col2}</td>
                      <td className={styles.td}>
                        {fmtDate(route.scheduledPickupTime)}
                      </td>
                      <td className={styles.td}>{pickup}</td>
                      <td className={styles.td}>{dropoff}</td>
                      <td className={styles.td}>
                        <span
                          className={styles.statusChip}
                          style={statusChipStyle(
                            route.status,
                            isRouteDelayed(route),
                          )}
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
