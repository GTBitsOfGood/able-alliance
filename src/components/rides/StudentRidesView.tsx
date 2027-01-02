"use client";

import { toast } from "react-toast";
import { apiRequest, apiRequestJson } from "@/lib/apiClient";
import { ICON_SIZES } from "@/styles/iconSizes";
import { CaretDownIcon, PlusIcon } from "@phosphor-icons/react";
import { getTotalDelayMinutes } from "@/utils/rideDelay";
import { RideChatDialog } from "@/components/RideChat";
import { useRideChat } from "@/hooks/useRideChat";
import { studentDriverChatDisabledReason } from "@/utils/routeStatus";
import { RouteStatus, UserType } from "@db/generated/enums";
import { useState, useEffect, useCallback, useRef } from "react";
import { DropdownMenu } from "radix-ui";
import DatePicker from "@/components/ui/DatePicker";
import UpNextHeading from "@/components/rides/UpNextHeading";
import Link from "next/link";
import Button from "@/components/ui/Button";
import { RideCard } from "@/components/rides/RideCard";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import CancelScopeOptions from "@/components/CancelScopeOptions";
import { CancelScope } from "@/types/rideSeries";
import DelayRideModal from "@/components/DelayRideModal";
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { useLatestRequest } from "@/hooks/useLatestRequest";
import { useRideClock } from "@/hooks/useRideClock";
import {
  estDateKey,
  estDayRange,
  formatEstDate,
  isEstToday,
} from "@/utils/dateEst";
import { getNextRide } from "@/utils/nextRide";
import { type RouteResponse as Route } from "@/types/api";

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

export default function StudentRidesView({ userId }: { userId: string }) {
  const [routes, setRoutes] = useState<Route[]>([]);
  const [chatRouteId, setChatRouteId] = useState<string | null>(null);
  const chatRoute = routes.find(
    (route) =>
      route.id === chatRouteId && !studentDriverChatDisabledReason(route),
  );
  const chat = useRideChat({
    routeId: chatRoute?.id ?? "",
    routeStatus: chatRoute?.status,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);
  const [cancelScope, setCancelScope] = useState<CancelScope>(
    CancelScope.Single,
  );
  const cancelTarget = routes.find((route) => route.id === cancelTargetId);
  const [delayTargetId, setDelayTargetId] = useState<string | null>(null);
  const [delaying, setDelaying] = useState(false);
  const [delayError, setDelayError] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const delayPending = useRef(false);
  const delayTarget = routes.find((route) => route.id === delayTargetId);
  const [weekOffset, setWeekOffset] = useState(0);
  const { mounted, now, weekRange } = useRideClock(weekOffset);

  const beginRequest = useLatestRequest();

  const fetchRides = useCallback(async () => {
    const isLatest = beginRequest();
    try {
      const routesData = await apiRequestJson<Route[]>(
        `/api/routes?student=${userId}`,
      );
      if (!isLatest()) return;
      setRoutes(routesData);
      setError(null);
    } catch (e) {
      if (!isLatest()) return;
      const failureMessage =
        e instanceof Error ? e.message : "Something went wrong";
      toast.error(failureMessage);
      setError(failureMessage);
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [userId, beginRequest]);

  useEffect(() => {
    if (!mounted) return;
    // This effect starts an asynchronous API request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchRides();
  }, [mounted, fetchRides]);

  useRouteUpdates(() => {
    if (mounted) void fetchRides();
  });

  const handleCancel = useCallback(
    async (routeId: string, scope: CancelScope) => {
      setCancellingId(routeId);
      try {
        await apiRequest("/api/routes/cancel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ routeId, scope }),
        });
        toast.success(
          scope === CancelScope.Series
            ? "Ride series cancelled."
            : "Ride cancelled.",
        );
        setCancelError(null);
        setCancelTargetId(null);
        void fetchRides();
      } catch (e) {
        const message = e instanceof Error ? e.message : "Cancellation failed.";
        setCancelError(message);
        toast.error(message);
      } finally {
        setCancellingId(null);
      }
    },
    [fetchRides],
  );

  const openCancel = useCallback((routeId: string) => {
    setCancelError(null);
    setCancelScope(CancelScope.Single);
    setCancelTargetId(routeId);
  }, []);

  const handleDelay = async (minutes: number) => {
    if (!delayTargetId || delayPending.current) return;
    delayPending.current = true;
    setDelayError(null);
    setDelaying(true);
    try {
      const updated = await apiRequestJson<Route>("/api/routes/delay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId: delayTargetId, delayMinutes: minutes }),
      });
      beginRequest();
      setRoutes((prev) =>
        prev.map((route) => (route.id === updated.id ? updated : route)),
      );
      toast.success("Delay reported.");
      setDelayTargetId(null);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to delay ride.";
      setDelayError(message);
      toast.error(message);
    } finally {
      delayPending.current = false;
      setDelaying(false);
    }
  };

  const routesByDate = groupRoutesByDate(
    routes.filter((route) => isInRange(route.scheduledPickupTime, weekRange)),
  );
  const dateKeys = Object.keys(routesByDate).sort();

  const actionRequiredRoutes = routes.filter(
    (route) => route.status === RouteStatus.ActionRequiredByStudent,
  );
  const actionRequiredByDate = groupRoutesByDate(actionRequiredRoutes);
  const actionRequiredDateKeys = Object.keys(actionRequiredByDate).sort();

  const upNext = mounted ? getNextRide(routes, now) : undefined;

  function renderRideCard(route: Route) {
    return (
      <RideCard
        key={route.id}
        route={route}
        href={`/rides/${route.id}`}
        onOpenChat={() => {
          chat.refreshHistory();
          setChatRouteId(route.id);
        }}
        onCancel={openCancel}
        cancelling={cancellingId === route.id}
        onDelay={setDelayTargetId}
        delaying={delaying && delayTargetId === route.id}
      />
    );
  }

  function renderRideList(grouped: Record<string, Route[]>, keys: string[]) {
    return (
      <div className="flex w-full max-w-none min-w-0 flex-col gap-[3.2rem]">
        {!error && keys.length === 0 && (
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
    <div className="relative flex h-[4.8rem] w-[25.7rem] shrink-0 flex-nowrap gap-0 tablet-down:w-full tablet-down:flex-row tablet-down:gap-0">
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
          <Button
            className="flex! h-[4.8rem]! w-[5.2rem] cursor-pointer items-center justify-center rounded-[0_0.4rem_0.4rem_0]!
                        bg-brand-text! text-[2.4rem]! leading-none! text-white [border-left:0.1rem_solid_rgba(255,255,255,0.65)]"
            aria-label="More ride request options"
          >
            <CaretDownIcon
              size={ICON_SIZES.control}
              color="currentColor"
              aria-hidden="true"
            />
          </Button>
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
    <>
      {delayTarget && (
        <DelayRideModal
          open
          onOpenChange={(open) => {
            if (!open) setDelayTargetId(null);
          }}
          onConfirm={handleDelay}
          currentDelayMinutes={getTotalDelayMinutes(delayTarget)}
          confirming={delaying}
          error={delayError}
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
        confirmLabel={
          cancelScope === CancelScope.Series ? "Cancel rides" : "Cancel ride"
        }
        confirmingLabel="Cancelling…"
        cancelLabel="Nevermind"
        confirming={cancelTargetId !== null && cancellingId === cancelTargetId}
        error={cancelError}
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
          ) : error ? null : (
            <p className="text-grey-text-weak">No upcoming rides.</p>
          )}
        </section>

        <section
          className="flex min-w-0 flex-col gap-8"
          aria-label="Student ride schedule"
        >
          <DatePicker
            now={now}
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
      {chatRoute && (
        <RideChatDialog
          route={chatRoute}
          chat={chat}
          currentUserId={userId}
          currentUserType={UserType.Student}
          onClose={() => setChatRouteId(null)}
        />
      )}
    </>
  );
}
