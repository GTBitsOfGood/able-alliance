"use client";

import { toast } from "react-toast";
import { ICON_SIZES } from "@/styles/iconSizes";
import { PlusIcon } from "@phosphor-icons/react";
import Table from "@/components/ui/Table";
import Button from "@/components/ui/Button";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import type { TableDataCell, TableDataRow } from "@/types/table";
import VehicleModal from "./VehicleModal";
import LocationModal from "./LocationModal";
import UserEditModal from "./UserEditModal";
import UserInviteModal from "./UserInviteModal";
import LocationsMap from "@/components/admin/LocationsMap";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import { useAdminTableData } from "@/hooks/admin/useAdminTableData";
import { AdminTableType } from "@/types/admin";
import { UserType } from "@db/generated/enums";

const plainCell = (value: string | number): TableDataCell => ({
  content: value,
  value,
});

export default function AdminTableContent({
  table,
}: {
  table: AdminTableType;
}) {
  const [showInviteModal, setShowInviteModal] = useState(false);
  const directoryUserType =
    table === AdminTableType.Students
      ? UserType.Student
      : table === AdminTableType.Drivers
        ? UserType.Driver
        : UserType.Admin;
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [vehicleModal, setVehicleModal] = useState<{
    vehicleId?: string;
  } | null>(null);
  const {
    columns,
    rows,
    protectedIds,
    locations,
    loading,
    error,
    deleteRows,
    refetchSilently,
  } = useAdminTableData(table);
  const [locationModal, setLocationModal] = useState<{
    locationId?: string;
  } | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [archiveRowId, setArchiveRowId] = useState<string | null>(null);
  const [selectionRows, setSelectionRows] = useState(rows);
  if (selectionRows !== rows) {
    setSelectionRows(rows);
    const currentIds = new Set(rows.map((row) => row.id));
    setSelectedRows(
      new Set([...selectedRows].filter((id) => currentIds.has(id))),
    );
  }
  const archiveIds = archiveRowId ? new Set([archiveRowId]) : selectedRows;

  const handleDelete = async () => {
    if (archiveIds.size === 0) return;
    setDeleting(true);
    try {
      const result = await deleteRows(archiveIds);
      if (!archiveRowId) setSelectedRows(result.failedIds);
      if (result.error)
        toast.error(
          result.deleted
            ? `Archived ${result.deleted}. ${result.error}`
            : result.error,
        );
      else if (result.deleted)
        toast.success(
          `Archived ${result.deleted} ${result.deleted === 1 ? "record" : "records"}.`,
        );
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
      setArchiveRowId(null);
    }
  };

  const canDelete = selectedRows.size > 0 && rows.length > 0;
  const selectionHasProtected = [...selectedRows].some((id) =>
    protectedIds.has(id),
  );

  const deleteNoun =
    table === AdminTableType.Vehicles
      ? "vehicle"
      : table === AdminTableType.Locations
        ? "location"
        : "user";

  const addLabel =
    table === AdminTableType.Locations
      ? "Add Location"
      : table === AdminTableType.Vehicles
        ? "Add Vehicle"
        : "Invite User";

  const deleteLabel =
    table === AdminTableType.Locations
      ? "Archive location"
      : table === AdminTableType.Vehicles
        ? "Archive vehicle"
        : "Archive user";

  const tableRows: TableDataRow[] = rows.map((row) => {
    let cells: TableDataCell[];
    const label = "licensePlate" in row ? row.vehicleId : row.name;

    if ("licensePlate" in row) {
      cells = [
        plainCell(row.vehicleId),
        plainCell(row.makeModel),
        plainCell(row.accessibilityFeatures),
        plainCell(row.seatCount),
        plainCell(row.licensePlate),
      ];
    } else if ("latitude" in row) {
      cells = [
        plainCell(row.name),
        plainCell(row.latitude),
        plainCell(row.longitude),
      ];
    } else {
      cells = [
        plainCell(row.name),
        plainCell(row.email),
        plainCell(row.username),
      ];

      if ("adminType" in row) cells.push(plainCell(row.adminType));
      if ("latestRide" in row) {
        const eligibilityEndDateLabel = row.eligibilityEndDate
          ? new Date(row.eligibilityEndDate).toLocaleDateString("en-US", {
              timeZone: "UTC",
              month: "long",
              day: "numeric",
              year: "numeric",
            })
          : "Not set";
        const latestRide = row.latestRide ? new Date(row.latestRide) : null;
        const latestRideLabel = latestRide
          ? formatDistanceToNow(latestRide, { addSuffix: true })
          : "Never";

        cells.push(
          {
            value: row.eligibilityEndDate ?? "",
            searchText:
              `${row.eligibilityEndDate ?? ""} ${eligibilityEndDateLabel}`.trim(),
            content: row.eligibilityEndDate ? (
              <time dateTime={row.eligibilityEndDate}>
                {eligibilityEndDateLabel}
              </time>
            ) : (
              eligibilityEndDateLabel
            ),
          },
          plainCell(row.accessibilityNeeds || "—"),
          plainCell(row.additionalComments || "—"),
          {
            value: latestRide?.getTime() ?? Number.NEGATIVE_INFINITY,
            searchText: latestRideLabel,
            content: latestRide ? (
              <time
                dateTime={row.latestRide!}
                title={latestRide.toLocaleString()}
              >
                {latestRideLabel}
              </time>
            ) : (
              "Never"
            ),
          },
        );
      }
    }

    return {
      key: row.id,
      label,
      cells,
      actions: [
        {
          label:
            "licensePlate" in row
              ? "Edit vehicle"
              : "latitude" in row
                ? "Edit location"
                : `Edit ${directoryUserType.toLowerCase()}`,
          onSelect: () => {
            if ("licensePlate" in row) setVehicleModal({ vehicleId: row.id });
            else if ("latitude" in row)
              setLocationModal({ locationId: row.id });
            else setSelectedUserId(row.id);
          },
        },
        {
          label: deleteLabel,
          disabled: deleting || protectedIds.has(row.id),
          onSelect: () => {
            setArchiveRowId(row.id);
            setShowDeleteConfirm(true);
          },
        },
      ],
    };
  });

  return (
    <div className="relative flex w-full min-w-0 flex-1 flex-col px-(--layout-admin-pad-x) py-(--layout-content-pad-y)">
      <div className="mb-[2.4rem]">
        <h1 className="font-heading text-mobile-display desktop:text-desktop-display">
          {table}
        </h1>
      </div>
      {error && (
        <p className="mb-4 text-sm text-amber-700" role="status">
          {error}
        </p>
      )}
      {table === AdminTableType.Locations && !loading && (
        <LocationsMap locations={locations} className="mb-[2.4rem]" />
      )}
      {loading ? (
        <p className="text-gray-600">Loading…</p>
      ) : (
        <Table
          className={`mb-[5vh] ${
            table === AdminTableType.Students ||
            table === AdminTableType.Drivers
              ? "table-fixed [&_tr>:not([data-select])]:min-w-0!"
              : ""
          }`}
          columnHeaders={columns}
          rows={tableRows}
          selectedRows={selectedRows}
          onSelectedRowsChange={setSelectedRows}
          selectable={true}
          appearance="compact"
          toolbarActions={
            <>
              {canDelete && (
                <Button
                  variant="secondary"
                  size="medium"
                  onClick={() => setShowDeleteConfirm(true)}
                  disabled={deleting || selectionHasProtected}
                  title={
                    selectionHasProtected
                      ? "This selection contains users you cannot archive"
                      : undefined
                  }
                  className="rounded-lg! [--color-brand-hover:#a02a2a] [--color-brand-stroke-strong:#C73A3A] [--color-brand-text:#C73A3A]"
                >
                  {deleting ? "Archiving…" : deleteLabel}
                </Button>
              )}
              <Button
                variant="primary"
                size="medium"
                onClick={() => {
                  if (
                    [
                      AdminTableType.Students,
                      AdminTableType.Drivers,
                      AdminTableType.Admins,
                    ].includes(table)
                  )
                    setShowInviteModal(true);
                  else if (table === AdminTableType.Vehicles)
                    setVehicleModal({});
                  else setLocationModal({});
                }}
                iconProps={{
                  position: "left",
                  icon: (
                    <PlusIcon size={ICON_SIZES.control} aria-hidden="true" />
                  ),
                }}
                className="rounded-lg! [--color-brand-hover:#2a52a0] [--color-brand-text:#183777]"
              >
                {addLabel}
              </Button>
            </>
          }
        />
      )}

      {locationModal && (
        <LocationModal
          key={locationModal.locationId ?? "new"}
          locationId={locationModal.locationId}
          locations={locations}
          onClose={() => setLocationModal(null)}
          onSaved={refetchSilently}
        />
      )}

      {vehicleModal && (
        <VehicleModal
          key={vehicleModal.vehicleId ?? "new"}
          vehicleId={vehicleModal.vehicleId}
          onClose={() => setVehicleModal(null)}
          onSaved={refetchSilently}
        />
      )}

      {showInviteModal && (
        <UserInviteModal
          onClose={() => setShowInviteModal(false)}
          onInvited={refetchSilently}
        />
      )}

      {selectedUserId && (
        <UserEditModal
          key={selectedUserId}
          userId={selectedUserId}
          userType={directoryUserType}
          onClose={() => setSelectedUserId(null)}
          onSaved={refetchSilently}
        />
      )}

      <ConfirmActionModal
        open={showDeleteConfirm}
        onOpenChange={(o) => {
          if (!o) {
            setShowDeleteConfirm(false);
            setArchiveRowId(null);
          }
        }}
        onConfirm={handleDelete}
        title={`Archive ${deleteNoun}${archiveIds.size === 1 ? "" : "s"}?`}
        description={
          archiveIds.size === 1
            ? `Are you sure you want to archive this ${deleteNoun}? It will be hidden from all lists and dropdowns, and this cannot be undone yet.`
            : `Are you sure you want to archive these ${archiveIds.size} ${deleteNoun}s? They will be hidden from all lists and dropdowns, and this cannot be undone yet.`
        }
        confirmLabel={deleteLabel}
        confirmingLabel="Archiving…"
        confirming={deleting}
      />
    </div>
  );
}
