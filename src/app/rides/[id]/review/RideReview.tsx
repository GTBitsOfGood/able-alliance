"use client";

import { apiRequest, apiRequestJson } from "@/lib/apiClient";

import { ICON_SIZES } from "@/utils/iconSizes";

import { ArrowLeftIcon, InfoIcon } from "@phosphor-icons/react";

import { RouteStatus } from "@db/generated/enums";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { useRouteUpdates } from "@/hooks/useRouteUpdates";
import { useLatestRequest } from "@/hooks/useLatestRequest";
import { formatEstDate, formatEstTime, isEstToday } from "@/utils/dateEst";
import { RideReviewAction, RouteResponse } from "@/types/api";
import ReviewValue from "@/components/ReviewValue";

export default function RideReview({
  routeId,
  admin,
}: {
  routeId: string;
  admin: boolean;
}) {
  const router = useRouter();

  const [route, setRoute] = useState<RouteResponse | null>(null);

  const [error, setError] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);

  const [busy, setBusy] = useState<RideReviewAction | null>(null);

  const pending = useRef(false);

  const beginRequest = useLatestRequest();

  const back = admin ? "/admin/rides" : "/rides";

  const refresh = useCallback(async () => {
    const isLatest = beginRequest();
    try {
      const body = await apiRequestJson<RouteResponse>(
        `/api/routes/${routeId}`,
      );

      if (isLatest()) {
        setRoute(body);

        setError(null);
      }
    } catch (error) {
      if (isLatest())
        setError(
          error instanceof Error ? error.message : "Unable to load ride",
        );
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [routeId, beginRequest]);
  useEffect(() => {
    // This effect starts an asynchronous API request.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
  }, [refresh]);
  useRouteUpdates(() => {
    if (!pending.current) void refresh();
  });

  async function decide(action: RideReviewAction) {
    if (!route || !change || pending.current) return;
    pending.current = true;

    setBusy(action);

    setError(null);
    try {
      await apiRequest(`/api/routes/${routeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, changeId: change.id }),
      });
      router.push(back);
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Unable to review changes",
      );
    } finally {
      pending.current = false;

      setBusy(null);
    }
  }

  const change = route?.proposedRideChange;

  const awaitingReview =
    !!change &&
    route?.status ===
      (admin
        ? RouteStatus.ActionRequiredByAdmin
        : RouteStatus.ActionRequiredByStudent);

  const time = (value: string | null | undefined) =>
    value ? formatEstTime(new Date(value)) : "N/A";

  const pickup = route
    ? new Date(change?.scheduledPickupTime ?? route.scheduledPickupTime)
    : null;

  return (
    <div
      className={`my-0 flex flex-col px-0 pb-[7.4rem] text-grey-text-strong [font:1.8rem/2.4rem_var(--font-paragraph)]
          tablet-down:mx-[2.4rem] tablet-down:min-h-[calc(100dvh-8rem)] tablet-down:w-auto tablet-down:py-[3.2rem]
          ${admin ? "mr-48 ml-[5.8rem] min-h-dvh pt-[9.6rem]" : "mx-auto min-h-[calc(100dvh-8.8rem)] w-[calc(100%-4.8rem)] max-w-[107.4rem] pt-[5.4rem]"}`}
    >
      <Link
        href={back}
        className="inline-flex items-center gap-[0.4rem] self-start no-underline"
      >
        <ArrowLeftIcon size={ICON_SIZES.control} aria-hidden="true" />
        Back to rides
      </Link>
      <h1 className="m-[0.8rem_0_3.1rem] [font:700_4rem/4.8rem_var(--font-heading)] tablet-down:text-[3.2rem] tablet-down:leading-16">
        Review Edit Request
      </h1>
      {loading && <p role="status">Loading…</p>}
      {error && (
        <p role="alert" className="text-status-red-text">
          {error}
        </p>
      )}
      {route && (
        <>
          {route.seriesId && (
            <p className="m-[0_0_2.4rem] rounded-[0.4rem] bg-status-blue-fill px-[1.6rem] py-[1.2rem] text-[1.6rem] text-status-blue-text">
              This request applies only to this ride. Other rides in the
              recurring schedule will stay unchanged.
            </p>
          )}
          {change && (
            <p className="m-[-1.5rem_0_2.4rem] text-[1.6rem] leading-[2.4rem] text-grey-text-weak">
              New values are highlighted. Original values are crossed out.
            </p>
          )}
          <article
            className="rounded-[0.8rem] border border-grey-stroke-weak px-[3.2rem] py-[2.4rem] tablet-down:px-[1.6rem] tablet-down:py-[2.4rem]"
            aria-label="Ride change details"
          >
            <h2 className="m-[0_0_1.2rem] [font:700_2rem/2.8rem_var(--font-heading)]">
              {pickup && isEstToday(pickup) ? "Today, " : ""}
              {pickup &&
                formatEstDate(pickup, { month: "long", day: "numeric" })}
            </h2>
            <div className="flex items-start tablet-down:text-[1.4rem] tablet-down:leading-8">
              <div className={styles.stop}>
                <span className="text-grey-text-weak">Pickup</span>
                <ReviewValue
                  label="pickup time"
                  original={time(route.scheduledPickupTime)}
                  proposed={time(
                    change?.scheduledPickupTime ?? route.scheduledPickupTime,
                  )}
                  time
                />
                <ReviewValue
                  label="pickup location"
                  original={route.pickup.name}
                  proposed={change?.pickup.name ?? route.pickup.name}
                />
              </div>
              <div
                className="mt-[4.8rem] h-px min-w-4 flex-1 bg-grey-stroke-weak tablet-down:mt-16"
                aria-hidden
              />
              <div className={`${styles.stop} text-right`}>
                <span className="text-grey-text-weak">Dropoff</span>
                <ReviewValue
                  label="dropoff time"
                  original={time(route.estimatedDropoffTime)}
                  proposed={time(
                    change
                      ? change.estimatedDropoffTime
                      : route.estimatedDropoffTime,
                  )}
                  time
                />
                <ReviewValue
                  label="dropoff location"
                  original={route.dropoff.name}
                  proposed={change?.dropoff.name ?? route.dropoff.name}
                />
              </div>
            </div>
            {!!change &&
              (change.tripWindowStart !== route.tripWindowStart ||
                change.tripWindowEnd !== route.tripWindowEnd) && (
                <div className="m-[1.6rem_0_0] flex flex-col gap-[0.4rem] text-[1.6rem] text-grey-text-weak">
                  <span>Trip window</span>
                  <ReviewValue
                    label="trip window"
                    original={`${time(route.tripWindowStart)} – ${time(route.tripWindowEnd)}`}
                    proposed={`${time(change.tripWindowStart)} – ${time(change.tripWindowEnd)}`}
                  />
                </div>
              )}
          </article>
          {!awaitingReview && (
            <p role="status">This ride is no longer awaiting your review.</p>
          )}
          {awaitingReview && (
            <footer className="mt-auto max-w-full self-end pt-[4.8rem] tablet-down:w-full">
              <div className="flex flex-wrap justify-end gap-[1.6rem] [&_button]:font-bold">
                <Button
                  variant="secondary"
                  size="large"
                  className="border-status-red-text! text-status-red-text!"
                  disabled={!!busy}
                  onClick={() => void decide(RideReviewAction.Decline)}
                >
                  {admin
                    ? busy === RideReviewAction.Decline
                      ? "Cancelling…"
                      : "Decline & Cancel"
                    : busy === RideReviewAction.Decline
                      ? "Declining…"
                      : "Decline"}
                </Button>
                {admin && (
                  <>
                    <Button
                      variant="secondary"
                      size="large"
                      disabled={!!busy}
                      onClick={() => void decide(RideReviewAction.DeclineKeep)}
                    >
                      {busy === RideReviewAction.DeclineKeep
                        ? "Keeping original…"
                        : "Keep Original Time"}
                    </Button>
                    <Button
                      variant="secondary"
                      size="large"
                      disabled={!!busy}
                      onClick={() => router.push(`/rides/${routeId}/edit`)}
                    >
                      Propose New Time
                    </Button>
                  </>
                )}
                <Button
                  variant="primary"
                  size="large"
                  disabled={!!busy}
                  onClick={() => void decide(RideReviewAction.Accept)}
                >
                  {busy === RideReviewAction.Accept ? "Accepting…" : "Accept"}
                </Button>
              </div>
              <p className="m-[1.6rem_0_0] flex items-center gap-[0.8rem] text-[1.6rem] leading-8 text-grey-text-weak [&_svg]:shrink-0">
                <InfoIcon
                  size={ICON_SIZES.control}
                  weight="fill"
                  aria-hidden="true"
                />
                {admin
                  ? "Decline & Cancel will cancel the student’s ride. Keeping the original time or proposing a new time leaves the ride active."
                  : "Declining will cancel your ride."}
              </p>
            </footer>
          )}
        </>
      )}
    </div>
  );
}

const styles = {
  stop: "flex flex-col gap-[0.8rem] min-w-0 tablet-down:max-w-[47%]",
};
