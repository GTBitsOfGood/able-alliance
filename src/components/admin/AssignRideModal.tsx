"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { XIcon } from "@phosphor-icons/react";

import { getTotalDelayMinutes } from "@/utils/rideDelay";

import { RouteStatus } from "@db/generated/enums";

import React, { useEffect, useMemo, useState } from "react";

import BogModal from "@/components/BogModal/BogModal";
import BogButton from "@/components/BogButton/BogButton";
import BogDropdown from "@/components/BogDropdown/BogDropdown";
import { formatEstDate, formatEstTime } from "@/utils/dateEst";

import type { RouteEntry, DriverEntry, VehicleEntry } from "@/types/admin";

function driverLabel(d: Pick<DriverEntry, "firstName" | "lastName">) {
  return `${d.lastName}, ${d.firstName}`;
}

/** Schedules a requested ride or updates an existing assignment. */
export default function AssignRideModal({
  route,
  drivers,
  onClose,
  onAssigned,
}: {
  route: RouteEntry;
  drivers: DriverEntry[];
  vehicles: VehicleEntry[];
  onClose: () => void;
  onAssigned: (routeId: string) => void;
}) {
  const [driver, setDriver] = useState(
    route.driver ? driverLabel(route.driver) : "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [availability, setAvailability] = useState<{
    routeId: string;
    driverIds: Set<string>;
    error: string | null;
  }>({ routeId: "", driverIds: new Set(), error: null });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/routes/${route.id}/available-drivers`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? "Unable to check driver availability.");
        }
        return res.json() as Promise<{ driverIds: string[] }>;
      })
      .then(({ driverIds }) => {
        if (controller.signal.aborted) return;
        setAvailability({
          routeId: route.id,
          driverIds: new Set(driverIds),
          error: null,
        });
        if (route.driver && !driverIds.includes(route.driver.id)) {
          setDriver("");
        }
      })
      .catch((availabilityIssue: unknown) => {
        if (controller.signal.aborted) return;
        setAvailability({
          routeId: route.id,
          driverIds: new Set(),
          error:
            availabilityIssue instanceof Error
              ? availabilityIssue.message
              : "Unable to check driver availability.",
        });
      });
    return () => controller.abort();
  }, [route.id, route.driver]);

  const availabilityReady = availability.routeId === route.id;
  const checkingAvailability = !availabilityReady;
  const availabilityError = availabilityReady ? availability.error : null;
  const availableDrivers = useMemo(
    () =>
      availabilityReady
        ? drivers.filter((candidate) =>
            availability.driverIds.has(candidate.id),
          )
        : [],
    [drivers, availability, availabilityReady],
  );
  const selectedDriver = availableDrivers.find(
    (candidate) => driverLabel(candidate) === driver,
  );

  const pickupAt = new Date(route.scheduledPickupTime);
  const assignedShift = selectedDriver?.shifts.find(
    (shift) =>
      new Date(shift.startsAt) <=
        new Date(pickupAt.getTime() + getTotalDelayMinutes(route) * 60_000) &&
      new Date(shift.endsAt) >=
        new Date(route.estimatedDropoffTime ?? route.scheduledPickupTime),
  );

  const handleConfirm = async () => {
    if (!selectedDriver) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/routes/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeId: route.id,
          driverId: selectedDriver.id,
        }),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error ?? res.statusText);
      }
      onAssigned(route.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Assignment failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BogModal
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
            : "Edit driver"}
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

        <BogDropdown
          name={`assign-driver-${route.id}`}
          label="Choose a driver"
          options={availableDrivers.map(driverLabel)}
          placeholder={
            checkingAvailability
              ? "Checking availability..."
              : availableDrivers.length
                ? "Select..."
                : "No drivers available"
          }
          disabled={
            checkingAvailability ||
            Boolean(availabilityError) ||
            availableDrivers.length === 0
          }
          value={driver}
          onSelectionChange={(selection) =>
            setDriver(typeof selection === "string" ? selection : selection[0])
          }
        />
        {availabilityError && (
          <p className={styles.error} role="alert">
            {availabilityError}
          </p>
        )}
        <p>
          {assignedShift
            ? `Vehicle: ${assignedShift.vehicle.name} (${assignedShift.vehicle.licensePlate})`
            : "The vehicle comes from the selected driver’s shift."}
        </p>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className="mt-[1.6rem] flex flex-wrap justify-end gap-[1.6rem]">
          <BogButton
            variant="secondary"
            size="large"
            disabled={submitting}
            onClick={onClose}
            className="font-semibold"
          >
            Nevermind
          </BogButton>
          <BogButton
            variant="primary"
            size="large"
            disabled={submitting || !selectedDriver}
            onClick={() => void handleConfirm()}
            className="font-semibold"
          >
            {submitting ? "Saving…" : "Save"}
          </BogButton>
        </div>
      </div>
    </BogModal>
  );
}

const styles = {
  error: "m-0 text-status-red-text text-(length:--text-mobile-paragraph-2)",
};
