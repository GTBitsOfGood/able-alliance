"use client";

import { toast } from "react-toast";
import { apiRequest, apiRequestJson } from "@/lib/apiClient";
import { type StudentDirectoryResponse, type UserResponse } from "@/types/api";
import { type Location, type Vehicle } from "@db/generated/browser";
import { useEffect, useState, useCallback, useRef } from "react";
import { useLocationUpdates } from "@/hooks/useLocationUpdates";
import { useSession } from "next-auth/react";
import { hasAdminType, hasUserType, isAdmin } from "@/utils/userTypes";
import { type TableColumn } from "@/types/table";
import {
  STUDENT_COLUMNS,
  DRIVER_COLUMNS,
  VEHICLE_COLUMNS,
  ADMIN_COLUMNS,
  LOCATION_COLUMNS,
  ADMIN_TYPE_LABELS,
} from "@/constants/adminTables";
import {
  AdminRowRaw,
  AdminTableType,
  DirectoryRow,
  DriverRowRaw,
  LocationRowRaw,
  StudentRowRaw,
  VehicleRowRaw,
} from "@/types/admin";
import { UserType } from "@db/generated/enums";

function combineFullName(
  firstName: string,
  lastName: string,
  preferredName?: string | null,
): string {
  const name = [lastName, firstName].filter(Boolean).join(", ");
  const preferred = preferredName?.trim();

  return preferred ? `${name} (${preferred})` : name;
}

/** Adapt API user list to StudentRowRaw (students only). */
function adaptUsersToStudentRows(data: unknown): StudentRowRaw[] {
  if (!Array.isArray(data)) return [];
  return (data as StudentDirectoryResponse[]).map((u) => {
    const studentInfo = u.studentInfo;
    const accessibilityNeeds = studentInfo?.accessibilityNeeds;
    return {
      id: u.id,
      name: String(
        combineFullName(u.firstName, u.lastName, u.preferredName) ?? "",
      ),
      email: String(u.email ?? ""),
      username: String(u.username ?? ""),
      eligibilityEndDate: studentInfo?.eligibilityEndDate
        ? new Date(studentInfo.eligibilityEndDate).toISOString().slice(0, 10)
        : null,
      accessibilityNeeds: Array.isArray(accessibilityNeeds)
        ? accessibilityNeeds.map(({ label }) => label).join(", ")
        : (accessibilityNeeds ?? ""),
      additionalComments: String(studentInfo?.notes ?? ""),
      latestRide: u.latestRide ?? null,
    };
  });
}

/** Adapt API user list to DriverRowRaw (drivers only). */
function adaptUsersToDriverRows(data: unknown): DriverRowRaw[] {
  if (!Array.isArray(data)) return [];
  return (data as UserResponse[]).map((u) => ({
    id: u.id,
    name: String(
      combineFullName(u.firstName, u.lastName, u.preferredName) ?? "",
    ),
    email: String(u.email ?? ""),
    username: String(u.username ?? ""),
  }));
}

/** Adapt API user list to AdminRowRaw (admins and super admins). */
function adaptUsersToAdminRows(data: unknown): AdminRowRaw[] {
  if (!Array.isArray(data)) return [];
  return (data as UserResponse[]).map((u) => ({
    id: u.id,
    name: String(
      combineFullName(u.firstName, u.lastName, u.preferredName) ?? "",
    ),
    email: String(u.email ?? ""),
    username: String(u.username ?? ""),
    adminType:
      ADMIN_TYPE_LABELS[
        hasUserType(u, UserType.SuperAdmin)
          ? UserType.SuperAdmin
          : UserType.Admin
      ],
  }));
}

/** Adapt API location list to LocationRowRaw. */
function adaptLocationsToRows(data: unknown): LocationRowRaw[] {
  if (!Array.isArray(data)) return [];
  return (data as Location[]).map((l) => ({
    id: l.id,
    name: String(l.name ?? ""),
    latitude: Number(l.latitude ?? 0),
    longitude: Number(l.longitude ?? 0),
  }));
}

/** Adapt API vehicle list to VehicleRowRaw. */
function adaptVehiclesToRows(data: unknown): VehicleRowRaw[] {
  if (!Array.isArray(data)) return [];
  return (data as Vehicle[]).map((v) => {
    const seatCount = Number(v.seatCount);
    return {
      id: v.id,
      vehicleId: v.vehicleId ?? v.name,
      licensePlate: String(v.licensePlate ?? ""),
      makeModel: String(v.description ?? v.name ?? "—"),
      accessibilityFeatures: String(v.accessibility ?? "—"),
      seatCount: Number.isFinite(seatCount) && seatCount >= 0 ? seatCount : 0,
    };
  });
}

export function useAdminTableData(tableType: AdminTableType) {
  const { data: session, status } = useSession();
  const activeType = session?.user?.activeType;
  const [columns, setColumns] = useState<TableColumn[]>(STUDENT_COLUMNS);
  const [rows, setRows] = useState<DirectoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Match the user archive endpoint permissions, including multi-role users.
  const [protectedIds, setProtectedIds] = useState<Set<string>>(new Set());
  const [locations, setLocations] = useState<Location[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // A silent refresh keeps the current rows on screen instead of showing the
  // loading state, so real-time updates don't remount the table and map.
  const silentRefreshRef = useRef(false);

  const refresh = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  useLocationUpdates(
    () => {
      silentRefreshRef.current = true;
      refresh();
    },
    { enabled: tableType === AdminTableType.Locations && isAdmin(activeType) },
  );

  useEffect(() => {
    if (status === "loading" || !isAdmin(activeType)) return;

    let cancelled = false;
    const silent = silentRefreshRef.current;
    silentRefreshRef.current = false;

    const loadData = async () => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }

      const protectUsers = (data: UserResponse[]) => {
        setProtectedIds(
          new Set(
            data
              .filter(
                (u) =>
                  hasUserType(u, UserType.SuperAdmin) ||
                  (activeType !== UserType.SuperAdmin && hasAdminType(u)),
              )
              .map((u) => u.id),
          ),
        );
      };

      try {
        if (tableType === AdminTableType.Students) {
          const data = await apiRequestJson<StudentDirectoryResponse[]>(
            "/api/users?type=Student",
          );
          if (cancelled) return;

          const raw = adaptUsersToStudentRows(data);
          protectUsers(data);
          setColumns(STUDENT_COLUMNS);
          setRows(raw);
          setError(null);
          setLoading(false);
        } else if (tableType === AdminTableType.Drivers) {
          const data = await apiRequestJson<UserResponse[]>(
            "/api/users?type=Driver",
          );
          if (cancelled) return;

          const raw = adaptUsersToDriverRows(data);
          protectUsers(data);
          setColumns(DRIVER_COLUMNS);
          setRows(raw);
          setError(null);
          setLoading(false);
        } else if (tableType === AdminTableType.Admins) {
          const responses = await Promise.all([
            apiRequestJson<UserResponse[]>("/api/users?type=SuperAdmin"),
            apiRequestJson<UserResponse[]>("/api/users?type=Admin"),
          ]);
          const users = responses.flat();
          const data = [...new Map(users.map((u) => [u.id, u])).values()];
          if (cancelled) return;

          const raw = adaptUsersToAdminRows(data);
          setColumns(ADMIN_COLUMNS);
          setRows(raw);
          setError(null);
          protectUsers(data);
          setLoading(false);
        } else if (tableType === AdminTableType.Locations) {
          const data = await apiRequestJson<Location[]>("/api/locations");
          if (cancelled) return;

          const raw = adaptLocationsToRows(data);
          setProtectedIds(new Set());
          setColumns(LOCATION_COLUMNS);
          setRows(raw);
          setLocations(Array.isArray(data) ? (data as Location[]) : []);
          setError(null);
          setLoading(false);
        } else {
          // Vehicles
          const data = await apiRequestJson<Vehicle[]>("/api/vehicles");
          if (cancelled) return;

          const raw = adaptVehiclesToRows(data);
          setProtectedIds(new Set());
          setColumns(VEHICLE_COLUMNS);
          setRows(raw);
          setError(null);
          setLoading(false);
        }
      } catch (err) {
        if (cancelled) return;
        const failureMessage =
          err instanceof Error
            ? err.message
            : `Failed to load ${tableType.toLowerCase()}.`;
        toast.error(failureMessage);
        setError(failureMessage);
        setLoading(false);
        if (!silent) {
          setRows([]);
          setLocations([]);
        }
      }
    };

    loadData();

    return () => {
      cancelled = true;
    };
  }, [tableType, refreshKey, activeType, status]);

  const deleteRows = async (
    ids: Set<string>,
  ): Promise<{
    deleted: number;
    failedIds: Set<string>;
    error: string | null;
  }> => {
    if (!isAdmin(activeType))
      return { deleted: 0, failedIds: new Set(ids), error: "Forbidden" };
    const endpoint =
      tableType === AdminTableType.Vehicles
        ? "/api/vehicles"
        : tableType === AdminTableType.Locations
          ? "/api/locations"
          : "/api/users";
    let deleted = 0;
    let deleteError: string | null = null;
    const failedIds = new Set<string>();
    const currentIds = new Set(rows.map((row) => row.id));
    for (const id of ids) {
      if (!currentIds.has(id)) continue;
      if (protectedIds.has(id)) {
        failedIds.add(id);
        deleteError ??= "This user cannot be archived with your active role";
        continue;
      }
      try {
        await apiRequest(`${endpoint}/${id}`, { method: "DELETE" });
        deleted++;
      } catch (error) {
        failedIds.add(id);
        deleteError ??=
          error instanceof Error
            ? error.message
            : `Unable to archive ${tableType.toLowerCase()}.`;
      }
    }
    if (deleted > 0) {
      silentRefreshRef.current = true;
      refresh();
    }
    return { deleted, failedIds, error: deleteError };
  };

  return {
    columns,
    rows,
    protectedIds,
    locations,
    loading,
    error,
    deleteRows,
    refetch: refresh,
    refetchSilently: () => {
      silentRefreshRef.current = true;
      refresh();
    },
  };
}
