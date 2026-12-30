"use client";

import { format } from "date-fns";

import { parseCalendarDate } from "@/utils/dateEst";

interface ScheduleSummaryProps {
  date: string;
  hasPlan: boolean;
  rideCount: number;
  requestedCount: number;
  driverCount: number;
  generatedAt: Date | null;
  generated: boolean;
  loading: boolean;
  generating: boolean;
  busy: boolean;
  isAdmin: boolean;
  onGenerate: () => void;
  onRefresh: () => void;
}

export default function ScheduleSummary({
  date,
  hasPlan,
  rideCount,
  requestedCount,
  driverCount,
  generatedAt,
  generated,
  loading,
  generating,
  busy,
  isAdmin,
  onGenerate,
  onRefresh,
}: ScheduleSummaryProps) {
  return (
    <section
      className="flex items-center justify-between gap-[1.6rem] max-tablet:flex-wrap max-tablet:items-start"
      aria-label="Daily summary"
    >
      <div>
        <h2 className="font-heading text-desktop-heading-3 font-bold">
          {format(parseCalendarDate(date), "EEEE, MMMM d")}
        </h2>
        <p className="mt-[0.4rem] text-grey-text-weak">
          {hasPlan
            ? `${rideCount} rides · ${requestedCount} ${generated ? "requested" : "need assignments"} · ${driverCount} drivers on shift`
            : loading
              ? "Loading schedule…"
              : "Schedule unavailable"}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-[1.6rem] max-tablet:w-full max-tablet:justify-start">
        {generatedAt && (
          <small className="text-desktop-small text-grey-text-weak">
            Generated at {format(generatedAt, "h:mm a")}
          </small>
        )}
        <button
          className="cursor-pointer rounded-[0.4rem] border border-brand-stroke-strong bg-solid-bg-base px-[1.6rem] py-[0.9rem] font-paragraph text-desktop-paragraph-2 font-semibold whitespace-nowrap text-brand-text enabled:hover:bg-brand-fill disabled:cursor-not-allowed disabled:opacity-50"
          disabled={busy || !isAdmin}
          onClick={onGenerate}
        >
          {generating
            ? "Generating…"
            : generated
              ? "Re-generate"
              : "Generate schedule"}
        </button>
        {!generated && (
          <button
            className="inline-flex min-h-[3.6rem] min-w-[3.6rem] shrink-0 cursor-pointer items-center justify-center rounded-[0.4rem] border-none bg-transparent p-[0.6rem] text-desktop-heading-4 enabled:hover:bg-grey-fill-weak"
            aria-label="Refresh schedule"
            disabled={busy}
            onClick={onRefresh}
          >
            ↻
          </button>
        )}
      </div>
    </section>
  );
}
