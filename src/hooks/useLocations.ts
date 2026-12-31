"use client";

import { useCallback, useEffect, useState } from "react";
import { apiRequestJson } from "@/lib/apiClient";
import { useLatestRequest } from "@/hooks/useLatestRequest";
import { useLocationUpdates } from "@/hooks/useLocationUpdates";
import type { Location } from "@db/generated/browser";

/** Load active locations and refresh them after location changes or reconnects. */
export function useLocations() {
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const beginRequest = useLatestRequest();

  const fetchLocations = useCallback(async () => {
    const isLatest = beginRequest();
    try {
      const data = await apiRequestJson<Location[]>("/api/locations");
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

  return { locations, loading, error };
}
