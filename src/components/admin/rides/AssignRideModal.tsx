"use client";

import { toast } from "react-toast";
import { apiRequest, apiRequestJson } from "@/lib/apiClient";
import { ICON_SIZES } from "@/styles/iconSizes";
import { XIcon } from "@phosphor-icons/react";
import { RouteStatus } from "@db/generated/enums";
import React, { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Dropdown from "@/components/ui/Dropdown";
import { formatEstDate, formatEstTime } from "@/utils/dateEst";
import type { RouteEntry } from "@/types/admin";
import { shiftLabel } from "@/utils/shiftLabels";
import type { AvailableShiftsResponse } from "@/types/api";

/** Schedules a requested ride or updates an existing assignment. */
export default function AssignRideModal({
  route,
  onClose,
  onAssigned,
}: {
  route: RouteEntry;
  onClose: () => void;
  onAssigned: (routeId: string) => void;
}) {
  const [shiftId, setShiftId] = useState(route.shiftId ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [availability, setAvailability] = useState<{
    routeId: string;
    shifts: AvailableShiftsResponse["shifts"];
    error: string | null;
  }>({ routeId: "", shifts: [], error: null });

  useEffect(() => {
    const controller = new AbortController();
    apiRequestJson<AvailableShiftsResponse>(
      `/api/routes/${route.id}/available-shifts`,
      {
        signal: controller.signal,
      },
    )
      .then(({ shifts }) => {
        if (controller.signal.aborted) return;
        setAvailability({
          routeId: route.id,
          shifts,
          error: null,
        });
        if (
          route.shiftId &&
          !shifts.some((shift) => shift.id === route.shiftId)
        ) {
          setShiftId("");
        }
      })
      .catch((availabilityIssue: unknown) => {
        if (controller.signal.aborted) return;
        const message =
          availabilityIssue instanceof Error
            ? availabilityIssue.message
            : "Unable to check shift availability.";
        toast.error(message);
        setAvailability({ routeId: route.id, shifts: [], error: message });
      });
    return () => controller.abort();
  }, [route.id, route.shiftId]);

  const availabilityReady = availability.routeId === route.id;
  const checkingAvailability = !availabilityReady;
  const availabilityError = availabilityReady ? availability.error : null;

  const availableShifts = availabilityReady ? availability.shifts : [];
  const selectedShift = availableShifts.find(
    (candidate) => candidate.id === shiftId,
  );

  const pickupAt = new Date(route.scheduledPickupTime);

  const handleConfirm = async () => {
    if (!selectedShift) return;

    setSaveError(null);
    setSubmitting(true);

    try {
      await apiRequest("/api/routes/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeId: route.id,
          shiftId: selectedShift.id,
        }),
      });
      toast.success("Ride assigned.");
      onAssigned(route.id);
    } catch (e) {
      const message = e instanceof Error ? e.message : "Assignment failed.";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      size="medium"
      modal
      openState={{
        open: true,
        setOpen: (value) => {
          const next = typeof value === "function" ? value(true) : value;
          if (!next && !submitting) onClose();
        },
      }}
      trigger={
        <button type="button" aria-hidden tabIndex={-1} className="hidden" />
      }
      contentProps={{
        className: "w-208! py-16! px-[2.88rem]! rounded-[0.8rem]! gap-8!",
      }}
      closeButton={<XIcon size={ICON_SIZES.control} aria-hidden="true" />}
      title={
        <h3 className="text-[3.2rem] leading-16 text-grey-text-strong">
          {route.status === RouteStatus.Requested
            ? "Schedule ride"
            : "Edit shift"}
        </h3>
      }
    >
      <div className="flex flex-col gap-8">
        <p className="m-0 text-desktop-paragraph-2 text-grey-text-weak">
          {route.student.firstName} {route.student.lastName} ·{" "}
          {formatEstDate(pickupAt)} at {formatEstTime(pickupAt)}
          <br />
          {route.pickup?.name} → {route.dropoff?.name}
        </p>

        <Dropdown
          name={`assign-shift-${route.id}`}
          label="Choose a shift"
          options={availableShifts.map((candidate) => candidate.id)}
          renderOption={(id) => {
            const candidate = availableShifts.find(
              (candidate) => candidate.id === id,
            );

            return candidate ? shiftLabel(candidate) : null;
          }}
          placeholder={
            checkingAvailability
              ? "Checking availability..."
              : availableShifts.length
                ? "Select..."
                : "No shifts available"
          }
          disabled={
            checkingAvailability ||
            Boolean(availabilityError) ||
            availableShifts.length === 0
          }
          value={shiftId}
          onSelectionChange={(selection) =>
            setShiftId(typeof selection === "string" ? selection : selection[0])
          }
        />
        {availabilityError && (
          <p className={styles.error} role="alert">
            {availabilityError}
          </p>
        )}
        {saveError && (
          <p className={styles.error} role="alert">
            {saveError}
          </p>
        )}

        <div className="mt-[1.6rem] flex flex-wrap justify-end gap-[1.6rem]">
          <Button
            variant="secondary"
            size="large"
            disabled={submitting}
            onClick={onClose}
            className="font-semibold"
          >
            Nevermind
          </Button>
          <Button
            variant="primary"
            size="large"
            disabled={submitting || !selectedShift}
            onClick={() => void handleConfirm()}
            className="font-semibold"
          >
            {submitting ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const styles = {
  error: "m-0 text-status-red-text text-(length:--text-mobile-paragraph-2)",
};
