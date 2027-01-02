"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import { XIcon } from "@phosphor-icons/react";
import React from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";

type ConfirmActionModalProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void | Promise<void>;
  /** Modal heading, e.g. "Cancel this ride?" */
  title: string;
  /** Body copy explaining what the action does. */
  description?: React.ReactNode;
  /** Optional children to render below the description, e.g. a form for additional input. */
  children?: React.ReactNode;
  leadingAction?: React.ReactNode;
  /** Label for the destructive confirm button, e.g. "Cancel ride". */
  confirmLabel: string;
  /** Label shown on the confirm button while the request is in flight. */
  confirmingLabel?: string;
  /** Label for the dismiss button. */
  cancelLabel?: string;
  /** If true, the cancel button will be hidden. The X still works to close the modal. */
  hideCancelButton?: boolean;
  /** True while the confirmed request is running — disables the buttons and
   *  prevents the modal from being dismissed. */
  confirming?: boolean;
  /** Confirm button color: "destructive" (red, default) or "primary" (navy)
   *  for non-destructive confirmations. */
  variant?: "destructive" | "primary";
  /** Disable confirm without the in-flight state, e.g. until input is valid. */
  confirmDisabled?: boolean;
  error?: string | null;
};

/**
 * Confirmation dialog for destructive or hard-to-reverse admin actions
 * (ride cancellation, user/vehicle/location archiving). Built on Modal
 * with the standard palette: navy dismiss button, red confirm button.
 */
export default function ConfirmActionModal({
  open,
  onOpenChange,
  onConfirm,
  title,
  description,
  children,
  leadingAction,
  confirmLabel,
  confirmingLabel,
  cancelLabel = "Nevermind",
  hideCancelButton = false,
  confirming = false,
  variant = "destructive",
  confirmDisabled = false,
  error,
}: ConfirmActionModalProps) {
  // While the request is in flight, don't let the modal be dismissed
  // (Escape, outside click, or the close button).
  const setOpen = (value: React.SetStateAction<boolean>) => {
    const next = typeof value === "function" ? value(open) : value;
    if (confirming && !next) return;
    onOpenChange(next);
  };

  return (
    <Modal
      size="medium"
      modal
      openState={{ open, setOpen }}
      trigger={
        <button type="button" aria-hidden tabIndex={-1} className="hidden" />
      }
      contentProps={{
        className:
          "w-240! py-[4.8rem]! px-[2.88rem]! rounded-[0.8rem]! gap-8! shadow-[0_0.72rem_3.012rem_-0.24rem_rgba(0,0,0,0.16)]!",
      }}
      closeButton={<XIcon size={ICON_SIZES.control} aria-hidden="true" />}
      title={
        <h3 className="text-[3.2rem] leading-16 text-grey-text-strong">
          {title}
        </h3>
      }
    >
      <div className="flex flex-col gap-[4.8rem]">
        {description && (
          <p className="m-0 font-paragraph text-mobile-paragraph-1 text-grey-text-weak desktop:text-desktop-paragraph-1">
            {description}
          </p>
        )}
        {children && (
          <div className="flex flex-col gap-[1.6rem]">{children}</div>
        )}
        {error && (
          <p role="alert" className="m-0 text-status-red-text">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-[1.6rem]">
          {leadingAction && <div className="mr-auto">{leadingAction}</div>}
          {!hideCancelButton && (
            <Button
              variant="secondary"
              size="large"
              disabled={confirming}
              onClick={() => setOpen(false)}
              className="font-semibold"
            >
              {cancelLabel}
            </Button>
          )}
          <Button
            variant="primary"
            size="large"
            disabled={confirming || confirmDisabled}
            onClick={() => void onConfirm()}
            className={
              variant === "destructive"
                ? "font-semibold [--color-brand-hover:var(--color-status-red-stroke-strong)] [--color-brand-text:var(--color-status-red-text)]"
                : "font-semibold"
            }
          >
            {confirming ? (confirmingLabel ?? confirmLabel) : confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
