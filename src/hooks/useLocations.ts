"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequest, apiRequestJson } from "@/lib/apiClient";
import { useLatestRequest } from "@/hooks/useLatestRequest";
import { useLocationUpdates } from "@/hooks/useLocationUpdates";
import type { Location } from "@db/generated/browser";

type LocationChoice = Location & { favorite?: boolean };

/** Load active locations and refresh them after location changes or reconnects. */
export function useLocations() {
  const [locations, setLocations] = useState<LocationChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const beginRequest = useLatestRequest();

  const fetchLocations = useCallback(async () => {
    const isLatest = beginRequest();
    try {
      const data = await apiRequestJson<LocationChoice[]>("/api/locations");
      if (!isLatest()) return;
      setLocations(data);
      setError(null);
    } catch (reason) {
      if (!isLatest()) return;
      // Retain the last successful list when a refresh fails.
      setError(
        "Unable to load locations. " +
          (reason instanceof Error ? reason.message : "Unknown error"),
      );
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => {
    // This effect starts an asynchronous API request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchLocations();
  }, [fetchLocations]);

  useLocationUpdates(() => void fetchLocations());

  async function setFavorite(locationId: string, favorite: boolean) {
    await apiRequest("/api/locations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ locationId, favorite }),
    });
    // Start a fresh read after commit so pre-save refreshes cannot overwrite the star.
    void fetchLocations();
    setLocations((current) =>
      current.map((location) =>
        location.id === locationId ? { ...location, favorite } : location,
      ),
    );
  }

  const locationOptions = locations
    .map(({ name, favorite }) => ({ value: name, label: name, favorite }))
    .sort(
      (a, b) =>
        Number(!!b.favorite) - Number(!!a.favorite) ||
        a.label.localeCompare(b.label),
    );

  return { locations, locationOptions, loading, error, setFavorite };
}
