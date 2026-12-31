"use client";

import { type RefObject } from "react";
import Link from "next/link";

import { formatMinutes, formatMinuteRange } from "@/utils/rideTiming";
import {
  type AutoSchedulePlan,
  type ScheduleRide,
  ScheduleRideKind,
} from "@/types/autoSchedule";
import { type VehicleEntry } from "@/types/admin";

import RideStatusChip from "@/components/admin/rides/RideStatusChip";
import ScheduleRidePreview from "./ScheduleRidePreview";

import ScheduleStatusChip from "./ScheduleStatusChip";
import { UserType } from "@db/generated/enums";

interface ScheduleAssignmentsTableProps {
  rideRows: ScheduleRide[];
  drivers: AutoSchedulePlan["drivers"];
  vehicles: VehicleEntry[];
  generated: boolean;
  busy: boolean;
  stale: boolean;
  tableRefs: RefObject<Map<string, HTMLTableRowElement>>;
  onAssignmentChange: (
    rideId: string,
    field: "driverId" | "vehicleId",
    value: string,
  ) => Promise<void>;
}

export default function ScheduleAssignmentsTable({
  rideRows,
  drivers,
  generated,
  busy,
  stale,
  tableRefs,
  onAssignmentChange,
}: ScheduleAssignmentsTableProps) {
  return (
    <section
      className="flex min-w-0 flex-col gap-[1.2rem] last:pb-[3.2rem]"
      aria-label="Ride assignments"
    >
      <h3 className="font-heading text-desktop-heading-4 font-bold">
        {generated ? "Review Assignments" : "Ride Assignments"}
      </h3>
      {!rideRows.length ? (
        <p className="rounded-[0.4rem] border border-grey-stroke-weak px-8 py-16 text-center text-grey-text-weak">
          No ride requests for this day.
        </p>
      ) : (
        <div
          className="max-w-full overflow-auto"
          tabIndex={0}
          role="region"
          aria-label="Scrollable assignments table"
        >
          <table className="w-full min-w-400 border-collapse text-mobile-paragraph-2">
            <thead>
              <tr>
                {[
                  "Status",
                  UserType.Student,
                  UserType.Driver,
                  "Vehicle",
                  "Pickup",
                  "Dropoff",
                ].map((heading) => (
                  <th
                    className="bg-brand-surface p-[1.6rem] text-left text-mobile-paragraph-2 text-grey-text-strong"
                    key={heading}
                    scope="col"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rideRows.map((ride) => (
                <tr
                  className="focus:bg-brand-fill focus:outline-2 focus:outline-offset-2 focus:outline-brand-text"
                  key={ride.id}
                  tabIndex={-1}
                  ref={(node) => {
                    if (node) {
                      tableRefs.current.set(ride.id, node);
                    } else {
                      tableRefs.current.delete(ride.id);
                    }
                  }}
                >
                  <td className={cell}>
                    {ride.changeRequest ? (
                      <ScheduleRidePreview ride={ride}>
                        <button className="cursor-pointer rounded-[99rem] data-[state='open']:shadow-[0_0_0_0.2rem_var(--color-brand-stroke-strong)]">
                          <RideStatusChip status={ride.changeRequest.status} />
                        </button>
                      </ScheduleRidePreview>
                    ) : (
                      <ScheduleStatusChip
                        kind={ride.kind}
                        needsReview={ride.needsReview}
                      />
                    )}
                  </td>
                  <td className={cell}>
                    <Link
                      className="text-grey-text-strong no-underline hover:underline"
                      href={`/rides/${ride.id}`}
                    >
                      {ride.studentName}
                    </Link>
                    {ride.accommodations.length > 0 && (
                      <small className={note}>
                        {ride.accommodations.join(", ")}
                      </small>
                    )}
                    {ride.reason && (
                      <small
                        className={
                          ride.needsReview
                            ? `${note} text-status-red-text`
                            : note
                        }
                      >
                        {ride.reason}
                      </small>
                    )}
                  </td>
                  <td className={cell}>
                    {ride.kind === ScheduleRideKind.Proposed ? (
                      <select
                        className="w-full max-w-2xs min-w-0 rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken p-[0.8rem] text-desktop-small text-grey-text-strong"
                        aria-label={`Driver for ${ride.studentName}`}
                        value={ride.driverId}
                        disabled={busy || stale}
                        onChange={(e) =>
                          onAssignmentChange(
                            ride.id,
                            "driverId",
                            e.target.value,
                          )
                        }
                      >
                        {drivers.map((d) => (
                          <option key={d._id} value={d._id}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      ride.driverName
                    )}
                  </td>
                  <td className={cell}>{ride.vehicleLabel || "—"}</td>
                  <td className={cell}>
                    {formatMinutes(ride.start)} @ {ride.pickupName}
                    <small className={note}>
                      Trip Window{" "}
                      {formatMinuteRange(
                        ride.tripWindowStart,
                        ride.tripWindowEnd,
                      )}
                    </small>
                  </td>
                  <td className={cell}>
                    {ride.estimatedDropoff != null
                      ? `${formatMinutes(ride.estimatedDropoff)} @ `
                      : ""}
                    {ride.dropoffName}
                    <small className={note}>
                      {ride.estimatedDropoff != null
                        ? "Estimated dropoff"
                        : "No dropoff estimate"}
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

const cell =
  "border-b border-grey-fill-weak px-[1.6rem] py-[1.4rem] align-middle text-grey-text-weak first:pl-[0.4rem]";
const note = "mt-[0.4rem] block text-desktop-small";
