"use client";

import type { StudentDirectoryResponse } from "@/types/api";
import type { Location } from "@db/generated/browser";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { apiRequestJson } from "@/lib/apiClient";
import { useAdminRides } from "@/hooks/admin/useAdminRides";
import type { DriverEntry, VehicleEntry } from "@/types/admin";
import type {
  DashboardDetailSection,
  DashboardEntity,
} from "@/types/reporting";
import { DashboardSection } from "@/types/reportingEnums";
import {
  getReportingRange,
  compareReportingTotals,
  getPeriodRides,
  summarizeRides,
  summarizeBreakdown,
  userEntity,
  vehicleEntity,
} from "@/utils/reporting";

export function useReportingRange() {
  const searchParams = useSearchParams();
  const view = searchParams.get("view");
  const date = searchParams.get("date");
  return useMemo(() => getReportingRange(view, date), [view, date]);
}

function useDashboardRides() {
  const range = useReportingRange();
  const {
    routes,
    drivers,
    vehicles,
    loading,
    error,
    refreshError,
    refreshRoutes,
  } = useAdminRides();
  const rides = useMemo(() => getPeriodRides(routes, range), [routes, range]);
  return {
    range,
    rides,
    routes,
    drivers,
    vehicles,
    loading,
    error,
    refreshError,
    refreshRoutes,
  };
}

export function useStatistics() {
  const { range, rides, routes, loading, error, refreshError, refreshRoutes } =
    useDashboardRides();
  const stats = useMemo(() => summarizeRides(rides, range), [rides, range]);
  const previousStats = useMemo(() => {
    if (!range.previous) return null;
    const previousRange = getReportingRange(range.period, range.previous);
    return summarizeRides(getPeriodRides(routes, previousRange), previousRange);
  }, [routes, range]);
  const changes = previousStats
    ? {
        total: compareReportingTotals(
          stats.total,
          previousStats.total,
          range.period,
        ),
      }
    : null;

  return {
    period: range.period,
    stats,
    changes,
    loading,
    error,
    refreshError,
    refreshRoutes,
  };
}

const emptyDirectory: DashboardEntity[] = [];

function useDashboardDirectory(
  section: DashboardDetailSection,
  drivers: DriverEntry[],
  vehicles: VehicleEntry[],
) {
  const url =
    section === DashboardSection.Students
      ? "/api/users?type=Student"
      : section === DashboardSection.Locations
        ? "/api/locations"
        : null;
  const [loaded, setLoaded] = useState<{
    url: string;
    entities: DashboardEntity[];
    error: string | null;
  }>();

  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    async function load(endpoint: string) {
      try {
        const options = { signal: controller.signal };
        const entities =
          section === DashboardSection.Students
            ? (
                await apiRequestJson<StudentDirectoryResponse[]>(
                  endpoint,
                  options,
                )
              ).map(userEntity)
            : (await apiRequestJson<Location[]>(endpoint, options)).map(
                ({ id, name, latitude, longitude }) => ({
                  id,
                  name,
                  latitude,
                  longitude,
                }),
              );
        if (!controller.signal.aborted)
          setLoaded({ url: endpoint, entities, error: null });
      } catch {
        if (!controller.signal.aborted) {
          setLoaded({
            url: endpoint,
            entities: emptyDirectory,
            error: `Unable to load the full ${section} list. Showing entries from rides in this period.`,
          });
        }
      }
    }
    void load(url);
    return () => controller.abort();
  }, [section, url]);

  const entries = loaded?.url === url ? loaded : undefined;
  const directory = useMemo(() => {
    if (section === DashboardSection.Drivers) return drivers.map(userEntity);
    if (section === DashboardSection.Vehicles)
      return vehicles.map(vehicleEntity);
    return entries?.entities ?? emptyDirectory;
  }, [section, drivers, vehicles, entries]);
  return {
    directory,
    loadingDirectory: Boolean(url && !entries),
    directoryError: entries?.error,
  };
}

export function useDashboardBreakdown(section: DashboardDetailSection) {
  const {
    rides,
    drivers,
    vehicles,
    loading,
    error,
    refreshError,
    refreshRoutes,
  } = useDashboardRides();
  const { directory, loadingDirectory, directoryError } = useDashboardDirectory(
    section,
    drivers,
    vehicles,
  );
  const breakdown = useMemo(
    () => summarizeBreakdown(rides, section, directory),
    [rides, section, directory],
  );

  return {
    breakdown,
    loading: loading || loadingDirectory,
    error,
    refreshError:
      [refreshError, directoryError].filter(Boolean).join(" ") || null,
    refreshRoutes,
  };
}
