"use client";

import { toast } from "react-toast";
import { apiRequestJson } from "@/lib/apiClient";
import { getTotalDelayMinutes } from "@/utils/rideDelay";
import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { addDays } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";
import DatePicker from "@/components/ui/DatePicker";
import UpNextHeading from "./UpNextHeading";
import { RideCard } from "./RideCard";
import { estDateKey, formatEstDate, formatEstTime } from "@/utils/dateEst";
import type { Serialized, UserResponse } from "@/types/api";
type Shift = Serialized<UserResponse["shifts"][number]>;
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { useLatestRequest } from "@/hooks/useLatestRequest";
import { useRideClock } from "@/hooks/useRideClock";
import { getNextRide } from "@/utils/nextRide";
import type { DriverRideAction } from "@/utils/routeStatus";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import type { DriverRouteResponse as DriverRoute } from "@/types/api";
import RideChat from "@/components/RideChat";
import { useRideChat } from "@/hooks/useRideChat";
import { UserType } from "@db/generated/enums";

function formatDayHeading(day: Date) {
  return formatEstDate(day, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function groupRidesByShift(rides: DriverRoute[], shifts: Shift[], day: Date) {
  const remaining = new Set(rides);
  const groups = shifts
    .filter(
      (shift) =>
        estDateKey(new Date(shift.startsAt)) <= estDateKey(day) &&
        new Date(shift.endsAt) >
          fromZonedTime(`${estDateKey(day)}T00:00:00`, "America/New_York"),
    )
    .toSorted((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((shift) => {
      const shiftRides = rides.filter((route) => {
        if (!remaining.has(route) || route.shiftId !== shift.id) return false;
        remaining.delete(route);
        return true;
      });
      return {
        key: shift.id,
        heading: `${formatEstTime(new Date(shift.startsAt))} - ${formatEstTime(new Date(shift.endsAt))} · ${shift.vehicle.name}`,
        rides: shiftRides,
      };
    });
  if (remaining.size) {
    groups.push({
      key: "other",
      heading: groups.length ? "Other rides" : "",
      rides: [...remaining],
    });
  }
  return groups;
}

function confirmationDescription(route: DriverRoute, action: DriverRideAction) {
  const studentName =
    `${route.student.preferredName || route.student.firstName} ${route.student.lastName}`.trim();
  switch (action.endpoint) {
    case "arrive":
      return `I have arrived at ${route.pickup.name}. The student will be notified.`;
    case "pickup":
      return `I have picked up ${studentName}.`;
    case "complete":
      return `I have dropped off ${studentName}. This will complete the ride.`;
    case "missing":
      return `${studentName} did not show up for their ride.`;
    default:
      return undefined;
  }
}

export default function DriverRidesView({ userId }: { userId: string }) {
  const [routes, setRoutes] = useState<DriverRoute[]>([]);
  const [upNextRoutes, setUpNextRoutes] = useState<DriverRoute[]>([]);
  const [selectedChatRoute, setSelectedChatRoute] =
    useState<DriverRoute | null>(null);
  const chatRoute = selectedChatRoute
    ? (routes.find((route) => route.id === selectedChatRoute.id) ??
      upNextRoutes.find((route) => route.id === selectedChatRoute.id) ??
      selectedChatRoute)
    : null;
  const chat = useRideChat({
    routeId: chatRoute?.id ?? "",
    routeStatus: chatRoute?.status,
  });
  const [upNextError, setUpNextError] = useState<string | null>(null);
  const [shiftError, setShiftError] = useState<string | null>(null);
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [busyRoutes, setBusyRoutes] = useState<
    Map<string, DriverRideAction["endpoint"]>
  >(new Map());
  const pendingActions = useRef(new Set<string>());
  const [confirmRoute, setConfirmRoute] = useState<{
    route: DriverRoute;
    action: DriverRideAction;
  } | null>(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const { mounted, now, todayKey, weekRange } = useRideClock(weekOffset);
  const weekDays = useMemo(() => {
    if (!mounted) return [];
    const firstDay = toZonedTime(weekRange[0], "America/New_York");
    return Array.from({ length: 7 }, (_, index) =>
      fromZonedTime(addDays(firstDay, index), "America/New_York"),
    );
  }, [mounted, weekRange]);

  const beginRequest = useLatestRequest();
  const beginUpNextRequest = useLatestRequest();

  const fetchUpNextRoutes = useCallback(async () => {
    if (!todayKey) return;
    const isLatest = beginUpNextRequest();
    const params = new URLSearchParams({
      driver: userId,
    });
    try {
      const data = await apiRequestJson<DriverRoute[]>(`/api/routes?${params}`);
      if (!isLatest()) return;
      setUpNextRoutes(data);
      setUpNextError(null);
    } catch (error) {
      if (!isLatest()) return;
      const failureMessage =
        error instanceof Error
          ? error.message
          : "Failed to fetch upcoming rides";
      toast.error(failureMessage);
      setUpNextError(failureMessage);
    }
  }, [userId, todayKey, beginUpNextRequest]);

  const refreshUpNextRoutes = useRef(fetchUpNextRoutes);
  useEffect(() => {
    refreshUpNextRoutes.current = fetchUpNextRoutes;
    // This effect starts an asynchronous API request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchUpNextRoutes();
  }, [fetchUpNextRoutes]);

  const upNext = mounted ? getNextRide(upNextRoutes, now) : undefined;

  const fetchRoutes = useCallback(async () => {
    const isLatest = beginRequest();
    try {
      const params = new URLSearchParams({
        driver: userId,
        start_time: weekRange[0].toISOString(),
        end_time: weekRange[1].toISOString(),
      });

      const [routesResult, driverResult] = await Promise.allSettled([
        apiRequestJson<DriverRoute[]>(`/api/routes?${params}`),
        apiRequestJson<{ shifts: Shift[] }>(
          `/api/users/${userId}?shiftWeek=${estDateKey(weekRange[0])}`,
        ),
      ]);
      if (!isLatest()) return;
      if (driverResult.status === "fulfilled") {
        setShifts(driverResult.value.shifts);
        setShiftError(null);
      } else {
        setShifts([]);
        const failureMessage =
          "Unable to load shifts. Assigned rides are still shown.";
        toast.error(failureMessage);
        setShiftError(failureMessage);
      }
      if (routesResult.status === "rejected") throw routesResult.reason;
      const routesData = routesResult.value;
      setRoutes(
        routesData.toSorted((a, b) =>
          a.scheduledPickupTime.localeCompare(b.scheduledPickupTime),
        ),
      );
      // Missing shift information must not hide assigned rides.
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
  }, [userId, weekRange, beginRequest]);

  const refreshRoutes = useRef(fetchRoutes);
  useEffect(() => {
    refreshRoutes.current = fetchRoutes;
  }, [fetchRoutes]);

  useEffect(() => {
    if (!mounted) return;
    // This effect starts an asynchronous API request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void fetchRoutes();
  }, [mounted, fetchRoutes]);

  useRouteUpdates(() => {
    if (mounted) {
      void fetchRoutes();
      void fetchUpNextRoutes();
    }
  });

  function changeWeek(offset: number) {
    if (offset === weekOffset) return;
    // Immediately invalidate an in-flight load before the next effect runs.
    beginRequest();
    setLoading(true);
    setWeekOffset(offset);
  }

  const handleRouteUpdated = useCallback((updated: DriverRoute) => {
    setRoutes((prev) =>
      prev.map((ride) => (ride.id === updated.id ? updated : ride)),
    );
    setUpNextRoutes((prev) =>
      prev.map((ride) => (ride.id === updated.id ? updated : ride)),
    );
  }, []);

  const handleDriverAction = useCallback(
    async (route: DriverRoute, action: DriverRideAction) => {
      const routeId = route.id;
      if (pendingActions.current.has(routeId)) return;
      pendingActions.current.add(routeId);
      setActionError(null);
      setBusyRoutes((prev) => new Map(prev).set(routeId, action.endpoint));

      try {
        const updated = await apiRequestJson<DriverRoute>(
          `/api/routes/${action.endpoint}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ routeId }),
          },
        );

        toast.success(action.successMessage);
        handleRouteUpdated(updated);
        setConfirmRoute(null);
        // The action may have started on a different week. Use the current
        // fetcher so any stale load is replaced, including its loading cleanup.
        void refreshRoutes.current();
        void refreshUpNextRoutes.current();
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Failed to update ride";
        setActionError(message);
        toast.error(message);
      } finally {
        pendingActions.current.delete(routeId);
        setBusyRoutes((prev) => {
          const next = new Map(prev);
          next.delete(routeId);
          return next;
        });
      }
    },
    [handleRouteUpdated],
  );

  function renderRideCard(route: DriverRoute) {
    return (
      <RideCard
        key={route.id}
        route={route}
        isDriverCard
        onOpenChat={() => {
          chat.refreshHistory();
          setSelectedChatRoute(route);
        }}
        href={`/rides/${route.id}`}
        onDriverAction={(action) => {
          if (action.endpoint === "start")
            void handleDriverAction(route, action);
          else setConfirmRoute({ route, action });
        }}
        onDriverDelayUpdated={handleRouteUpdated}
        driverActionBusy={
          busyRoutes.has(route.id) && busyRoutes.get(route.id) !== "missing"
        }
        noShowBusy={busyRoutes.get(route.id) === "missing"}
      />
    );
  }

  function renderRides() {
    const days = weekDays
      .map((day) => ({
        day,
        groups: groupRidesByShift(
          routes.filter(
            (route) =>
              estDateKey(new Date(route.scheduledPickupTime)) ===
              estDateKey(day),
          ),
          shifts,
          day,
        ),
      }))
      .filter(({ groups }) => groups.length > 0);

    if (days.length === 0) {
      if (error || shiftError) return null;

      return (
        <p className="text-grey-text-weak">No shifts or rides this week.</p>
      );
    }
    return days.map(({ day, groups }) => (
      <section key={estDateKey(day)} className="flex min-w-0 flex-col gap-8">
        <h3 className="m-0 text-grey-text-strong [font:400_2.4rem/3.2rem_var(--font-heading)] tablet-down:text-[1.8rem] tablet-down:leading-[2.4rem]">
          {formatDayHeading(day)}
        </h3>
        {groups.map((shiftGroup, groupIndex) => (
          <div
            key={shiftGroup.key}
            className={`flex flex-col gap-[1.2rem] ${groupIndex > 0 ? "mt-[1.2rem]" : ""}`}
          >
            {shiftGroup.heading && (
              <h4 className="m-0 font-heading text-desktop-heading-3 font-medium text-grey-text-strong tablet-down:text-mobile-heading-3">
                {shiftGroup.heading}
              </h4>
            )}
            <div className="flex flex-col gap-[2.4rem] tablet-down:gap-4">
              {!error && shiftGroup.rides.length === 0 && (
                <p className="text-grey-text-weak">No rides yet.</p>
              )}
              {shiftGroup.rides.map(renderRideCard)}
            </div>
          </div>
        ))}
      </section>
    ));
  }

  return (
    <main className="mx-auto flex w-full max-w-[113.8rem] min-w-0 flex-1 scrollbar-none flex-col gap-[4.8rem] overflow-visible bg-solid-bg-base px-[3.2rem] pt-28 pb-[5.4rem] tablet-down:left-0 tablet-down:max-w-none tablet-down:gap-[3.2rem] tablet-down:px-[1.6rem] tablet-down:py-[3.2rem] [&::-webkit-scrollbar]:hidden">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="m-0 text-grey-text-strong [font:400_4rem/4.8rem_var(--font-heading-display)] tablet-down:text-[3.2rem] tablet-down:leading-16">
          Your Rides
        </h1>
      </div>

      {error && (
        <p
          className="text-status-red-text [font:400_1.6rem/2.4rem_var(--font-paragraph)]"
          role="alert"
        >
          {error}
        </p>
      )}

      {shiftError && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-4 text-status-red-text"
        >
          <p>{shiftError}</p>
          <button
            type="button"
            className="cursor-pointer underline focus-visible:outline-brand-text"
            disabled={loading}
            onClick={() => void fetchRoutes()}
          >
            Retry shifts
          </button>
        </div>
      )}

      {upNextError && (
        <p
          className="text-status-red-text [font:400_1.6rem/2.4rem_var(--font-paragraph)]"
          role="alert"
        >
          {upNextError}
        </p>
      )}

      {upNext && (
        <section
          className="flex min-w-0 flex-col gap-8"
          aria-labelledby="driver-up-next-heading"
        >
          <UpNextHeading
            id="driver-up-next-heading"
            pickupTime={upNext.scheduledPickupTime}
            delayMinutes={getTotalDelayMinutes(upNext)}
          />
          {renderRideCard(upNext)}
        </section>
      )}

      <section
        className="flex min-w-0 flex-col gap-8"
        aria-label="Driver ride schedule"
      >
        <DatePicker
          now={now}
          weekOffset={weekOffset}
          onWeekChange={changeWeek}
          ready={mounted}
          allowPastWeeks
        />
        <div className="flex flex-col gap-[3.2rem]" aria-busy={loading}>
          {loading ? (
            <p className="text-grey-text-weak" role="status">
              Loading…
            </p>
          ) : (
            renderRides()
          )}
        </div>
      </section>
      {chatRoute && (
        <RideChat
          presentation="dialog"
          title={`Chat with Student: ${chatRoute.student.preferredName || chatRoute.student.firstName} ${chatRoute.student.lastName}`}
          subtitle={`${chatRoute.pickup.name} → ${chatRoute.dropoff.name} · ${formatEstTime(new Date(chatRoute.scheduledPickupTime))}`}
          messages={chat.messages}
          failedMessages={chat.failedMessages}
          currentUserId={userId}
          currentUserType={UserType.Driver}
          studentId={chatRoute.student.id}
          driverId={chatRoute.shift?.driver?.id ?? null}
          input={chat.input}
          onInputChange={chat.setInput}
          onSend={chat.sendMessage}
          onClose={() => setSelectedChatRoute(null)}
          connected={chat.connected}
          readOnly={chat.readOnly}
          loading={chat.loading}
          error={chat.error}
        />
      )}
      <ConfirmActionModal
        open={confirmRoute !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmRoute(null);
        }}
        title={confirmRoute?.action.title ?? "Update ride"}
        description={
          confirmRoute
            ? confirmationDescription(confirmRoute.route, confirmRoute.action)
            : undefined
        }
        confirmLabel={confirmRoute?.action.confirmLabel ?? "Confirm"}
        confirmingLabel={confirmRoute?.action.confirmingLabel}
        cancelLabel="Cancel"
        variant={confirmRoute?.action.variant ?? "primary"}
        confirming={
          confirmRoute ? busyRoutes.has(confirmRoute.route.id) : false
        }
        error={actionError}
        onConfirm={() =>
          confirmRoute
            ? handleDriverAction(confirmRoute.route, confirmRoute.action)
            : undefined
        }
      />
    </main>
  );
}
