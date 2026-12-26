"use client";

import { getTotalDelayMinutes } from "@/utils/rideDelay";

import { RouteStatus } from "@db/generated/enums";

import React, { useEffect, useMemo, useState } from "react";

import BogModal from "@/components/BogModal/BogModal";
import BogButton from "@/components/BogButton/BogButton";
import BogDropdown from "@/components/BogDropdown/BogDropdown";
import BogIcon from "@/components/BogIcon/BogIcon";
import { formatEstDate, formatEstTime } from "@/utils/dateEst";

import type { RouteEntry, DriverEntry, VehicleEntry } from "@/types/admin";
import styles from "./assignRideModal.module.css";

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
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          style={{ display: "none" }}
        />
      }
      contentProps={{
        style: {
          width: "52rem",
          maxWidth: "90vw",
          padding: "4rem 2.88rem",
          borderRadius: "0.8rem",
          gap: "2rem",
        },
      }}
      closeButton={<BogIcon name="x" size={36} />}
      title={
        <h3 className={styles.title}>
          {route.status === RouteStatus.Requested
            ? "Schedule ride"
            : "Edit driver"}
        </h3>
      }
    >
      <div className={styles.body}>
        <p className={styles.summary}>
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

        <div className={styles.footer}>
          <BogButton
            variant="secondary"
            size="large"
            disabled={submitting}
            onClick={onClose}
            style={{ fontWeight: 600 }}
          >
            Nevermind
          </BogButton>
          <BogButton
            variant="primary"
            size="large"
            disabled={submitting || !selectedDriver}
            onClick={() => void handleConfirm()}
            style={{ fontWeight: 600 }}
          >
            {submitting ? "Saving…" : "Save"}
          </BogButton>
        </div>
      </div>
    </BogModal>
  );
}
