"use client";

import { apiRequest } from "@/lib/apiClient";
import { ICON_SIZES } from "@/styles/iconSizes";
import { ArrowLeftIcon, PlusIcon } from "@phosphor-icons/react";
import { type VehicleInput } from "@/schemas/vehicle";
import EnhancedTable from "@/components/ui/EnhancedTable";
import Form from "@/components/ui/Form";
import Button from "@/components/ui/Button";
import TextInput from "@/components/ui/TextInput";
import Dropdown from "@/components/ui/Dropdown";
import React, { useState } from "react";
import { directoryRows } from "./directoryRows";
import VehicleDetailsPanel from "./VehicleDetailsPanel";
import LocationsMap from "@/components/admin/LocationsMap";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import { useAdminTableData } from "@/hooks/admin/useAdminTableData";
import { useRouter } from "next/navigation";
import { AdminTableType, LngLat } from "@/types/admin";
import { VehicleAccessibility } from "@db/generated/enums";

const VEHICLE_ACCESSIBILITY_OPTIONS = [
  VehicleAccessibility.None,
  VehicleAccessibility.Ramp,
] as const;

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
    protectedIds,
    locations,
    loading,
    error,
    deleteRows,
    refetch,
  } = useAdminTableData(table);
  const [newLocationPoint, setNewLocationPoint] = useState<LngLat | null>(null);
  const [selectedRows, setSelectedRows] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [selectionRows, setSelectionRows] = useState(rows);
  if (selectionRows !== rows) {
    setSelectionRows(rows);
    const currentIds = new Set(rows.map((row) => row.id));
    setSelectedRows(
      new Set([...selectedRows].filter((id) => currentIds.has(id))),
    );
  }
  const [vehicleAccessibility, setVehicleAccessibility] = useState<string>(
    VehicleAccessibility.None,
  );

  const handleDelete = async () => {
    if (selectedRows.size === 0) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const result = await deleteRows(selectedRows);
      setSelectedRows(result.failedIds);
      if (result.error) setDeleteError(result.error);
    } finally {
      setDeleting(false);
      setShowDeleteConfirm(false);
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

    apiRequest("/api/vehicles", {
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
      .then(() => {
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

    apiRequest("/api/locations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, latitude, longitude }),
    })
      .then(() => {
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
    table === AdminTableType.Locations
      ? "Add Location"
      : table === AdminTableType.Vehicles
        ? "Add Vehicle"
        : "Invite User";

  const formTitle =
    table === AdminTableType.Locations ? "Add Location" : "Add Vehicle";

  const deleteLabel =
    table === AdminTableType.Locations
      ? "Archive location"
      : table === AdminTableType.Vehicles
        ? "Archive vehicle"
        : "Archive user";

  const formContent =
    table === AdminTableType.Locations ? (
      <Form onSubmit={handleAddLocation} submitLabel="Create location">
        <TextInput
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
      </Form>
    ) : (
      <Form
        onSubmit={handleAddVehicle}
        submitLabel="Add vehicle"
        className="max-w-7xl items-start rounded-[0.8rem] bg-white p-[3.2rem] [border:1px_solid_rgba(34,7,11,0.15)]"
      >
        <div className="grid w-full grid-cols-2 gap-[4.3rem_5.8rem]">
          <TextInput
            name="name"
            label="Vehicle Number"
            placeholder="e.g. V001"
            required
          />
          <TextInput
            name="licensePlate"
            label="License Plate"
            placeholder="e.g. ABC-1234"
            required
          />
          <TextInput
            name="description"
            label="Description"
            placeholder="e.g. Honda Odyssey"
          />
          <TextInput
            name="seatCount"
            label="Seat Capacity"
            placeholder="e.g. 4"
            required
          />
        </div>
        <div className="mb-[1.6rem] w-full max-w-[calc(50%-2.9rem)]">
          <Dropdown
            name="accessibility"
            label="Accommodations"
            options={[...VEHICLE_ACCESSIBILITY_OPTIONS]}
            placeholder="Select accommodations"
            value={vehicleAccessibility}
            onSelectionChange={(v) =>
              setVehicleAccessibility(
                typeof v === "string" ? v : (v[0] ?? VehicleAccessibility.None),
              )
            }
          />
        </div>
        {submitError && <p className="text-sm text-red-600">{submitError}</p>}
      </Form>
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
                  setVehicleAccessibility(VehicleAccessibility.None);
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
              {table === AdminTableType.Locations ? "Configurations" : table}
            </h1>
            {table === AdminTableType.Locations && (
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
            {table === AdminTableType.Locations && !loading && (
              <LocationsMap locations={locations} className="mb-[2.4rem]" />
            )}
            {loading ? (
              <p className="text-gray-600">Loading…</p>
            ) : (
              <EnhancedTable
                className="mb-[5vh]"
                columnHeaders={columns}
                rows={directoryRows(rows, setSelectedVehicleId)}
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
                            ? "Super admins cannot be archived"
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
                    </Button>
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
