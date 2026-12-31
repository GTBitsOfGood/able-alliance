"use client";

import { apiRequest, apiRequestJson } from "@/lib/apiClient";
import { HttpError } from "@/utils/errors";
import { useCallback, useEffect, useRef, useState } from "react";
import { RouteStatus, UserType } from "@db/generated/enums";
import { type TimeRequest } from "@/hooks/useScheduleDrag";
import { useSession } from "next-auth/react";
import { toast } from "react-toast";

import { useAdminRides } from "@/hooks/useAdminRides";
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { estDateKey } from "@/utils/dateEst";
import { isServiceDate, nextServiceDate } from "@/utils/rideTiming";
import { RideReviewAction } from "@/types/api";
import { buildScheduleRides } from "@/utils/adminSchedule";
import {
  type AutoSchedulePlan,
  type ScheduleApplyResponse,
  type ScheduleAssignment,
  type ScheduleRide,
  ScheduleRideKind,
  type ScheduleValidationResponse,
} from "@/types/autoSchedule";

type PendingScheduleAction =
  { type: "changeDate"; date: string } | { type: "regenerate" };

export function useAdminSchedule() {
  const { data: session } = useSession();
  const isAdmin =
    session?.user?.activeType === UserType.Admin ||
    session?.user?.activeType === UserType.SuperAdmin;
  const { routes, vehicles, refreshRoutes } = useAdminRides();
  const [date, setDate] = useState(() =>
    nextServiceDate(estDateKey(new Date())),
  );
  const [plan, setPlan] = useState<AutoSchedulePlan | null>(null);
  const [timeEdits, setTimeEdits] = useState<
    Record<string, { request: TimeRequest; force: boolean }>
  >({});
  const [draft, setDraft] = useState<ScheduleAssignment[]>([]);
  const [generatedAt, setGeneratedAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);
  const [stale, setStale] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [validating, setValidating] = useState(false);
  const [pendingAction, setPendingAction] =
    useState<PendingScheduleAction | null>(null);
  const [reviewAction, setReviewAction] = useState<{
    ride: ScheduleRide;
    action: RideReviewAction;
  } | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const reviewPending = useRef(false);
  const editPending = useRef(false);
  const routeRevision = useRef(0);
  const requestId = useRef(0);

  const load = useCallback(
    async (
      selectedDate: string,
      generate = false,
      quiet = false,
      signal?: AbortSignal,
    ) => {
      const id = ++requestId.current;
      setLoading(true);
      setGenerating(generate);
      try {
        while (!signal?.aborted && id === requestId.current) {
          const revision = routeRevision.current;
          const body = await apiRequestJson<AutoSchedulePlan>(
            `/api/routes/auto-schedule?date=${selectedDate}${generate ? "" : "&view=overview"}`,
            { signal },
          );

          if (id !== requestId.current || signal?.aborted) {
            return;
          }

          const changedDuringRequest = revision !== routeRevision.current;

          // Read the overview again if an update arrived after this snapshot began.
          if (!generate && changedDuringRequest) {
            continue;
          }

          const next = body;
          setPlan(next);
          setTimeEdits({});
          setDraft(next.assignments);
          setGeneratedAt(generate ? new Date() : null);
          setStale(changedDuringRequest);

          if (changedDuringRequest) {
            toast.warn(
              "The schedule changed while generating. Re-generate before applying assignments.",
            );
          }
          if (!quiet) {
            const reviewIds = new Set([
              ...next.doubleBookings.flatMap((conflict) =>
                conflict.rides.map((ride) => ride.id),
              ),
              ...next.offShiftBookings.map(({ ride }) => ride.id),
              ...(generate ? next.unassigned.map((ride) => ride.id) : []),
            ]);

            if (reviewIds.size) {
              toast.warn(
                `${reviewIds.size} ${reviewIds.size === 1 ? "ride needs" : "rides need"} review. Check the assignment details below.`,
              );
            }
          }
          break;
        }
      } catch (error) {
        if (id !== requestId.current || signal?.aborted) {
          return;
        }

        setPlan(null);
        setDraft([]);
        setGeneratedAt(null);
        toast.error(
          error instanceof Error
            ? error.message
            : "Couldn't reach the server. Try again.",
        );
      } finally {
        if (id === requestId.current && !signal?.aborted) {
          setLoading(false);
          setGenerating(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    if (!isAdmin) {
      return;
    }

    const controller = new AbortController();
    // Loading the selected date intentionally synchronizes request state here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(date, false, false, controller.signal);

    return () => {
      controller.abort();
    };
  }, [date, isAdmin, load]);

  function scheduleChanged() {
    routeRevision.current++;

    if (!isAdmin || applying || loading) {
      return;
    }

    if (generatedAt) {
      requestId.current++;
      if (!stale) {
        toast.warn(
          "The schedule has changed. Re-generate to review current assignments before applying.",
        );
      }

      setStale(true);
    } else {
      void load(date, false, true);
    }
  }

  useRouteUpdates(scheduleChanged);

  const changeDate = (next: string) => {
    if (!next || next === date) {
      return;
    }

    if (!isServiceDate(next)) {
      toast.warn(
        "Paratransit operates Monday–Friday, 7:30 AM–7:45 PM. Choose a weekday.",
      );

      return;
    }

    if (edited) {
      setPendingAction({ type: "changeDate", date: next });
      return;
    }

    selectDate(next);
  };

  function selectDate(next: string) {
    requestId.current++;
    setPlan(null);
    setDraft([]);
    setGeneratedAt(null);
    setLoading(true);
    setDate(next);
  }

  function generate() {
    if (busy) {
      return;
    }

    if (edited) {
      setPendingAction({ type: "regenerate" });
      return;
    }

    void load(date, true);
  }

  function confirmDiscard() {
    if (!pendingAction) {
      return;
    }

    setPendingAction(null);

    if (pendingAction.type === "changeDate") {
      selectDate(pendingAction.date);
    } else {
      void load(date, true);
    }
  }

  async function apply() {
    if (!plan || !draft.length || stale || editPending.current) {
      return;
    }

    setApplying(true);
    try {
      const body = await apiRequestJson<ScheduleApplyResponse>(
        "/api/routes/auto-schedule",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date: plan.date, assignments: draft }),
        },
      );
      const results = body.results ?? [];
      const successes = results.filter((r) => r.success).length;
      const failures = results.filter((r) => !r.success);
      const summary = `${successes} of ${results.length} rides successfully scheduled${failures.length ? `; ${failures.length} need review.` : "!"}`;
      const failureDetails = failures.map(
        (result) => `${result.studentName}: ${result.error}`,
      );

      toast[failures.length ? "warn" : "success"](
        [summary, ...failureDetails].join(" "),
      );
      refreshRoutes();
      await load(date, false, true);
    } catch (error) {
      if (error instanceof HttpError) {
        if (error.statusCode === 409) setStale(true);
        toast.error(error.message);
        return;
      }
      // The server may have booked rides before the connection was lost.
      setStale(true);
      toast.error(
        "Couldn't confirm the result. Refresh the schedule before trying again.",
      );
    } finally {
      setApplying(false);
      setConfirmOpen(false);
    }
  }

  const generated = generatedAt !== null;
  const busy = loading || applying || validating || reviewing;

  async function decide(ride: ScheduleRide, action: RideReviewAction) {
    const changeId = ride.changeRequest?.id;
    if (
      ride.changeRequest?.status !== RouteStatus.ActionRequiredByAdmin ||
      !changeId ||
      !isAdmin ||
      busy ||
      stale ||
      reviewPending.current
    )
      return;

    reviewPending.current = true;
    setReviewing(true);
    try {
      await apiRequest(`/api/routes/${ride.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, changeId }),
      });
      toast.success(
        action === RideReviewAction.Accept
          ? "Ride changes accepted."
          : action === RideReviewAction.DeclineKeep
            ? "Changes declined. Original ride kept."
            : "Changes denied and ride cancelled.",
      );
      refreshRoutes();
      scheduleChanged();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Unable to review changes.",
      );
    } finally {
      reviewPending.current = false;
      setReviewing(false);
      setReviewAction(null);
    }
  }

  const rideRows = buildScheduleRides(plan, draft, vehicles, generated);
  // Keep local time edits out of the solver and the assignment payload.
  const displayRows = rideRows
    .map((ride): ScheduleRide => {
      const edit = timeEdits[ride.id];
      if (!edit || ride.changeRequest) return ride;
      const { request, force } = edit;
      const times = {
        start: request.start,
        end: request.end,
        estimatedDropoff: request.dropoff,
      };
      if (force) return { ...ride, ...times };
      return {
        ...ride,
        start: request.ride.start,
        end: request.ride.end,
        estimatedDropoff: request.ride.estimatedDropoff,
        changeRequest: {
          status: RouteStatus.ActionRequiredByStudent,
          local: true,
          id: null,
          requested: { ...request.ride, ...times },
        },
      };
    })
    .sort((a, b) => a.start - b.start);

  const drivers = (plan?.drivers ?? []).filter(
    (driver) =>
      driver.shifts.length ||
      driver.rides.length ||
      draft.some((assignment) => assignment.driverId === driver._id),
  );
  const unassignedCount = rideRows.filter(
    (ride) => ride.kind === ScheduleRideKind.Unassigned && !ride.changeRequest,
  ).length;
  const edited =
    JSON.stringify(draft) !== JSON.stringify(plan?.assignments ?? []);

  async function updateAssignment(
    id: string,
    field: "driverId" | "vehicleId",
    value: string,
  ) {
    if (busy || stale || !generated || editPending.current || !plan) {
      return;
    }

    const current = draft.find((a) => a.rideId === id);

    if (!current || current[field] === value) {
      return;
    }

    const ride = rideRows.find((r) => r.id === id);

    if (!ride || ride.kind !== ScheduleRideKind.Proposed) {
      return;
    }

    if (field !== "driverId") return;
    const shift = plan.drivers
      .find((d) => d._id === value)
      ?.shifts.find((s) => s.start <= ride.start && s.end >= ride.end);
    if (!shift) {
      toast.warn("That driver has no shift covering this ride.");
      return;
    }
    const next = draft.map((a) =>
      a.rideId === id
        ? { ...a, driverId: value, vehicleId: shift.vehicleId }
        : a,
    );
    const version = requestId.current;
    editPending.current = true;
    setValidating(true);
    try {
      const body = await apiRequestJson<ScheduleValidationResponse>(
        "/api/routes/auto-schedule",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            date: plan.date,
            assignments: next,
            validateOnly: true,
          }),
        },
      );

      if (version !== requestId.current) {
        return;
      }

      if (body.valid !== true) {
        const details = body.details?.length
          ? body.details.join(" ")
          : (body.error ?? "Couldn't validate this change. Try again.");
        toast.warn(
          `Couldn't change ${ride.studentName}'s assignment. ${details} Your draft was kept.`,
        );

        return;
      }

      setDraft(next);
      const driverName = plan.drivers.find((d) => d._id === value)?.name;
      toast.success(
        field === "driverId"
          ? `Moved ${ride.studentName} to ${driverName}`
          : `Updated ${ride.studentName}'s proposed vehicle`,
      );
    } catch (error) {
      if (version === requestId.current) {
        if (error instanceof HttpError) {
          toast.warn(
            `Couldn't change ${ride.studentName}'s assignment. ${error.message} Your draft was kept.`,
          );
          return;
        }
        toast.error(
          "Couldn't check this assignment. Your draft was kept. Check your connection and try again.",
        );
      }
    } finally {
      editPending.current = false;
      setValidating(false);
    }
  }

  return {
    isAdmin,
    routes,
    vehicles,
    date,
    plan,
    draft,
    generatedAt,
    loading,
    generating,
    applying,
    stale,
    confirmOpen,
    setConfirmOpen,
    validating,
    generated,
    busy,
    edited,
    rideRows: displayRows,
    editTime: (request: TimeRequest, force: boolean) =>
      setTimeEdits((current) => ({
        ...current,
        [request.ride.id]: { request, force },
      })),
    undoTime: (id: string) =>
      setTimeEdits((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      }),
    drivers,
    unassignedCount,
    reviewAction,
    setReviewAction,
    reviewing,
    decide,
    changeDate,
    load,
    apply,
    updateAssignment,
    generate,
    pendingAction,
    dismissDiscard: () => setPendingAction(null),
    confirmDiscard,
  };
}
