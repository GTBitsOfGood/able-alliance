"use client";

import { apiRequest } from "@/lib/apiClient";
import { getTotalDelayMinutes } from "@/utils/rideDelay";
import { RouteStatus, UserType } from "@db/generated/enums";
import { useRouter, useSearchParams } from "next/navigation";
import { EDITABLE_RIDE_STATUSES, routeStatusLabels } from "@/utils/routeStatus";
import { useMemo, useState } from "react";
import EnhancedTable, {
  type TableColumn,
  type TableDataRow,
} from "@/components/ui/EnhancedTable";
import RideFilter from "@/components/admin/rides/RideFilter";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import CancelScopeOptions from "@/components/CancelScopeOptions";
import { CancelScope } from "@/types/rideSeries";
import { formatEstDate, formatEstTime, withDelay } from "@/utils/dateEst";
import AdminChatView from "@/components/admin/AdminChatView";
import AssignRideModal from "@/components/admin/rides/AssignRideModal";
import RideStatusChip from "@/components/admin/rides/RideStatusChip";
import { useAdminRides } from "@/hooks/admin/useAdminRides";
import { type RouteEntry } from "@/types/admin";

// Final Sprint 3 column order; space is shared by content length.
const COLUMNS: TableColumn[] = [
  { content: "Status", width: "13%" },
  { content: UserType.Student, width: "14%" },
  { content: "Student Email", width: "18%" },
  { content: UserType.Driver, width: "11%" },
  { content: "Date", width: "9%" },
  { content: "Pickup", width: "13%" },
  { content: "Dropoff", width: "13%" },
  { content: "Vehicle", width: "9%" },
];

// Cancelling still mirrors what cancelRoute accepts — anything already
// completed, missing or cancelled would just 409.
const CANCELLABLE_STATUSES = new Set<RouteStatus>([
  RouteStatus.Requested,
  RouteStatus.ActionRequiredByAdmin,
  RouteStatus.ActionRequiredByStudent,
  RouteStatus.Scheduled,
  RouteStatus.EnRoute,
  RouteStatus.Arrived,
  RouteStatus.Pickedup,
]);

function fullName(
  user: { firstName: string; lastName: string } | null | undefined,
) {
  return user ? `${user.firstName} ${user.lastName}` : "—";
}

function timeAt(
  iso: string | null | undefined,
  place: string | undefined,
  delayMinutes: number,
) {
  // Requested rides can have a destination before a dropoff estimate exists.
  if (!iso) return place ?? "—";
  const original = new Date(iso);
  const time = formatEstTime(withDelay(original, delayMinutes));
  if (!delayMinutes) return place ? `${time} @ ${place}` : time;
  return (
    <span className="[font-size:inherit] leading-[inherit] [&_:where(p,ul,li,span)]:[font-size:inherit] [&_:where(p,ul,li,span)]:leading-[inherit]">
      <span className="text-status-red-text">{time}</span>{" "}
      <span className="text-grey-text-weak line-through">
        <span className="sr-only">Originally </span>
        {formatEstTime(original)}
      </span>
      {place ? ` @ ${place}` : ""}
    </span>
  );
}

function timeAtText(
  iso: string | null | undefined,
  place: string | undefined,
  delayMinutes: number,
) {
  if (!iso) return place ?? "—";
  const original = new Date(iso);
  return [
    formatEstTime(withDelay(original, delayMinutes)),
    delayMinutes ? `Originally ${formatEstTime(original)}` : "",
    place ? `@ ${place}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

/** Attention items first, then rides in progress, then scheduled rides. */
function defaultOrder(a: RouteEntry, b: RouteEntry) {
  const priorities: Partial<Record<RouteStatus, number>> = {
    [RouteStatus.ActionRequiredByAdmin]: 0,
    [RouteStatus.Requested]: 1,
    [RouteStatus.EnRoute]: 2,
    [RouteStatus.Arrived]: 3,
    [RouteStatus.Pickedup]: 4,
    [RouteStatus.Scheduled]: 5,
  };
  const priority = (status: RouteStatus) => priorities[status] ?? 6;
  return (
    priority(a.status) - priority(b.status) ||
    withDelay(
      new Date(a.scheduledPickupTime),
      getTotalDelayMinutes(a),
    ).getTime() -
      withDelay(
        new Date(b.scheduledPickupTime),
        getTotalDelayMinutes(b),
      ).getTime()
  );
}

export default function AdminRidesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const {
    routes,
    vehicles,
    actionRequiredCount: actionCount,
    loading,
    error,
    refreshError,
    refreshRoute,
    refreshRoutes,
  } = useAdminRides();

  const [statuses, setStatuses] = useState<string[]>([]);
  const [vehicleIds, setVehicleIds] = useState<string[]>(() => {
    const vehicleId = searchParams.get("vehicle");
    return vehicleId ? [vehicleId] : [];
  });
  const [pickups, setPickups] = useState<string[]>([]);
  const [dropoffs, setDropoffs] = useState<string[]>([]);
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [chatRouteId, setChatRouteId] = useState<string | null>(null);
  const chatRoute = routes.find((route) => route.id === chatRouteId) ?? null;
  const [assignRoute, setAssignRoute] = useState<RouteEntry | null>(null);
  const [pendingCancel, setPendingCancel] = useState<RouteEntry | null>(null);
  const [canceling, setCanceling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelScope, setCancelScope] = useState<CancelScope>(
    CancelScope.Single,
  );

  const statusOptions = Object.entries(routeStatusLabels).map(
    ([value, label]) => ({
      value,
      label,
    }),
  );
  const locationOptions = (field: "pickup" | "dropoff") =>
    [
      ...new Map(
        routes.map((route) => [
          route[field].id,
          { value: route[field].id, label: route[field].name },
        ]),
      ).values(),
    ].sort((a, b) => a.label.localeCompare(b.label));
  const vehicleOptions = vehicles
    .map((vehicle) => ({ value: vehicle.id, label: vehicle.name }))
    .sort((a, b) => a.label.localeCompare(b.label));

  const visibleRoutes = useMemo(
    () =>
      routes
        .filter(
          (route) =>
            (!statuses.length || statuses.includes(route.status)) &&
            (!vehicleIds.length ||
              (route.shift?.vehicle?.id &&
                vehicleIds.includes(route.shift.vehicle.id))) &&
            (!pickups.length || pickups.includes(route.pickup.id)) &&
            (!dropoffs.length || dropoffs.includes(route.dropoff.id)) &&
            (!attentionOnly ||
              route.status === RouteStatus.ActionRequiredByAdmin ||
              route.status === RouteStatus.Requested),
        )
        .sort(defaultOrder),
    [routes, statuses, vehicleIds, pickups, dropoffs, attentionOnly],
  );

  const handleCancel = async () => {
    if (!pendingCancel) return;
    const routeId = pendingCancel.id;
    setCanceling(true);
    setCancelError(null);
    try {
      await apiRequest("/api/routes/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId, scope: cancelScope }),
      });
      if (cancelScope === CancelScope.Series) refreshRoutes();
      else refreshRoute(routeId);
      setPendingCancel(null);
    } catch (e) {
      setCancelError(
        e instanceof Error ? e.message : "Cancellation failed. Try again.",
      );
    } finally {
      setCanceling(false);
    }
  };

  const rows: TableDataRow[] = visibleRoutes.map((route) => {
    const canCancel = CANCELLABLE_STATUSES.has(route.status);
    const delayMinutes = getTotalDelayMinutes(route);
    const pickupAt = withDelay(
      new Date(route.scheduledPickupTime),
      delayMinutes,
    );
    const dropoffAt = route.estimatedDropoffTime
      ? withDelay(new Date(route.estimatedDropoffTime), delayMinutes)
      : null;

    return {
      key: route.id,
      label: fullName(route.student),
      actions: [
        ...(EDITABLE_RIDE_STATUSES.has(route.status)
          ? [
              {
                label:
                  route.status === RouteStatus.Requested
                    ? "Schedule ride"
                    : "Edit shift",
                onSelect: () => setAssignRoute(route),
              },
              {
                label: "Edit ride",
                onSelect: () => router.push(`/rides/${route.id}/edit`),
              },
            ]
          : []),
        ...(route.status === RouteStatus.ActionRequiredByAdmin
          ? [
              {
                label: "Review changes",
                onSelect: () => router.push(`/rides/${route.id}/review`),
              },
            ]
          : []),
        { label: "Ride chat", onSelect: () => setChatRouteId(route.id) },
        ...(canCancel
          ? [
              {
                label: "Cancel ride",
                onSelect: () => {
                  setCancelError(null);
                  setCancelScope(CancelScope.Single);
                  setPendingCancel(route);
                },
              },
            ]
          : []),
      ],
      cells: [
        {
          content: <RideStatusChip status={route.status} />,
          value: routeStatusLabels[route.status],
        },
        { content: fullName(route.student) },
        { content: route.student.email },
        { content: fullName(route.shift?.driver) },
        {
          content: formatEstDate(pickupAt),
          value: pickupAt.getTime(),
        },
        {
          searchText: timeAtText(
            route.scheduledPickupTime,
            route.pickup?.name,
            delayMinutes,
          ),
          content: timeAt(
            route.scheduledPickupTime,
            route.pickup?.name,
            delayMinutes,
          ),
          value: pickupAt.getTime(),
        },
        {
          searchText: timeAtText(
            route.estimatedDropoffTime,
            route.dropoff?.name,
            delayMinutes,
          ),
          content: timeAt(
            route.estimatedDropoffTime,
            route.dropoff?.name,
            delayMinutes,
          ),
          value: dropoffAt?.getTime() ?? Number.MAX_SAFE_INTEGER,
        },
        { content: route.shift?.vehicle?.name ?? "—" },
      ],
    };
  });

  return (
    <div className="relative flex w-full min-w-0 flex-1 flex-col px-(--layout-admin-pad-x) py-(--layout-content-pad-y) lg:pt-[6.4rem] lg:pr-[2.6rem] lg:pl-[5.6rem]">
      <h1 className="mb-[2.4rem] font-heading text-mobile-display desktop:text-desktop-display">
        Rides
      </h1>
      {loading ? (
        <p className="text-(length:--text-desktop-paragraph-2) text-grey-text-weak">
          Loading…
        </p>
      ) : error ? (
        <p
          className="mb-[1.6rem] text-(length:--text-mobile-paragraph-2) text-status-amber-text"
          role="status"
        >
          {error}
        </p>
      ) : (
        <>
          {refreshError && (
            <p
              className="mb-[1.6rem] text-(length:--text-mobile-paragraph-2) text-status-amber-text"
              role="status"
            >
              {refreshError}
            </p>
          )}

          <EnhancedTable
            columnControls
            columnHeaders={COLUMNS}
            rows={rows}
            searchPlaceholder="Search for a ride..."
            emptyMessage="No rides found."
            toolbarActions={
              <button
                type="button"
                className={
                  actionCount
                    ? `cursor-pointer border-0 bg-transparent px-[1.2rem] py-[0.8rem] font-paragraph text-[1.6rem] font-semibold
                        whitespace-nowrap text-status-red-text focus-visible:[outline:2px_solid_var(--color-brand-stroke-strong)]
                        focus-visible:outline-offset-2 aria-pressed:rounded-[999rem] aria-pressed:bg-status-red-fill`
                    : "border-0 bg-transparent px-[1.2rem] py-[0.8rem] font-paragraph text-[1.6rem] font-semibold whitespace-nowrap text-grey-text-weak"
                }
                aria-pressed={attentionOnly}
                disabled={!actionCount && !attentionOnly}
                onClick={() => setAttentionOnly((current) => !current)}
              >
                {actionCount} action{actionCount === 1 ? "" : "s"} required
              </button>
            }
            filters={
              <>
                <RideFilter
                  label="Status"
                  options={statusOptions}
                  selected={statuses}
                  onChange={setStatuses}
                />
                <RideFilter
                  label="Vehicle"
                  options={vehicleOptions}
                  selected={vehicleIds}
                  onChange={setVehicleIds}
                />
                <RideFilter
                  label="Pickup"
                  options={locationOptions("pickup")}
                  selected={pickups}
                  onChange={setPickups}
                />
                <RideFilter
                  label="Dropoff"
                  options={locationOptions("dropoff")}
                  selected={dropoffs}
                  onChange={setDropoffs}
                />
              </>
            }
          />

          {assignRoute && (
            <AssignRideModal
              route={assignRoute}
              onClose={() => setAssignRoute(null)}
              onAssigned={(routeId) => {
                refreshRoute(routeId);
                setAssignRoute(null);
              }}
            />
          )}

          {chatRoute && (
            <AdminChatView
              key={chatRoute.id}
              presentation="dialog"
              routeId={chatRoute.id}
              rideLabel={[
                `Student: ${fullName(chatRoute.student)}`,
                chatRoute.shift?.driver
                  ? `Driver: ${fullName(chatRoute.shift?.driver)}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
              routeStatus={chatRoute.status}
              studentId={chatRoute.student.id}
              driverId={chatRoute.shift?.driver?.id ?? null}
              onClose={() => setChatRouteId(null)}
            />
          )}

          <ConfirmActionModal
            open={pendingCancel !== null}
            onOpenChange={(open) => {
              if (!open) setPendingCancel(null);
            }}
            onConfirm={handleCancel}
            title="Cancel this ride?"
            description={
              <>
                {pendingCancel
                  ? `This cancels the ride for ${fullName(pendingCancel.student)}. This action cannot be undone.`
                  : "This cancels the ride. This action cannot be undone."}
                {pendingCancel?.seriesId &&
                  " This is a recurring ride. Choose which rides to cancel."}
                {cancelError && (
                  <span
                    className="mt-[1.2rem] block text-status-red-text"
                    role="alert"
                  >
                    {cancelError}
                  </span>
                )}
              </>
            }
            confirmLabel={
              cancelScope === CancelScope.Series
                ? "Cancel rides"
                : "Cancel ride"
            }
            confirmingLabel="Canceling…"
            cancelLabel="Keep ride"
            confirming={canceling}
          >
            {pendingCancel?.seriesId && (
              <CancelScopeOptions
                value={cancelScope}
                onChange={setCancelScope}
                disabled={canceling}
              />
            )}
          </ConfirmActionModal>
        </>
      )}
    </div>
  );
}
