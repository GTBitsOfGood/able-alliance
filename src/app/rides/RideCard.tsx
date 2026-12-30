"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { CaretRightIcon, ChatsCircleIcon } from "@phosphor-icons/react";

import { getTotalDelayMinutes } from "@/utils/rideDelay";

import DriverDelayButton from "@/components/DelayRideModal/DriverDelayButton";
import DriverRideActions from "./DriverRideActions";

import { RouteStatus } from "@db/generated/enums";

import {
  canStudentEditRide,
  studentEditDisabledReason,
  studentDriverChatDisabledReason,
  isRouteDelayed,
  routeDisplayLabel,
  type DriverRideAction,
  isRideChatOpen,
} from "@/utils/route-status";
import React from "react";
import { withDelay } from "@/utils/dateEst";
import { useWindowSize } from "react-use";
import Link from "next/link";

import type {
  DriverRouteResponse,
  RouteResponse as RideCardRoute,
} from "@/types/api";

const CANCELLABLE_STATUSES = new Set<RouteStatus>([
  RouteStatus.Requested,
  RouteStatus.ActionRequiredByAdmin,
  RouteStatus.ActionRequiredByStudent,
  RouteStatus.Scheduled,
  RouteStatus.EnRoute,
  RouteStatus.Arrived,
]);

type RideCardProps = {
  route: RideCardRoute;
  actions?: React.ReactNode;
  isDriverCard?: boolean;
  href?: string;
  onCancel?: (routeId: string) => void;
  cancelling?: boolean;
  onDelay?: (routeId: string) => void;
  delaying?: boolean;
  onDriverAction?: (action: DriverRideAction) => void;
  onDriverDelayUpdated?: (route: DriverRouteResponse) => void;
  noShowBusy?: boolean;
  driverActionBusy?: boolean;
};

function formatTime(iso: string, delayMinutes = 0): string {
  const d = withDelay(new Date(iso), delayMinutes);
  return d.toLocaleTimeString("en-US", {
    timeZone: "America/New_York",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function CardTime({
  iso,
  delayMinutes,
}: {
  iso: string | null;
  delayMinutes: number;
}) {
  return (
    <span className="flex flex-col">
      <span
        className={`font-heading text-desktop-heading-2 whitespace-nowrap tablet-down:text-[2.4rem] tablet-down:leading-[3.2rem] ${
          iso && delayMinutes > 0
            ? "text-status-red-text"
            : "text-grey-text-strong"
        }`}
      >
        {iso ? formatTime(iso, delayMinutes) : "N/A"}
      </span>
      {iso && delayMinutes > 0 && (
        <span className="font-paragraph text-desktop-paragraph-2 text-grey-text-weak line-through">
          <span className="sr-only">Originally </span>
          {formatTime(iso)}
        </span>
      )}
    </span>
  );
}

export function getStudentStatusChipClass(
  status: RideCardRoute["status"],
  delayed = false,
): string {
  if (delayed) {
    return "bg-status-yellow text-grey-text-strong";
  }
  switch (status) {
    case RouteStatus.Scheduled:
      return "bg-status-yellow text-grey-text-strong";
    case RouteStatus.ActionRequiredByStudent:
    case RouteStatus.ActionRequiredByAdmin:
      return "bg-status-pink text-grey-text-strong";
    case RouteStatus.Requested:
      return "bg-[#432c30] text-white";
    case RouteStatus.EnRoute:
    case RouteStatus.Arrived:
    case RouteStatus.Pickedup:
      return "bg-status-yellow text-grey-text-strong";
    case RouteStatus.Completed:
      return "bg-[#70cd87] text-grey-text-strong";
    case RouteStatus.CancelledByStudent:
    case RouteStatus.CancelledByAdmin:
    case RouteStatus.Missing:
      return "bg-status-pink text-grey-text-strong";
    default:
      return "bg-[#e0e0e0] text-grey-text-strong";
  }
}

function getDriverStatusChipClasses(
  status: RideCardRoute["status"],
  delayed = false,
) {
  if (delayed) {
    return "bg-status-yellow text-grey-text-strong";
  }
  switch (status) {
    case RouteStatus.Completed:
      return "bg-[#70cd87] text-grey-text-strong";
    case RouteStatus.CancelledByStudent:
    case RouteStatus.CancelledByAdmin:
    case RouteStatus.Missing:
      return "bg-status-pink text-grey-text-strong";
    case RouteStatus.EnRoute:
    case RouteStatus.Arrived:
    case RouteStatus.Pickedup:
      return "bg-[#70cd87] text-grey-text-strong";
    case RouteStatus.Requested:
      return "bg-status-yellow text-grey-text-strong";
    case RouteStatus.Scheduled:
      return "bg-[#e4e4e4] text-grey-text-strong";
    default:
      return "bg-[#e4e4e4] text-grey-text-strong";
  }
}

export function RideCard({
  route,
  isDriverCard = false,
  href,
  onCancel,
  cancelling = false,
  onDelay,
  delaying = false,
  onDriverAction,
  onDriverDelayUpdated,
  driverActionBusy = false,
  noShowBusy = false,
}: RideCardProps) {
  const { width: windowWidth } = useWindowSize();
  const isMobileLayout = windowWidth <= 768;

  const delayMinutes = getTotalDelayMinutes(route);
  const pickupName = route.pickup.name;
  const dropoffName = route.dropoff.name;

  if (isDriverCard) {
    const studentName =
      `${route.student.preferredName || route.student.firstName} ${route.student.lastName}`.trim();

    return (
      <div
        className="flex min-h-114 w-full min-w-0 rounded-[0.8rem] border border-grey-off-state bg-solid-bg-base text-desktop-paragraph-2 tablet-down:min-h-auto tablet-down:flex-col"
        data-testid="ride-card"
      >
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-[3.2rem] p-[3.2rem] tablet-down:p-[2.4rem_1.6rem_1.6rem]">
          <div className="flex flex-col gap-[0.4rem]">
            {studentName && (
              <p className="m-0 font-heading text-desktop-heading-3 text-grey-text-strong">
                {studentName}
              </p>
            )}
            <div className="flex w-full flex-row items-start gap-0">
              <div className="flex max-w-[calc((100%-3.2rem)/2)] min-w-0 flex-col gap-[0.8rem]">
                <span className="font-paragraph text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap text-grey-stroke-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                  Pickup
                </span>
                <CardTime
                  iso={route.scheduledPickupTime}
                  delayMinutes={delayMinutes}
                />
                <span className="max-w-sm font-paragraph text-[1.8rem] leading-[2.4rem] font-normal wrap-anywhere text-grey-text-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                  {pickupName}
                </span>
              </div>
              <div
                className="mx-[1.6rem] mt-[5.4rem] h-[2px] flex-1 bg-grey-off-state tablet-down:mx-[0.8rem] tablet-down:mt-[4.4rem] tablet-down:min-w-[0.8rem]"
                aria-hidden
              />
              <div className="flex max-w-[calc((100%-3.2rem)/2)] min-w-0 flex-col items-end gap-[0.8rem] text-right">
                <span className="font-paragraph text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap text-grey-stroke-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                  Dropoff
                </span>
                <CardTime
                  iso={route.estimatedDropoffTime}
                  delayMinutes={delayMinutes}
                />
                <span className="max-w-sm font-paragraph text-[1.8rem] leading-[2.4rem] font-normal wrap-anywhere text-grey-text-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                  {dropoffName}
                </span>
              </div>
            </div>
          </div>
          <div className="flex flex-row flex-wrap items-center justify-between gap-[1.6rem]">
            <div className="flex w-auto flex-row flex-wrap items-center justify-start gap-4">
              <span
                className={`inline-flex items-center justify-center rounded-[9999px] px-[2.4rem] py-[0.8rem] font-paragraph text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap tablet-down:px-[1.6rem] tablet-down:py-[0.8rem] tablet-down:text-[1.6rem] tablet-down:leading-8 tablet-down:whitespace-normal ${
                  getDriverStatusChipClasses(
                    route.status,
                    isRouteDelayed(route),
                  ) ?? ""
                }`}
              >
                {routeDisplayLabel(route)}
              </span>
              {route.vehicle && route.vehicle.vehicleId && (
                <span className="inline-flex items-center justify-center rounded-[9999px] bg-map-location-fill px-[2.4rem] py-[0.8rem] font-paragraph text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap text-grey-text-strong tablet-down:px-[1.6rem] tablet-down:py-[0.8rem] tablet-down:text-[1.6rem] tablet-down:leading-8 tablet-down:whitespace-normal">
                  Assigned vehicle ID {route.vehicle.vehicleId}
                </span>
              )}
            </div>
            {href ? (
              <Link
                href={href}
                className="flex flex-row gap-2 font-paragraph text-mobile-paragraph-1 font-normal tracking-normal whitespace-nowrap text-brand-text tablet:text-desktop-paragraph-1"
              >
                View details
                <CaretRightIcon size={ICON_SIZES.control} aria-hidden="true" />
              </Link>
            ) : null}
          </div>
        </div>

        <div
          className="m-0 w-px shrink-0 self-stretch bg-[rgba(34,7,11,0.15)] tablet-down:mx-[1.6rem] tablet-down:h-px tablet-down:w-auto"
          aria-hidden
        />

        <div
          className="box-border flex w-120 max-w-full shrink-0 basis-120 flex-col items-stretch justify-center gap-[2.2rem]
            p-[3.2rem] [--color-brand-hover:#0f2452] [--color-brand-stroke-strong:#416ebc] [--color-brand-text:#183777]
            tablet-down:w-full tablet-down:basis-auto
            tablet-down:p-[1.6rem_1.6rem_2.4rem]"
        >
          {href ? (
            <Link
              href={`${href}?chat=1`}
              className="box-border flex min-h-20 w-full min-w-0 items-center justify-center gap-[0.8rem] rounded-[0.4rem] border-none bg-brand-text p-[1.2rem] text-center text-[1.8rem] leading-[2.4rem] font-semibold whitespace-normal text-white no-underline not-disabled:hover:bg-brand-accent focus-visible:[outline:2px_solid_var(--color-brand-accent)] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45 tablet-down:h-[4.4rem] tablet-down:text-[1.6rem] tablet-down:leading-8"
            >
              <ChatsCircleIcon size={ICON_SIZES.control} aria-hidden="true" />
              View chat
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="box-border flex min-h-20 w-full min-w-0 items-center justify-center gap-[0.8rem] rounded-[0.4rem] border-none bg-brand-text p-[1.2rem] text-center text-[1.8rem] leading-[2.4rem] font-semibold whitespace-normal text-white no-underline not-disabled:hover:bg-brand-accent focus-visible:[outline:2px_solid_var(--color-brand-accent)] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ChatsCircleIcon size={ICON_SIZES.control} aria-hidden="true" />
              View chat
            </button>
          )}
          <DriverDelayButton
            route={route}
            className="flex min-h-20 w-full min-w-0 items-center justify-center rounded-[0.4rem] border border-status-red-text py-[1.2rem] text-center font-paragraph text-[1.8rem] leading-[2.4rem] font-normal wrap-anywhere text-status-red-text not-disabled:cursor-pointer enabled:hover:bg-status-red-fill disabled:cursor-not-allowed disabled:cursor-not-allowed disabled:opacity-50 tablet-down:px-[1.6rem] tablet-down:py-[1.1rem] tablet-down:text-[1.6rem] tablet-down:leading-8 above-tablet:px-[1.6rem]"
            disabled={driverActionBusy || noShowBusy}
            onUpdated={onDriverDelayUpdated}
          />
          <DriverRideActions
            status={route.status}
            onAction={onDriverAction}
            busy={driverActionBusy}
            missingBusy={noShowBusy}
          />
        </div>
      </div>
    );
  }

  // Student card — Figma design

  const chatDisabledReason = studentDriverChatDisabledReason(route);
  const chatEligible = !chatDisabledReason;

  const chipClass = getStudentStatusChipClass(
    route.status,
    isRouteDelayed(route),
  );
  const canCancel = CANCELLABLE_STATUSES.has(route.status);

  return (
    <div
      className="flex min-h-[24.8rem] w-full min-w-0 rounded-[0.8rem] border border-grey-off-state bg-solid-bg-base text-desktop-paragraph-2 tablet-down:min-h-auto tablet-down:flex-col"
      data-testid="ride-card"
    >
      {/* Left section */}
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-[3.2rem] p-[3.2rem] tablet-down:p-[2.4rem_1.6rem_1.6rem]">
        {isMobileLayout ? (
          <div className="flex w-full flex-col gap-[0.8rem]">
            <div className="flex w-full items-center justify-between">
              <span className="font-paragraph text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap text-grey-stroke-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                Pickup
              </span>
              <span className="font-paragraph text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap text-grey-stroke-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                Dropoff
              </span>
            </div>
            <div className="flex w-full items-center gap-[0.8rem]">
              <CardTime
                iso={route.scheduledPickupTime}
                delayMinutes={delayMinutes}
              />
              <div
                className="h-[2px] flex-1 self-center bg-grey-off-state"
                aria-hidden
              />
              <CardTime
                iso={route.estimatedDropoffTime}
                delayMinutes={delayMinutes}
              />
            </div>
            <div
              className="flex w-full items-center justify-between tablet-down:items-start
                tablet-down:gap-[1.6rem] tablet-down:*:last:text-right"
            >
              <span className="min-w-0 font-paragraph text-[1.8rem] leading-[2.4rem] font-normal wrap-anywhere text-grey-text-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                {pickupName}
              </span>
              <span className="min-w-0 font-paragraph text-[1.8rem] leading-[2.4rem] font-normal wrap-anywhere text-grey-text-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                {dropoffName}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex w-full flex-row items-start gap-0">
            <div className="flex max-w-[calc((100%-3.2rem)/2)] min-w-0 flex-col gap-[0.8rem]">
              <span className="font-paragraph text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap text-grey-stroke-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                Pickup
              </span>
              <CardTime
                iso={route.scheduledPickupTime}
                delayMinutes={delayMinutes}
              />
              <span className="max-w-sm font-paragraph text-[1.8rem] leading-[2.4rem] font-normal wrap-anywhere text-grey-text-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                {pickupName}
              </span>
            </div>
            <div
              className="mx-[1.6rem] mt-[5.4rem] h-[2px] flex-1 bg-grey-off-state"
              aria-hidden
            />
            <div className="flex max-w-[calc((100%-3.2rem)/2)] min-w-0 flex-col items-end gap-[0.8rem] text-right">
              <span className="font-paragraph text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap text-grey-stroke-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                Dropoff
              </span>
              <CardTime
                iso={route.estimatedDropoffTime}
                delayMinutes={delayMinutes}
              />
              <span className="max-w-sm font-paragraph text-[1.8rem] leading-[2.4rem] font-normal wrap-anywhere text-grey-text-strong tablet-down:text-[1.6rem] tablet-down:leading-8">
                {dropoffName}
              </span>
            </div>
          </div>
        )}

        <div className="flex w-full items-center justify-between tablet-down:flex-wrap tablet-down:gap-[0.8rem]">
          <span
            className={`inline-flex items-center justify-center rounded-[9999px] px-[2.4rem] py-[0.8rem] font-paragraph
                text-[1.8rem] leading-[2.4rem] font-normal whitespace-nowrap tablet-down:max-w-full tablet-down:min-w-0
                tablet-down:text-center tablet-down:text-[1.6rem] tablet-down:leading-8 tablet-down:wrap-anywhere
                tablet-down:whitespace-normal ${chipClass ?? ""}`}
          >
            {routeDisplayLabel(route)}
          </span>
          {href ? (
            <Link
              href={href}
              className="inline-flex min-w-0 items-center justify-center gap-[0.4rem] rounded-[0.4rem] border-none
                p-[0.8rem_0_0.8rem_1.2rem] text-center font-paragraph text-[1.8rem] leading-[2.4rem] font-semibold
                whitespace-nowrap text-brand-text no-underline hover:bg-brand-fill tablet-down:text-[1.6rem]
                tablet-down:leading-8"
            >
              View details
              <CaretRightIcon
                size={ICON_SIZES.control}
                className="inline-flex"
                aria-hidden="true"
              />
            </Link>
          ) : null}
        </div>
      </div>

      {/* Vertical divider */}
      <div
        className="w-px shrink-0 self-stretch bg-grey-stroke-weak tablet-down:mx-[1.6rem]
          tablet-down:my-0 tablet-down:h-px tablet-down:w-auto
          tablet-down:bg-grey-off-state"
        aria-hidden
      />

      {/* Right section — action buttons */}
      <div
        className="flex w-[23.6rem] max-w-full shrink-0 basis-[23.6rem] flex-col
          justify-center gap-[2.2rem] px-[3.2rem] py-[2.4rem] tablet-down:w-full
          tablet-down:basis-auto
          tablet-down:gap-[1.2rem] tablet-down:p-[1.6rem_1.6rem_2.4rem]"
      >
        {chatEligible && href ? (
          <Link
            href={`${href}?chat=1`}
            className={`${studentAction} gap-[0.8rem] bg-brand-text font-semibold text-white no-underline not-disabled:hover:bg-brand-accent disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <ChatsCircleIcon size={ICON_SIZES.control} aria-hidden="true" />
            View chat
          </Link>
        ) : (
          <button
            type="button"
            className={`${studentAction} gap-[0.8rem] bg-brand-text font-semibold text-white not-disabled:hover:bg-brand-accent disabled:cursor-not-allowed disabled:opacity-45`}
            disabled
            title={chatDisabledReason}
          >
            <ChatsCircleIcon size={ICON_SIZES.control} aria-hidden="true" />
            View chat
          </button>
        )}
        {isRideChatOpen(route.status) && (
          <div className="flex w-full flex-col gap-[2.2rem] tablet-down:gap-[1.2rem]">
            {canStudentEditRide(route) ? (
              <Link
                href={`/rides/${route.id}/edit`}
                className={`${studentAction} border border-brand-text font-semibold text-brand-text hover:bg-brand-fill`}
              >
                Edit ride
              </Link>
            ) : (
              <button
                type="button"
                disabled
                className={`${studentAction} border border-grey-stroke-weak font-semibold text-grey-off-state`}
                title={studentEditDisabledReason(route)}
              >
                Edit ride
              </button>
            )}
            {route.status === RouteStatus.ActionRequiredByStudent && (
              <Link
                href={`/rides/${route.id}/review`}
                className={`${studentAction} border border-brand-text font-semibold text-brand-text hover:bg-brand-fill`}
              >
                Review changes
              </Link>
            )}
            {(route.status === RouteStatus.Scheduled ||
              route.status === RouteStatus.EnRoute) &&
              onDelay && (
                <button
                  type="button"
                  className={`${studentAction} border border-status-red-text font-normal text-status-red-text enabled:hover:bg-status-red-fill disabled:cursor-not-allowed disabled:opacity-50`}
                  onClick={() => onDelay(route.id)}
                  disabled={delaying || cancelling}
                >
                  {delaying ? "Delaying…" : "Delay ride"}
                </button>
              )}
            {canCancel && onCancel && (
              <button
                type="button"
                className={`${studentAction} border border-status-red-text font-normal text-status-red-text enabled:hover:bg-status-red-fill disabled:cursor-not-allowed disabled:opacity-50`}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  onCancel(route.id);
                }}
                disabled={cancelling || delaying}
              >
                {cancelling ? "Cancelling…" : "Cancel ride"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const studentAction = `flex min-h-20 w-full min-w-0 items-center justify-center rounded-[0.4rem] py-[1.2rem] text-center font-paragraph text-[1.8rem] leading-[2.4rem] wrap-anywhere disabled:cursor-not-allowed not-disabled:cursor-pointer tablet-down:px-[1.6rem] tablet-down:py-[1.1rem] tablet-down:text-[1.6rem] tablet-down:leading-8 above-tablet:px-[1.2rem] above-tablet:whitespace-nowrap`;
