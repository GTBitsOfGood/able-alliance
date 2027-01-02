"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "react-toast";
import LocationsMap from "@/components/admin/LocationsMap";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import TextInput from "@/components/ui/TextInput";
import { apiRequestJson } from "@/lib/apiClient";
import { locationSchema, locationUpdateSchema } from "@/schemas/location";
import type { Location } from "@db/generated/browser";

export default function LocationModal({
  locationId,
  locations,
  onClose,
  onSaved,
}: {
  locationId?: string;
  locations: Location[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [loading, setLoading] = useState(!!locationId);
  const [loaded, setLoaded] = useState(!locationId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");

  useEffect(() => {
    if (!locationId) return;
    const controller = new AbortController();

    apiRequestJson<Location>(`/api/locations/${locationId}`, {
      signal: controller.signal,
    })
      .then((location) => {
        if (controller.signal.aborted) return;
        setName(location.name);
        setLatitude(String(location.latitude));
        setLongitude(String(location.longitude));
        setLoaded(true);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setError(
          error instanceof Error ? error.message : "Unable to load location.",
        );
        setLoading(false);
      });
    return () => controller.abort();
  }, [locationId]);

  const coordinates = locationSchema.omit({ name: true }).safeParse({
    latitude: latitude.trim() ? Number(latitude) : NaN,
    longitude: longitude.trim() ? Number(longitude) : NaN,
  });

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !loaded) return;
    if (!locationId && !coordinates.success) {
      setError(
        "Choose a point on the map or enter valid latitude and longitude.",
      );
      return;
    }
    const parsed = locationId
      ? locationUpdateSchema.safeParse({ name: name.trim() })
      : locationSchema.safeParse({
          name: name.trim(),
          ...(coordinates.success ? coordinates.data : {}),
        });
    if (!parsed.success) {
      setError("Location name is required.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await apiRequestJson<Location>(
        locationId ? `/api/locations/${locationId}` : "/api/locations",
        {
          method: locationId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
        },
      );
      toast.success(locationId ? "Location saved." : "Location created.");
      onSaved();
      onClose();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Unable to save location.",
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
      title={<h2>{locationId ? "Edit Location" : "Add Location"}</h2>}
      contentProps={{
        className: "max-h-[90dvh] overflow-y-auto py-8!",
        "aria-describedby": undefined,
      }}
    >
      {error && (
        <p role="alert" className="mb-4 text-status-red-text">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status">Loading location…</p>
      ) : loaded ? (
        <form onSubmit={handleSave} className="flex flex-col gap-8">
          <fieldset
            disabled={saving}
            className="m-0 flex min-w-0 flex-col gap-8 border-0 p-0"
          >
            <TextInput
              name="name"
              label="Location Name"
              placeholder="e.g. Campus Recreation Center"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
            <div className="grid gap-6 sm:grid-cols-2">
              <TextInput
                name="latitude"
                label="Latitude"
                placeholder="e.g. 33.776095"
                value={latitude}
                disabled={!!locationId}
                onChange={(event) => setLatitude(event.target.value)}
                required
              />
              <TextInput
                name="longitude"
                label="Longitude"
                placeholder="e.g. -84.398808"
                value={longitude}
                disabled={!!locationId}
                onChange={(event) => setLongitude(event.target.value)}
                required
              />
            </div>
            <div className="flex flex-col gap-3">
              <p className="m-0 font-paragraph text-mobile-paragraph-2 text-grey-text-weak">
                {!locationId &&
                  "Click the map to choose a point, or enter coordinates above."}
              </p>
              <LocationsMap
                locations={locations}
                selected={coordinates.success ? coordinates.data : null}
                selectedLabel={
                  locationId ? "Selected location" : "New location"
                }
                onSelect={
                  saving || !!locationId
                    ? undefined
                    : (point) => {
                        setLatitude(String(point.latitude));
                        setLongitude(String(point.longitude));
                      }
                }
                className="h-100!"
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
              {saving
                ? "Saving…"
                : locationId
                  ? "Save changes"
                  : "Add location"}
            </Button>
          </div>
        </form>
      ) : null}
    </Modal>
  );
}
