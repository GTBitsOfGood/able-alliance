"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toast";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import Modal from "@/components/ui/Modal";
import TextInput from "@/components/ui/TextInput";
import { apiRequestJson } from "@/lib/apiClient";
import { vehicleSchema } from "@/schemas/vehicle";
import { type Vehicle, VehicleAccessibility } from "@db/generated/browser";

export default function VehicleModal({
  vehicleId,
  onClose,
  onSaved,
}: {
  vehicleId?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(!!vehicleId);
  const [loaded, setLoaded] = useState(!vehicleId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [description, setDescription] = useState("");
  const [seatCount, setSeatCount] = useState("");
  const [accessibility, setAccessibility] = useState<VehicleAccessibility>(
    VehicleAccessibility.None,
  );

  useEffect(() => {
    if (!vehicleId) return;
    const controller = new AbortController();

    apiRequestJson<Vehicle>(`/api/vehicles/${vehicleId}`, {
      signal: controller.signal,
    })
      .then((vehicle) => {
        if (controller.signal.aborted) return;
        setVehicleNumber(vehicle.vehicleId);
        setLicensePlate(vehicle.licensePlate);
        setDescription(vehicle.description ?? "");
        setSeatCount(String(vehicle.seatCount));
        setAccessibility(vehicle.accessibility);
        setLoaded(true);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          error instanceof Error ? error.message : "Unable to load vehicle.",
        );
        setLoading(false);
      });

    return () => controller.abort();
  }, [vehicleId]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || loading) return;

    const parsed = vehicleSchema.safeParse({
      vehicleId: vehicleNumber.trim(),
      name: vehicleNumber.trim(),
      licensePlate: licensePlate.trim(),
      description: description.trim(),
      seatCount: Number(seatCount),
      accessibility,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await apiRequestJson<Vehicle>(
        vehicleId ? `/api/vehicles/${vehicleId}` : "/api/vehicles",
        {
          method: vehicleId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        },
      );
      toast.success(vehicleId ? "Vehicle saved." : "Vehicle created.");
      onSaved();
      onClose();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Unable to save vehicle.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      size="large"
      openState={{
        open: true,
        setOpen: (next) => {
          const open = typeof next === "function" ? next(true) : next;
          if (!open && !saving) onClose();
        },
      }}
      trigger={
        <button type="button" aria-hidden tabIndex={-1} className="hidden" />
      }
      title={<h2>{vehicleId ? "Edit Vehicle" : "Add Vehicle"}</h2>}
      contentProps={{
        className: "w-[80rem]! max-h-[90dvh] overflow-y-auto py-8!",
        "aria-describedby": undefined,
      }}
    >
      {error && (
        <p role="alert" className="mb-4 text-status-red-text">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Loading vehicle…</p>
      ) : loaded ? (
        <form onSubmit={handleSave} className="flex flex-col gap-8">
          <fieldset
            disabled={saving}
            className="m-0 flex min-w-0 flex-col gap-8 border-0 p-0"
          >
            <div className="grid gap-6 sm:grid-cols-2">
              <TextInput
                name="vehicleNumber"
                label="Vehicle Number"
                placeholder="e.g. V001"
                value={vehicleNumber}
                onChange={(event) => setVehicleNumber(event.target.value)}
                required
              />
              <TextInput
                name="licensePlate"
                label="License Plate"
                placeholder="e.g. ABC-1234"
                value={licensePlate}
                onChange={(event) => setLicensePlate(event.target.value)}
                required
              />
              <TextInput
                name="description"
                label="Description"
                placeholder="e.g. Honda Odyssey"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
              <TextInput
                name="seatCount"
                label="Seat Capacity"
                placeholder="e.g. 4"
                value={seatCount}
                onChange={(event) => setSeatCount(event.target.value)}
                required
              />
              <Dropdown
                name="accessibility"
                label="Accommodations"
                options={Object.values(VehicleAccessibility)}
                value={accessibility}
                disabled={saving}
                onSelectionChange={(value) =>
                  setAccessibility(
                    Object.values(VehicleAccessibility).find(
                      (option) => option === value,
                    ) ?? VehicleAccessibility.None,
                  )
                }
              />
            </div>
          </fieldset>
          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="secondary"
              size="medium"
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="medium"
              disabled={saving}
            >
              {saving ? "Saving…" : vehicleId ? "Save changes" : "Add vehicle"}
            </Button>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}
