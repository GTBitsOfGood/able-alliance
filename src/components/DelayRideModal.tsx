"use client";

import { useState } from "react";
import ConfirmActionModal from "@/components/ui/ConfirmActionModal";
import {
  STUDENT_MAX_DELAY_MINUTES,
  STUDENT_DELAY_MINUTE_INCREMENT,
  DRIVER_MAX_DELAY_MINUTES,
  DRIVER_DELAY_MINUTE_INCREMENT,
} from "@/constants/ridePolicy";
import { UserType } from "@db/generated/enums";

type DelayRideModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the chosen delay in whole minutes. */
  onConfirm: (minutes: number) => void | Promise<void>;
  /** True while the delay request is running. */
  confirming?: boolean;
  /** Error message to display if the delay request fails. */
  delayActionError?: string;
  /** Combined student and driver delay already applied to the ride. */
  currentDelayMinutes: number;
  onCancelRide?: () => void;
  role?: typeof UserType.Student | typeof UserType.Driver;
};

/**
 * Lets a participant report a delay within their role’s increment and limit.
 */
export default function DelayRideModal({
  open,
  onOpenChange,
  onConfirm,
  confirming = false,
  delayActionError,
  currentDelayMinutes,
  onCancelRide,
  role = UserType.Student,
}: DelayRideModalProps) {
  const increment =
    role === UserType.Driver
      ? DRIVER_DELAY_MINUTE_INCREMENT
      : STUDENT_DELAY_MINUTE_INCREMENT;
  const maxMinutes =
    role === UserType.Driver
      ? DRIVER_MAX_DELAY_MINUTES
      : STUDENT_MAX_DELAY_MINUTES;
  const [delayInput, setDelayInput] = useState(String(increment));
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setDelayInput(String(increment));
    }
  }

  const remainingMinutes = Math.max(
    0,
    Math.floor((maxMinutes - currentDelayMinutes) / increment) * increment,
  );
  const enteredMinutes = Number(delayInput);
  const minutes =
    Number.isInteger(enteredMinutes) &&
    enteredMinutes >= increment &&
    enteredMinutes % increment === 0 &&
    enteredMinutes <= remainingMinutes
      ? enteredMinutes
      : null;
  const inputDisabled = confirming || remainingMinutes === 0;
  const stepButtonClass = `text-mobile-paragraph-1 font-paragraph desktop:text-desktop-paragraph-1 h-[4.8rem] shrink-0 rounded-[0.4rem] border border-grey-stroke-weak bg-grey-fill-weak
      text-grey-text-strong transition-colors enabled:cursor-pointer enabled:hover:border-brand-stroke-strong
      enabled:hover:bg-brand-fill enabled:hover:text-brand-text disabled:cursor-not-allowed disabled:opacity-45`;

  const adjustMinutes = (direction: number) => {
    const nextMinutes = (minutes ?? 0) + direction * increment;
    setDelayInput(
      String(Math.min(remainingMinutes, Math.max(increment, nextMinutes))),
    );
  };

  return (
    <ConfirmActionModal
      open={open}
      onOpenChange={onOpenChange}
      onConfirm={async () => {
        if (minutes === null) return;
        await onConfirm(minutes);
      }}
      variant="primary"
      title="Delay Ride?"
      description={
        <>
          {remainingMinutes === 0
            ? `The combined delay leaves no room for another ${increment}-minute delay within your ${maxMinutes}-minute limit.`
            : currentDelayMinutes > 0
              ? `You can add up to ${remainingMinutes} more ${remainingMinutes === 1 ? "minute" : "minutes"} to the combined delay.`
              : `Delay your ride by up to ${maxMinutes} minutes.`}{" "}
          {role === UserType.Student && (
            <>
              If you need longer,{" "}
              <button
                type="button"
                className="text-brand-text underline underline-offset-2 transition-colors enabled:cursor-pointer
                            enabled:hover:text-status-red-text enabled:hover:decoration-2 disabled:cursor-not-allowed
                            disabled:opacity-45"
                disabled={confirming}
                onClick={onCancelRide}
              >
                cancel your ride
              </button>
              .
            </>
          )}
        </>
      }
      confirmLabel="Confirm Delay"
      confirmingLabel="Delaying…"
      cancelLabel="Nevermind"
      confirming={confirming}
      confirmDisabled={minutes === null}
    >
      <div
        role="group"
        aria-label="Delay by"
        className="flex items-center justify-center gap-[0.8rem]"
      >
        <button
          type="button"
          aria-label={`Decrease delay by ${increment} ${increment === 1 ? "minute" : "minutes"}`}
          disabled={inputDisabled || (minutes !== null && minutes <= increment)}
          className={stepButtonClass}
          onClick={() => adjustMinutes(-1)}
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={increment}
          max={remainingMinutes || increment}
          step={increment}
          aria-label="Delay in minutes"
          aria-invalid={
            delayInput !== "" && minutes === null && remainingMinutes > 0
          }
          aria-describedby="delay-ride-minutes-hint"
          disabled={inputDisabled}
          value={remainingMinutes === 0 ? "" : delayInput}
          onChange={(event) => setDelayInput(event.target.value)}
          className="h-[4.8rem] w-[7.2rem] [appearance:textfield] rounded-[0.4rem] border border-grey-stroke-weak bg-grey-fill-weak
            text-center font-paragraph text-mobile-paragraph-1 text-grey-text-strong outline-none focus:border-brand-stroke-strong disabled:cursor-not-allowed
            disabled:opacity-45 desktop:text-desktop-paragraph-1 [&::-webkit-inner-spin-button]:appearance-none
            [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label={`Increase delay by ${increment} ${increment === 1 ? "minute" : "minutes"}`}
          disabled={
            inputDisabled || (minutes !== null && minutes >= remainingMinutes)
          }
          className={stepButtonClass}
          onClick={() => adjustMinutes(1)}
        >
          +
        </button>
        <span className="font-paragraph text-mobile-paragraph-1 text-grey-text-strong desktop:text-desktop-paragraph-1">
          minutes
        </span>
      </div>
      <div className="font-paragraph text-mobile-paragraph-1 text-status-red-text desktop:text-desktop-paragraph-1">
        <p id="delay-ride-minutes-hint">
          {delayInput !== "" && minutes === null && remainingMinutes > 0
            ? `Enter ${increment}-minute increments up to ${remainingMinutes}.`
            : null}
        </p>
        {delayActionError && (
          <span role="alert" aria-live="polite">
            {delayActionError}
          </span>
        )}
      </div>
    </ConfirmActionModal>
  );
}
