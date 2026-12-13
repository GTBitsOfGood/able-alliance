"use client";

import { useEffect, useState } from "react";
import { estDateKey } from "@/utils/dateEst";
import { shiftWeek, shiftNotices } from "@/utils/shiftCalendar";

export default function useShiftPlanning(enabled: boolean) {
  const [notices, setNotices] = useState<ReturnType<typeof shiftNotices>>([]);

  useEffect(() => {
    if (!enabled) return;

    let controller: AbortController | null = null;
    const refresh = async () => {
      controller?.abort();
      controller = new AbortController();

      try {
        const week = shiftWeek(estDateKey(new Date()));
        const response = await fetch(`/api/shifts/planner?week=${week}`, {
          signal: controller.signal,
          cache: "no-store",
        });

        if (!response.ok) {
          setNotices([]);

          return;
        }

        const data = await response.json();
        setNotices(shiftNotices(data));
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError"))
          setNotices([]);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    void refresh();
    window.addEventListener("shifts-changed", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    const interval = window.setInterval(refreshWhenVisible, 60_000);

    return () => {
      controller?.abort();
      window.clearInterval(interval);
      window.removeEventListener("shifts-changed", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [enabled]);

  return enabled ? notices : [];
}
