"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { ArrowLeftIcon, PlusIcon } from "@phosphor-icons/react";

import type { VehicleInput } from "@/schemas/vehicle";

import EnhancedTable from "@/components/Table/EnhancedTable";
import BogForm from "@/components/BogForm/BogForm";
import BogButton from "@/components/BogButton/BogButton";
import BogTextInput from "@/components/BogTextInput/BogTextInput";
import BogDropdown from "@/components/BogDropdown/BogDropdown";
import React, { useState } from "react";
import VehicleDetailsPanel from "./VehicleDetailsPanel";
import LocationsMap from "./LocationsMap";
import ConfirmActionModal from "@/components/ConfirmActionModal/ConfirmActionModal";

import { useAdminTableData } from "@/hooks/useAdminTableData";
import { useRouter } from "next/navigation";

import type { AdminTableType, LngLat } from "@/types/admin";

const VEHICLE_ACCESSIBILITY_OPTIONS = ["None", "Ramp"] as const;

export default function AdminTableContent({
  table,
}: {
  table: AdminTableType;
}) {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(
    null,
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    columns,
    rows,
    rowIds,
    protectedIds,
    locations,
    loading,
    error,
    deleteRows,
    refetch,
  } = useAdminTableData(table);
  const [newLocationPoint, setNewLocationPoint] = useState<LngLat | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  // Selection is by row index, so drop it whenever the rows are replaced
  // (e.g. a real-time update) to avoid acting on a different row.
  const [selectionRowIds, setSelectionRowIds] = useState(rowIds);
  if (selectionRowIds !== rowIds) {
    setSelectionRowIds(rowIds);
    setSelectedRows(new Set());
    if (!deleting) setShowDeleteConfirm(false);
  }
  const [vehicleAccessibility, setVehicleAccessibility] =
    useState<string>("None");

  const handleDelete = async () => {
    if (selectedRows.size === 0) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteRows(selectedRows);
      setSelectedRows(new Set());
      if (result.error) setDeleteError(result.error);
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const canDelete = selectedRows.size > 0 && rowIds.length > 0;
  const selectionHasProtected = [...selectedRows].some((idx) =>
    protectedIds.has(rowIds[idx] ?? ""),
  );

  const deleteNoun =
    table === "Vehicles"
      ? "vehicle"
      : table === "Locations"
        ? "location"
        : "user";

  const handleAddVehicle = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    const form = e.currentTarget;
    const name = (
      form.elements.namedItem("name") as HTMLInputElement
    ).value.trim();
    const licensePlate = (
      form.elements.namedItem("licensePlate") as HTMLInputElement
    ).value.trim();
    const description = (
      form.elements.namedItem("description") as HTMLInputElement
    ).value.trim();
    const seatCount = parseInt(
      (form.elements.namedItem("seatCount") as HTMLInputElement).value,
      10,
    );

    if (!name || !licensePlate) {
      setSubmitError("Vehicle number and license plate are required.");
      return;
    }
    if (!Number.isInteger(seatCount) || seatCount < 1) {
      setSubmitError("Seat count must be at least 1.");
      return;
    }

    fetch("/api/vehicles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        vehicleId: name,
        name,
        licensePlate,
        description: description || undefined,
        accessibility: vehicleAccessibility as VehicleInput["accessibility"],
        seatCount,
      }),
    })
      .then((res) => {
        if (!res.ok)
          return res
            .json()
            .then((body) =>
              Promise.reject(
                new Error(body.error ?? body.message ?? res.statusText),
              ),
            );
        refetch();
        setShowForm(false);
        form.reset();
      })
      .catch((err: Error) =>
        setSubmitError(err.message ?? "Failed to create vehicle."),
      );
  };

  const handleAddLocation = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError(null);
    const form = e.currentTarget;
    const name = (
      form.elements.namedItem("name") as HTMLInputElement
    ).value.trim();

    if (!name) {
      setSubmitError("Location name is required.");
      return;
    }
    if (!newLocationPoint) {
      setSubmitError("Click the map to place the location.");
      return;
    }
    const { latitude, longitude } = newLocationPoint;

    fetch("/api/locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, latitude, longitude }),
    })
      .then((res) => {
        if (!res.ok)
          return res
            .json()
            .then((body) =>
              Promise.reject(
                new Error(body.error ?? body.message ?? res.statusText),
              ),
            );
        refetch();
        setShowForm(false);
        setNewLocationPoint(null);
        form.reset();
      })
      .catch((err: Error) =>
        setSubmitError(err.message ?? "Failed to create location."),
      );
  };

  const addLabel =
    table === "Locations"
      ? "Add Location"
      : table === "Vehicles"
        ? "Add Vehicle"
        : "Invite User";

  const formTitle = table === "Locations" ? "Add Location" : "Add Vehicle";

  const deleteLabel =
    table === "Locations"
      ? "Archive location"
      : table === "Vehicles"
        ? "Archive vehicle"
        : "Archive user";

  const formContent =
    table === "Locations" ? (
      <BogForm onSubmit={handleAddLocation} submitLabel="Create location">
        <BogTextInput
          name="name"
          label="Location name"
          placeholder="e.g. Campus Recreation Center"
          required
        />
        <div className="flex w-full max-w-7xl flex-col gap-3">
          <span className="font-paragraph text-mobile-paragraph-1 text-grey-text-strong desktop:text-desktop-paragraph-1">
            Click the map to place the location. Existing locations are shown as
            dots.
          </span>
          <LocationsMap
            locations={locations}
            selected={newLocationPoint}
            onSelect={setNewLocationPoint}
          />
          <span className="font-paragraph text-mobile-paragraph-2 text-grey-text-weak desktop:text-desktop-paragraph-2">
            {newLocationPoint
              ? `Selected: ${newLocationPoint.latitude.toFixed(6)}, ${newLocationPoint.longitude.toFixed(6)}`
              : "No point selected"}
          </span>
        </div>
        {submitError && <p className="text-sm text-red-600">{submitError}</p>}
      </BogForm>
    ) : (
      <BogForm
        onSubmit={handleAddVehicle}
        submitLabel="Add vehicle"
        className="max-w-7xl items-start rounded-[0.8rem] bg-white p-[3.2rem] [border:1px_solid_rgba(34,7,11,0.15)]"
      >
        <div className="grid w-full grid-cols-2 gap-[4.3rem_5.8rem]">
          <BogTextInput
            name="name"
            label="Vehicle Number"
            placeholder="e.g. V001"
            required
          />
          <BogTextInput
            name="licensePlate"
            label="License Plate"
            placeholder="e.g. ABC-1234"
            required
          />
          <BogTextInput
            name="description"
            label="Description"
            placeholder="e.g. Honda Odyssey"
          />
          <BogTextInput
            name="seatCount"
            label="Seat Capacity"
            placeholder="e.g. 4"
            required
          />
        </div>
        <div className="mb-[1.6rem] w-full max-w-[calc(50%-2.9rem)]">
          <BogDropdown
            name="accessibility"
            label="Accommodations"
            options={[...VEHICLE_ACCESSIBILITY_OPTIONS]}
            placeholder="Select accommodations"
            value={vehicleAccessibility}
            onSelectionChange={(v) =>
              setVehicleAccessibility(
                typeof v === "string" ? v : (v[0] ?? "None"),
              )
            }
          />
        </div>
        {submitError && <p className="text-sm text-red-600">{submitError}</p>}
      </BogForm>
    );

  return (
    <div className="relative flex w-full min-w-0 flex-1 flex-col px-(--layout-admin-pad-x) py-(--layout-content-pad-y)">
      {selectedVehicleId ? (
        <VehicleDetailsPanel
          key={selectedVehicleId}
          vehicleId={selectedVehicleId}
          onBack={() => setSelectedVehicleId(null)}
          onDeleted={() => {
            setSelectedVehicleId(null);
            refetch();
          }}
          onSaved={refetch}
        />
      ) : showForm ? (
        <>
          <div className="mb-[2.4rem] flex flex-col gap-4">
            <div className="flex gap-2 font-paragraph text-mobile-paragraph-1 desktop:text-desktop-paragraph-1">
              <button
                className="flex items-center gap-2 hover:cursor-pointer"
                onClick={() => {
                  setShowForm(false);
                  setSubmitError(null);
                  setVehicleAccessibility("None");
                  setNewLocationPoint(null);
                }}
              >
                <ArrowLeftIcon size={ICON_SIZES.control} aria-hidden="true" />
              </button>
              Back to {table.toLowerCase()}
            </div>
            <h1 className="font-heading text-mobile-display desktop:text-desktop-display">
              {formTitle}
            </h1>
          </div>
          {formContent}
        </>
      ) : (
        <>
          <div className="mb-[2.4rem]">
            <h1 className="font-heading text-mobile-display desktop:text-desktop-display">
              {table === "Locations" ? "Configurations" : table}
            </h1>
            {table === "Locations" && (
              <h2 className="mt-[1.6rem] font-heading text-mobile-heading-3 text-grey-text-strong desktop:text-desktop-heading-3">
                Pickup &amp; Dropoff Locations
              </h2>
            )}
          </div>
          {deleteError && (
            <p className="mb-4 text-sm text-amber-700" role="alert">
              {deleteError}
            </p>
          )}
          <>
            {error && (
              <p className="mb-4 text-sm text-amber-700" role="status">
                {error}
              </p>
            )}
            {table === "Locations" && !loading && (
              <LocationsMap locations={locations} className="mb-[2.4rem]" />
            )}
            {loading ? (
              <p className="text-gray-600">Loading…</p>
            ) : (
              <EnhancedTable
                className="mb-[5vh]"
                columnHeaders={columns}
                rows={
                  table === "Vehicles"
                    ? rows.map((row, i) => ({
                        ...row,
                        cells: row.cells.map((cell, cIdx) =>
                          cIdx === 0
                            ? {
                                ...cell,
                                content: (
                                  <button
                                    className="cursor-pointer border-none bg-transparent p-0"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      const id = rowIds[i];
                                      if (id) setSelectedVehicleId(id);
                                    }}
                                  >
                                    {cell.content}
                                  </button>
                                ),
                              }
                            : cell,
                        ),
                      }))
                    : rows
                }
                selectedRows={selectedRows}
                onSelectedRowsChange={setSelectedRows}
                selectable={true}
                appearance="compact"
                toolbarActions={
                  <>
                    {canDelete && (
                      <BogButton
                        variant="secondary"
                        size="medium"
                        onClick={() => setShowDeleteConfirm(true)}
                        disabled={deleting || selectionHasProtected}
                        title={
                          selectionHasProtected
                            ? "Super admins cannot be archived"
                            : undefined
                        }
                        className="rounded-lg! [--color-brand-hover:#a02a2a] [--color-brand-stroke-strong:#C73A3A] [--color-brand-text:#C73A3A]"
                      >
                        {deleting ? "Archiving…" : deleteLabel}
                      </BogButton>
                    )}
                    <BogButton
                      variant="primary"
                      size="medium"
                      onClick={() => {
                        if (["Students", "Drivers", "Admins"].includes(table))
                          router.push("/admin/directory/invite");
                        else setShowForm(true);
                      }}
                      iconProps={{
                        position: "left",
                        icon: (
                          <PlusIcon
                            size={ICON_SIZES.control}
                            aria-hidden="true"
                          />
                        ),
                      }}
                      className="rounded-lg! [--color-brand-hover:#2a52a0] [--color-brand-text:#183777]"
                    >
                      {addLabel}
                    </BogButton>
                  </>
                }
              />
            )}
          </>
        </>
      )}

      <ConfirmActionModal
        open={showDeleteConfirm}
        onOpenChange={(o) => {
          if (!o) setShowDeleteConfirm(false);
        }}
        onConfirm={handleDelete}
        title={`Archive ${deleteNoun}${selectedRows.size === 1 ? "" : "s"}?`}
        description={
          selectedRows.size === 1
            ? `Are you sure you want to archive this ${deleteNoun}? It will be hidden from all lists and dropdowns, and this cannot be undone yet.`
            : `Are you sure you want to archive these ${selectedRows.size} ${deleteNoun}s? They will be hidden from all lists and dropdowns, and this cannot be undone yet.`
        }
        confirmLabel={deleteLabel}
        confirmingLabel="Archiving…"
        confirming={deleting}
      />
    </div>
  );
}
