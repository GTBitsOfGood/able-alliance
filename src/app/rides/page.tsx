"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { CaretDownIcon, PlusIcon } from "@phosphor-icons/react";

import { getTotalDelayMinutes } from "@/utils/rideDelay";

import { RouteStatus } from "@db/generated/enums";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import { DropdownMenu } from "radix-ui";
import DatePicker from "@/components/DatePicker/DatePicker";
import UpNextHeading from "./UpNextHeading";
import Link from "next/link";
import BogButton from "@/components/BogButton/BogButton";

import { RideCard } from "./RideCard";
import DriverRidesView from "./DriverRidesView";

import ConfirmActionModal from "@/components/ConfirmActionModal/ConfirmActionModal";
import CancelScopeOptions, {
  type CancelScope,
} from "@/components/CancelScopeOptions/CancelScopeOptions";
import DelayRideModal from "@/components/DelayRideModal/DelayRideModal";
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { useLatestRequest } from "@/hooks/useLatestRequest";
import {
  estDateKey,
  estDayRange,
  estWeekRange,
  formatEstDate,
  isEstToday,
} from "@/utils/dateEst";

import { getNextRide } from "@/utils/nextRide";

import type { RouteResponse as Route } from "@/types/api";

function formatDayGroupHeader(iso: string): string {
  const date = new Date(iso);
  const monthAndDay = formatEstDate(date, { month: "long", day: "numeric" });
  if (isEstToday(date)) return `Today, ${monthAndDay}`;
  if (estDateKey(date) === estDateKey(estDayRange(1)[0])) {
    return `Tomorrow, ${monthAndDay}`;
  }
  return formatEstDate(date, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function getDateKey(iso: string): string {
  return estDateKey(new Date(iso));
}

function isInRange(iso: string, [start, end]: [Date, Date]): boolean {
  const t = new Date(iso).getTime();
  return t >= start.getTime() && t <= end.getTime();
}

function groupRoutesByDate(routes: Route[]): Record<string, Route[]> {
  const map: Record<string, Route[]> = {};
  for (const route of routes) {
    const key = getDateKey(route.scheduledPickupTime);
    if (!map[key]) map[key] = [];
    map[key].push(route);
  }
  for (const arr of Object.values(map)) {
    arr.sort(
      (a, b) =>
        new Date(a.scheduledPickupTime).getTime() -
        new Date(b.scheduledPickupTime).getTime(),
    );
  }
  return map;
}

export default function RidesPage() {
  const { data: session, status: sessionStatus } = useSession();
  const [mounted, setMounted] = useState(false);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelScope, setCancelScope] = useState<CancelScope>("single");
  const cancelTarget = routes.find((route) => route.id === cancelTargetId);
  const [delayTargetId, setDelayTargetId] = useState<string | null>(null);
  const [delaying, setDelaying] = useState(false);
  const delayPending = useRef(false);
  const [delayError, setDelayError] = useState<string | null>(null);
  const delayTarget = routes.find((route) => route.id === delayTargetId);
  const [weekOffset, setWeekOffset] = useState(0);

  useEffect(() => {
    // Date-dependent UI must wait until hydration finishes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const beginRequest = useLatestRequest();

  const studentId =
    session?.user?.activeType === "Student" ? session.user.userId : null;
  const fetchRides = useCallback(async () => {
    if (!studentId) return;
    const isLatest = beginRequest();
    try {
      const routesRes = await fetch(`/api/routes?student=${studentId}`);
      if (!routesRes.ok) throw new Error("Failed to fetch routes");
      const routesData = await routesRes.json();
      if (!isLatest()) return;
      setRoutes(routesData);
      setError(null);
    } catch (e) {
      if (!isLatest()) return;
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [studentId, beginRequest]);

  useEffect(() => {
    if (!mounted) return;
    // This effect starts an asynchronous API request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchRides();
  }, [mounted, fetchRides]);

  // Drivers get their own subscription inside DriverRidesView.
  useRouteUpdates(() => {
    if (mounted) void fetchRides();
  });

  const handleCancel = useCallback(
    async (routeId: string, scope: CancelScope) => {
      setCancellingId(routeId);
      try {
        const res = await fetch("/api/routes/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ routeId, scope }),
        });
        if (!res.ok) {
          const body = await res.json();
          throw new Error(body.error ?? res.statusText);
        }
        setCancelTargetId(null);
        void fetchRides();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Cancellation failed.");
      } finally {
        setCancellingId(null);
      }
    },
    [fetchRides],
  );

  const openCancel = useCallback((routeId: string) => {
    setCancelScope("single");
    setCancelTargetId(routeId);
  }, []);

  const handleDelay = async (minutes: number) => {
    if (!delayTargetId || delayPending.current) return;
    delayPending.current = true;
    setDelaying(true);
    setDelayError(null);
    try {
      const res = await fetch("/api/routes/delay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId: delayTargetId, delayMinutes: minutes }),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error ?? res.statusText);
      }
      const updated: Route = await res.json();
      beginRequest();
      setRoutes((prev) =>
        prev.map((route) => (route.id === updated.id ? updated : route)),
      );
      setDelayTargetId(null);
    } catch (e) {
      setDelayError(e instanceof Error ? e.message : "Failed to delay ride.");
    } finally {
      delayPending.current = false;
      setDelaying(false);
    }
  };

  const weekRange = React.useMemo(
    () =>
      mounted
        ? estWeekRange(weekOffset)
        : ([new Date(0), new Date(0)] as [Date, Date]),
    [mounted, weekOffset],
  );
  const routesByDate = groupRoutesByDate(
    routes.filter((route) => isInRange(route.scheduledPickupTime, weekRange)),
  );
  const dateKeys = Object.keys(routesByDate).sort();

  const actionRequiredRoutes = routes.filter(
    (route) => route.status === RouteStatus.ActionRequiredByStudent,
  );
  const actionRequiredByDate = groupRoutesByDate(actionRequiredRoutes);
  const actionRequiredDateKeys = Object.keys(actionRequiredByDate).sort();

  const upNext = mounted ? getNextRide(routes) : undefined;

  if (sessionStatus === "loading") {
    return (
      <div className="flex h-auto min-h-[calc(100dvh-8.8rem)] w-full">
        <main className="mx-auto flex w-full max-w-[113.8rem] min-w-0 flex-1 scrollbar-none flex-col gap-8 overflow-visible bg-solid-bg-base px-[3.2rem] py-[5.4rem] tablet-down:left-0 tablet-down:max-w-none tablet-down:px-[1.6rem] tablet-down:py-[3.2rem] [&::-webkit-scrollbar]:hidden">
          <p className="text-grey-text-weak">Loading…</p>
        </main>
      </div>
    );
  }

  if (session?.user?.activeType === "Driver") {
    return (
      <div className="flex h-auto min-h-[calc(100dvh-8.8rem)] w-full">
        <DriverRidesView userId={session.user.userId} />
      </div>
    );
  }

  function renderRideCard(route: Route) {
    return (
      <RideCard
        key={route.id}
        route={route}
        href={`/rides/${route.id}`}
        onCancel={openCancel}
        cancelling={cancellingId === route.id}
        onDelay={(id) => {
          setDelayError(null);
          setDelayTargetId(id);
        }}
        delaying={delaying && delayTargetId === route.id}
      />
    );
  }

  function renderRideList(grouped: Record<string, Route[]>, keys: string[]) {
    return (
      <div className="flex w-full max-w-none min-w-0 flex-col gap-[3.2rem]">
        {keys.length === 0 && (
          <p className="text-grey-text-weak">No rides yet.</p>
        )}
        {keys.map((dateKey) => (
          <section
            key={dateKey}
            className="flex w-full min-w-0 flex-col gap-[1.2rem] tablet-down:gap-8"
          >
            <h3 className="m-0 text-grey-text-strong [font:400_2.4rem/3.2rem_var(--font-heading)] tablet-down:text-[1.8rem] tablet-down:leading-[2.4rem]">
              {formatDayGroupHeader(grouped[dateKey][0].scheduledPickupTime)}
            </h3>
            <div className="flex w-full min-w-0 flex-col gap-[2.4rem] tablet-down:gap-[2.4rem]">
              {grouped[dateKey].map(renderRideCard)}
            </div>
          </section>
        ))}
      </div>
    );
  }

  const requestRideButton = (
    <div className="relative flex h-[4.8rem] w-[257px] flex-nowrap gap-0 tablet-down:w-full tablet-down:flex-row tablet-down:gap-0">
      <Link
        href="/rides/new"
        className="flex min-w-0 flex-1 items-center justify-center gap-[0.8rem] rounded-[0.4rem_0_0_0.4rem] bg-brand-text
          px-[1.2rem] py-0 whitespace-nowrap text-white no-underline [font:600_1.8rem/2.4rem_var(--font-paragraph)]
          hover:bg-[#0f2452] focus-visible:[outline:2px_solid_var(--color-brand-text)] focus-visible:outline-offset-[3px]
          [&_svg]:shrink-0"
      >
        <PlusIcon
          size={ICON_SIZES.control}
          color="currentColor"
          aria-hidden="true"
        />
        Request new ride
      </Link>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <BogButton
            className="flex! h-[4.8rem]! w-[5.2rem] cursor-pointer items-center justify-center rounded-[0_0.4rem_0.4rem_0]!
                        bg-brand-text! text-[2.4rem]! leading-none! text-white [border-left:0.1rem_solid_rgba(255,255,255,0.65)]"
            aria-label="More ride request options"
          >
            <CaretDownIcon
              size={ICON_SIZES.control}
              color="currentColor"
              aria-hidden="true"
            />
          </BogButton>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="z-20 max-w-[calc(100vw-3.2rem)] rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-base p-[0.4rem]
              shadow-[0_0.4rem_1.2rem_rgb(34_7_11/12%)]"
            align="end"
            sideOffset={4}
          >
            <DropdownMenu.Item asChild>
              <Link
                href="/rides/new/batch"
                className="block p-[1.2rem] font-paragraph text-mobile-paragraph-1 text-grey-text-strong no-underline data-highlighted:bg-brand-fill data-highlighted:outline-none"
              >
                Request multiple rides
              </Link>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );

  return (
    <div className="flex h-auto min-h-[calc(100dvh-8.8rem)] w-full">
      {delayTarget && (
        <DelayRideModal
          open
          onOpenChange={(open) => {
            if (!open) setDelayTargetId(null);
          }}
          onConfirm={handleDelay}
          currentDelayMinutes={getTotalDelayMinutes(delayTarget)}
          confirming={delaying}
          delayActionError={delayError ?? undefined}
          onCancelRide={() => {
            openCancel(delayTarget.id);
            setDelayTargetId(null);
          }}
        />
      )}
      <ConfirmActionModal
        open={cancelTargetId !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTargetId(null);
        }}
        onConfirm={() => {
          if (cancelTargetId) void handleCancel(cancelTargetId, cancelScope);
        }}
        variant="destructive"
        title="Cancel Ride?"
        description={
          cancelTarget?.seriesId
            ? "This is a recurring ride. Which rides do you want to cancel?"
            : "Are you sure you want to cancel this ride?"
        }
        confirmLabel={cancelScope === "series" ? "Cancel rides" : "Cancel ride"}
        confirmingLabel="Cancelling…"
        cancelLabel="Nevermind"
        confirming={cancelTargetId !== null && cancellingId === cancelTargetId}
      >
        {cancelTarget?.seriesId && (
          <CancelScopeOptions
            value={cancelScope}
            onChange={setCancelScope}
            disabled={cancellingId !== null}
          />
        )}
      </ConfirmActionModal>
      <main className="mx-auto flex w-full max-w-[113.8rem] min-w-0 flex-1 scrollbar-none flex-col overflow-visible bg-solid-bg-base px-[3.2rem] pt-28 pb-[5.4rem] tablet-down:left-0 tablet-down:max-w-none tablet-down:px-[1.6rem] tablet-down:py-[3.2rem] [&::-webkit-scrollbar]:hidden">
        <div className="mb-[2.8rem] flex items-center justify-between gap-8 tablet-down:mb-[1.2rem] tablet-down:flex-col tablet-down:items-stretch">
          <h1 className="m-0 text-grey-text-strong [font:400_4rem/4.8rem_var(--font-heading-display)] tablet-down:text-[3.2rem] tablet-down:leading-16">
            Your Rides
          </h1>
          {requestRideButton}
        </div>

        {error && (
          <p
            className="text-status-red-text [font:400_1.6rem/2.4rem_var(--font-paragraph)]"
            role="alert"
          >
            {error}
          </p>
        )}

        {!loading && actionRequiredRoutes.length > 0 && (
          <section
            className="mb-[3.2rem] flex min-w-0 flex-col gap-[1.2rem]"
            aria-labelledby="attention-heading"
          >
            <h2
              id="attention-heading"
              className="m-0 text-grey-text-strong [font:400_3.2rem/4rem_var(--font-heading-display)] tablet-down:text-[2.4rem] tablet-down:leading-[3.2rem]"
            >
              {actionRequiredRoutes.length} action
              {actionRequiredRoutes.length === 1 ? "" : "s"} required
            </h2>
            <p className="m-0 text-grey-text-weak [font:400_1.8rem/2.4rem_var(--font-paragraph)]">
              Review the proposed changes to your rides.
            </p>
            {renderRideList(actionRequiredByDate, actionRequiredDateKeys)}
          </section>
        )}

        <section
          className="mb-[5.6rem] flex min-w-0 flex-col gap-[1.2rem] tablet-down:mb-[2.4rem]"
          aria-labelledby="up-next-heading"
        >
          <UpNextHeading
            id="up-next-heading"
            pickupTime={upNext?.scheduledPickupTime}
            delayMinutes={upNext ? getTotalDelayMinutes(upNext) : 0}
          />
          {loading ? (
            <p className="text-grey-text-weak" role="status">
              Loading…
            </p>
          ) : upNext ? (
            renderRideCard(upNext)
          ) : (
            <p className="text-grey-text-weak">No upcoming rides.</p>
          )}
        </section>

        <section
          className="flex min-w-0 flex-col gap-8"
          aria-label="Student ride schedule"
        >
          <DatePicker
            weekOffset={weekOffset}
            onWeekChange={setWeekOffset}
            ready={mounted}
            allowPastWeeks
          />
          <div aria-busy={loading}>
            {loading ? (
              <p className="text-grey-text-weak" role="status">
                Loading…
              </p>
            ) : (
              renderRideList(routesByDate, dateKeys)
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
