"use client";

import { shiftVehicleLabel } from "@/utils/shiftLabels";

import { ICON_SIZES } from "@/styles/iconSizes";
import Link from "next/link";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactElement,
} from "react";
import { Popover } from "radix-ui";
import { XIcon } from "@phosphor-icons/react";
import { RouteStatus } from "@db/generated/enums";
import { ScheduleRideKind, type ScheduleRide } from "@/types/autoSchedule";
import { RideReviewAction } from "@/types/api";
import { formatMinutes, formatMinuteRange } from "@/utils/rideTiming";
import ReviewValue from "@/components/ReviewValue";
import RideStatusChip from "@/components/admin/rides/RideStatusChip";
import ScheduleStatusChip from "./ScheduleStatusChip";

enum PreviewMode {
  Hover = "hover",
  Pinned = "pinned",
}

export const ScheduleReviewContext = createContext<{
  disabled: boolean;
  requestReview: (ride: ScheduleRide, action: RideReviewAction) => void;
  undoTime: (id: string) => void;
} | null>(null);

interface ScheduleRidePreviewProps {
  ride: ScheduleRide;
  children: ReactElement;
  side?: "top" | "bottom";
  onViewAssignment?: () => void;
}

const dropoffTime = (time: number | null) =>
  time === null ? "No estimate" : formatMinutes(time);

export default function ScheduleRidePreview({
  ride,
  children,
  side = "top",
  onViewAssignment,
}: ScheduleRidePreviewProps) {
  const [mode, setMode] = useState<PreviewMode | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function close() {
    window.clearTimeout(timer.current);
    setMode(null);
  }

  function leave() {
    window.clearTimeout(timer.current);
    if (mode === PreviewMode.Hover)
      timer.current = window.setTimeout(close, 180);
  }

  const requested = ride.changeRequest?.requested;
  const windowLabel = formatMinuteRange(
    ride.tripWindowStart,
    ride.tripWindowEnd,
  );
  const review = useContext(ScheduleReviewContext);
  const proposed = requested ?? ride;

  return (
    <Popover.Root
      open={!!mode}
      onOpenChange={(open) => (open ? setMode(PreviewMode.Pinned) : close())}
    >
      <Popover.Trigger
        asChild
        onPointerEnter={(event) => {
          window.clearTimeout(timer.current);
          if (!mode && event.pointerType === "mouse" && !event.buttons)
            timer.current = window.setTimeout(
              () => setMode(PreviewMode.Hover),
              180,
            );
        }}
        onPointerLeave={leave}
        onFocus={(event) => {
          if (event.currentTarget.matches(":focus-visible")) {
            window.clearTimeout(timer.current);
            setMode(PreviewMode.Hover);
          }
        }}
        onClick={(event) => {
          window.clearTimeout(timer.current);
          if (mode === PreviewMode.Hover && !event.defaultPrevented) {
            event.preventDefault();
            setMode(PreviewMode.Pinned);
            content.current?.focus({ preventScroll: true });
          }
        }}
        onPointerDown={() => window.clearTimeout(timer.current)}
        onPointerMove={(event) => {
          if (event.buttons && mode) close();
        }}
      >
        {children}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          ref={content}
          className="z-50 max-h-(--radix-popover-content-available-height) w-[min(38rem,100vw-2.4rem)] overflow-auto
            rounded-[0.8rem] border border-grey-stroke-weak bg-solid-bg-base p-8 font-paragraph text-mobile-paragraph-2
            font-normal wrap-anywhere text-grey-text-strong shadow-(--shadow-popover)"
          side={side}
          sideOffset={8}
          collisionPadding={12}
          aria-label={`Ride for ${ride.studentName}`}
          tabIndex={-1}
          onOpenAutoFocus={(event) => {
            if (mode === PreviewMode.Hover) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onPointerEnter={() => window.clearTimeout(timer.current)}
          onPointerLeave={leave}
        >
          <div className="mb-[0.6rem] flex items-center justify-between gap-4">
            <h4 className="font-heading text-desktop-heading-4 font-bold">
              {ride.studentName}
            </h4>
            <Popover.Close
              className="cursor-pointer p-[0.4rem] text-grey-text-weak"
              aria-label="Close ride preview"
            >
              <XIcon size={ICON_SIZES.control} aria-hidden="true" />
            </Popover.Close>
          </div>
          {ride.changeRequest ? (
            <RideStatusChip status={ride.changeRequest.status} />
          ) : (
            <ScheduleStatusChip kind={ride.kind} />
          )}
          <div className="mx-0 my-[1.6rem] grid grid-cols-2 gap-[0.4rem_1.6rem]">
            <div className="flex flex-col gap-[0.2rem] last:text-right">
              <small className="text-desktop-small text-grey-text-weak">
                Pickup
              </small>
              <ReviewValue
                compact
                time
                label="pickup time"
                original={formatMinutes(ride.start)}
                proposed={formatMinutes(proposed.start)}
              />
              <ReviewValue
                compact
                label="pickup location"
                original={ride.pickupName}
                proposed={proposed.pickupName}
              />
            </div>
            <div className="flex flex-col gap-[0.2rem] last:text-right">
              <small className="text-desktop-small text-grey-text-weak">
                Est. drop-off
              </small>
              <ReviewValue
                compact
                time
                label="drop-off time"
                original={dropoffTime(ride.estimatedDropoff)}
                proposed={dropoffTime(proposed.estimatedDropoff)}
              />
              <ReviewValue
                compact
                label="drop-off location"
                original={ride.dropoffName}
                proposed={proposed.dropoffName}
              />
            </div>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-[0.6rem_1.6rem] border-t border-t-grey-stroke-weak pt-[1.2rem]">
            <dt className="text-grey-text-weak">Trip window</dt>
            <dd className={detail}>
              <ReviewValue
                compact
                label="trip window"
                original={windowLabel}
                proposed={formatMinuteRange(
                  proposed.tripWindowStart,
                  proposed.tripWindowEnd,
                )}
              />
            </dd>
            {(ride.end !== ride.estimatedDropoff ||
              proposed.end !== proposed.estimatedDropoff) && (
              <>
                <dt className="text-grey-text-weak">Reserved until</dt>
                <dd className={detail}>
                  <ReviewValue
                    compact
                    label="reserved until"
                    original={formatMinutes(ride.end)}
                    proposed={formatMinutes(proposed.end)}
                  />
                </dd>
              </>
            )}
            <dt className="text-grey-text-weak">Driver</dt>
            <dd className={detail}>
              {ride.kind === ScheduleRideKind.Unassigned
                ? "Unassigned"
                : ride.driverName}
            </dd>
            {ride.shift && (
              <>
                <dt className="text-grey-text-weak">Vehicle</dt>
                <dd className={detail}>
                  {shiftVehicleLabel(ride.shift.vehicle)}
                </dd>
              </>
            )}
            {ride.accommodations.length > 0 && (
              <>
                <dt className="text-grey-text-weak">Accommodations</dt>
                <dd className={detail}>{ride.accommodations.join(", ")}</dd>
              </>
            )}
          </dl>
          {ride.needsReview && ride.reason && (
            <p className="text-status-red-text">{ride.reason}</p>
          )}
          {ride.changeRequest?.status ===
          RouteStatus.ActionRequiredByStudent ? (
            ride.changeRequest.local && review ? (
              <button
                className={`cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50 ${fullWidth}`}
                onClick={() => {
                  close();
                  review.undoTime(ride.id);
                }}
              >
                Undo request
              </button>
            ) : (
              <p className="m-0 text-mobile-paragraph-2 text-grey-text-weak">
                Waiting for the student to review these changes.
              </p>
            )
          ) : requested && ride.changeRequest?.id && review ? (
            <div className="mt-[1.6rem] grid grid-cols-2 gap-[1.2rem]">
              <button
                disabled={review.disabled}
                className={`cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50 ${action}`}
                onClick={() => {
                  close();
                  review.requestReview(ride, RideReviewAction.DeclineKeep);
                }}
              >
                Deny
              </button>
              <button
                disabled={review.disabled}
                className={`cursor-pointer rounded-[0.4rem] border border-brand-text bg-brand-text px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-solid-bg-base enabled:hover:bg-brand-pressed disabled:cursor-not-allowed disabled:opacity-50 ${action}`}
                onClick={() => {
                  close();
                  review.requestReview(ride, RideReviewAction.Accept);
                }}
              >
                Accept
              </button>
              <button
                disabled={review.disabled}
                className={`cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50 ${action} border-current! text-status-red-text!`}
                onClick={() => {
                  close();
                  review.requestReview(ride, RideReviewAction.Decline);
                }}
              >
                Deny &amp; Cancel
              </button>
              <Link
                prefetch={false}
                className={`cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50 ${action}`}
                href={`/rides/${ride.id}/edit`}
                onClick={close}
              >
                Propose Change
              </Link>
            </div>
          ) : ride.changeRequest ? (
            <Link
              prefetch={false}
              className={`cursor-pointer rounded-[0.4rem] border border-brand-text bg-brand-text px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-solid-bg-base enabled:hover:bg-brand-pressed disabled:cursor-not-allowed disabled:opacity-50 ${fullWidth}`}
              href={`/rides/${ride.id}${requested ? "/review" : ""}`}
            >
              {requested ? "Review changes" : "View ride"}
            </Link>
          ) : (
            <Popover.Close
              className={`cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50 ${fullWidth}`}
              onClick={onViewAssignment}
            >
              View assignment
            </Popover.Close>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

const detail = "flex flex-col gap-[0.2rem] text-right";
const action = "flex items-center justify-center text-center";
const fullWidth = "mt-[1.6rem] block w-full text-center";
