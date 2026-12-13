"use client";

import Link from "next/link";
import { UserType } from "@db/generated/enums";
import { hasUserType } from "@/utils/userTypes";
import { formatEstDate, formatEstTime } from "@/utils/dateEst";
import type { UserResponse } from "@/types/api";
import styles from "./profile.module.css";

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
    <section className={styles.profileCard}>
      <div className={styles.profileCardHeader}>
        <h2 className={styles.sectionTitle}>Driver Shifts</h2>
        {canEdit &&
          (viewerType === UserType.Admin ||
            viewerType === UserType.SuperAdmin) && (
            <Link href="/admin/shifts">Manage shifts</Link>
          )}
      </div>
      <div className={styles.sectionBody}>
        {!shifts.length && <p>No upcoming shifts scheduled.</p>}
        {shifts.map((s) => (
          <div key={s.id} className={styles.shiftRow}>
            <div className={styles.shiftColumnLeft}>
              {formatEstDate(new Date(s.startsAt), {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </div>
            <div className={styles.shiftColumnRight}>
              <span className={styles.shiftBubble}>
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
