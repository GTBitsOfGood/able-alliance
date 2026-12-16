"use client";

import React, { useState } from "react";
import ConfirmActionModal from "@/components/ConfirmActionModal/ConfirmActionModal";
import { DELAY_MINUTE_INCREMENT, MAX_DELAY_MINUTES } from "@/utils/consts";

type DelayRideModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called with the chosen delay in whole minutes. */
  onConfirm: (minutes: number) => void | Promise<void>;
  /** True while the delay request is running. */
  confirming?: boolean;
  /** Error message to display if the delay request fails. */
  delayActionError?: string;
  currentDelayMinutes: number;
  onCancelRide: () => void;
};

/**
 * Lets a student report a delay in one-minute increments up to the limit.
 */
export default function DelayRideModal({
  open,
  onOpenChange,
  onConfirm,
  confirming = false,
  delayActionError,
  currentDelayMinutes,
  onCancelRide,
}: DelayRideModalProps) {
  const [delayInput, setDelayInput] = useState(String(DELAY_MINUTE_INCREMENT));
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setDelayInput(String(DELAY_MINUTE_INCREMENT));
    }
  }

  const remainingMinutes = Math.max(0, MAX_DELAY_MINUTES - currentDelayMinutes);
  const enteredMinutes = Number(delayInput);
  const minutes =
    Number.isInteger(enteredMinutes) &&
    enteredMinutes >= DELAY_MINUTE_INCREMENT &&
    enteredMinutes <= remainingMinutes
      ? enteredMinutes
      : null;
  const inputDisabled = confirming || remainingMinutes === 0;
  const stepButtonClass =
    "h-[4.8rem] w-[4.8rem] shrink-0 rounded-[0.4rem] border border-grey-stroke-weak bg-grey-fill-weak text-paragraph-1 text-grey-text-strong transition-colors enabled:cursor-pointer enabled:hover:border-brand-stroke-strong enabled:hover:bg-brand-fill enabled:hover:text-brand-text disabled:cursor-not-allowed disabled:opacity-45";

  const adjustMinutes = (direction: number) => {
    const nextMinutes = (minutes ?? 0) + direction * DELAY_MINUTE_INCREMENT;
    setDelayInput(
      String(
        Math.min(
          remainingMinutes,
          Math.max(DELAY_MINUTE_INCREMENT, nextMinutes),
        ),
      ),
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
            ? `You've reached the ${MAX_DELAY_MINUTES}-minute delay limit.`
            : currentDelayMinutes > 0
              ? `You can add up to ${remainingMinutes} more ${remainingMinutes === 1 ? "minute" : "minutes"} to your delay.`
              : `Delay your ride by up to ${MAX_DELAY_MINUTES} minutes.`}{" "}
          If you need longer,{" "}
          <button
            type="button"
            className="text-brand-text underline underline-offset-2 transition-colors enabled:cursor-pointer enabled:hover:text-status-red-text enabled:hover:decoration-2 disabled:cursor-not-allowed disabled:opacity-45"
            disabled={confirming}
            onClick={onCancelRide}
          >
            cancel your ride
          </button>
          .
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
          aria-label="Decrease delay by one minute"
          disabled={
            inputDisabled ||
            (minutes !== null && minutes <= DELAY_MINUTE_INCREMENT)
          }
          className={stepButtonClass}
          onClick={() => adjustMinutes(-1)}
        >
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={DELAY_MINUTE_INCREMENT}
          max={remainingMinutes || DELAY_MINUTE_INCREMENT}
          step={DELAY_MINUTE_INCREMENT}
          aria-label="Delay in minutes"
          aria-invalid={
            delayInput !== "" && minutes === null && remainingMinutes > 0
          }
          aria-describedby="delay-ride-minutes-hint"
          disabled={inputDisabled}
          value={remainingMinutes === 0 ? "" : delayInput}
          onChange={(event) => setDelayInput(event.target.value)}
          className="h-[4.8rem] w-[7.2rem] rounded-[0.4rem] border border-grey-stroke-weak bg-grey-fill-weak text-center text-paragraph-1 text-grey-text-strong outline-none focus:border-brand-stroke-strong disabled:cursor-not-allowed disabled:opacity-45 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label="Increase delay by one minute"
          disabled={
            inputDisabled || (minutes !== null && minutes >= remainingMinutes)
          }
          className={stepButtonClass}
          onClick={() => adjustMinutes(1)}
        >
          +
        </button>
        <span className="text-paragraph-1 text-grey-text-strong">minutes</span>
      </div>
      <div className="text-paragraph-1 text-status-red-text">
        <p id="delay-ride-minutes-hint">
          {delayInput !== "" && minutes === null && remainingMinutes > 0
            ? `Enter a whole number from 1 to ${remainingMinutes}.`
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
