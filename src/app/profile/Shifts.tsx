"use client";

import Link from "next/link";
import { UserType } from "@db/generated/enums";
import { hasUserType } from "@/utils/userTypes";
import { formatEstDate, formatEstTime } from "@/utils/dateEst";
import type { UserResponse } from "@/types/api";

export function Shifts({
  user,
  canEdit,
  viewerType,
}: {
  user: UserResponse;
  canEdit: boolean;
  viewerType: UserType;
  onUpdate: (user: UserResponse) => void;
}) {
  if (!hasUserType(user, UserType.Driver)) return null;

  const shifts = user.shifts.filter((s) => new Date(s.endsAt) > new Date());

  return (
    <section className="max-w-6xl rounded-[0.8rem] border border-grey-off-state bg-solid-bg-base p-[3.2rem]">
      <div className="mb-[2.8rem] flex items-center justify-between gap-4">
        <h2 className="m-0 font-heading text-desktop-heading-4 text-grey-text-strong">
          Driver Shifts
        </h2>
        {canEdit &&
          (viewerType === UserType.Admin ||
            viewerType === UserType.SuperAdmin) && (
            <Link href="/admin/shifts">Manage shifts</Link>
          )}
      </div>
      <div className="flex flex-col gap-8">
        {!shifts.length && <p>No upcoming shifts scheduled.</p>}
        {shifts.map((s) => (
          <div key={s.id} className="mt-6 flex flex-row items-center">
            <div className="flex-4">
              {formatEstDate(new Date(s.startsAt), {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </div>
            <div className="flex flex-6 flex-row">
              <span className="mr-4 w-fit rounded-lg bg-grey-stroke-weak px-4 py-2">
                {formatEstTime(new Date(s.startsAt))} –{" "}
                {formatEstTime(new Date(s.endsAt))} ET · {s.vehicle.name}
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
