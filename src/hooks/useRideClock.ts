"use client";

import { useEffect, useMemo, useState } from "react";
import { estDateKey, estWeekRange, toEstUtc } from "@/utils/dateEst";

/** Keep ride selection and the browsed week on the same Eastern clock. */
export function useRideClock(weekOffset: number) {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const todayKey = mounted ? estDateKey(new Date(now)) : "";
  const weekRange = useMemo(
    () =>
      todayKey
        ? estWeekRange(weekOffset, toEstUtc(todayKey, "12:00"))
        : ([new Date(0), new Date(0)] as [Date, Date]),
    [todayKey, weekOffset],
  );

  useEffect(() => {
    // Date-dependent UI must wait until hydration finishes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);

    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  return { mounted, now, todayKey, weekRange };
}
