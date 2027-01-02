"use client";

import { toast } from "react-toast";
import { apiRequestJson } from "@/lib/apiClient";
import { type AuditEntry, type AuditResponse } from "@/types/audit";
import { useEffect, useRef, useState } from "react";
import EnhancedTable, {
  type TableColumn,
  type TableDataRow,
} from "@/components/ui/EnhancedTable";
import RideFilter from "@/components/admin/rides/RideFilter";
import AuditHistoryModal from "@/components/admin/AuditHistoryModal";
import {
  actorName,
  entryTime,
  fieldLabel,
  summaryValue,
} from "@/utils/auditLog";
import { AuditAction } from "@db/generated/enums";

const COLUMNS: TableColumn[] = [
  { content: "Time", width: "18%" },
  { content: "Actor", width: "18%" },
  { content: "Action", width: "12%" },
  { content: "Entity", width: "22%" },
  { content: "Changes", width: "30%" },
];

export default function AuditLogPage() {
  const [selectedEntry, setSelectedEntry] = useState<AuditEntry | null>(null);
  const selectedRow = useRef<HTMLElement | null>(null);
  const [data, setData] = useState<AuditResponse | null>(null);
  const [entityTypes, setEntityTypes] = useState<string[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), pageSize: "50" });
    entityTypes.forEach((type) => params.append("entityType", type));
    actions.forEach((action) => params.append("action", action));
    apiRequestJson<AuditResponse>(`/api/audit-entries?${params}`)
      .then((response) => {
        if (!cancelled) setData(response);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        const failureMessage =
          loadError instanceof Error
            ? loadError.message
            : "Unable to load the audit log.";
        toast.error(failureMessage);
        setError(failureMessage);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [actions, entityTypes, page]);

  const rows: TableDataRow[] = (data?.entries ?? []).map((entry) => ({
    key: entry.id,
    label: `${entry.entityType} ${entry.entityId}`,
    styleProps: {
      tabIndex: 0,
      className:
        "cursor-pointer focus-visible:[outline:2px_solid_var(--color-brand-stroke-strong)] focus-visible:-outline-offset-2",
      "aria-label": `View change history for ${entry.entityType} ${entry.entityId}`,
      "aria-haspopup": "dialog",
      onClick: (event) => {
        selectedRow.current = event.currentTarget;
        setSelectedEntry(entry);
      },
      onKeyDown: (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectedRow.current = event.currentTarget;
          setSelectedEntry(entry);
        }
      },
    },
    cells: [
      {
        wrap: true,
        content: entryTime(entry),
        value: new Date(entry.createdAt).getTime(),
      },
      {
        wrap: true,
        content: (
          <div>
            <div>{actorName(entry)}</div>
            {entry.actor && <div>{entry.actor.username}</div>}
          </div>
        ),
        value: actorName(entry),
        searchText: `${actorName(entry)} ${entry.actor?.username ?? ""}`,
      },
      { content: entry.action },
      {
        wrap: true,
        content: (
          <div>
            <div className="font-semibold">{entry.entityType}</div>
            <code className="font-paragraph text-mobile-small desktop:text-desktop-small">
              {entry.entityId}
            </code>
          </div>
        ),
        value: entry.entityType,
        searchText: `${entry.entityType} ${entry.entityId}`,
      },
      {
        value: Object.keys(entry.changes).length,
        searchText: Object.entries(entry.changes)
          .map(
            ([field, change]) =>
              `${fieldLabel(field)} ${summaryValue(field, change.before, entry.entityType)} ${summaryValue(field, change.after, entry.entityType)}`,
          )
          .join(" "),
        wrap: true,
        content: (
          <div className="py-[0.8rem] [font-size:inherit] leading-[inherit] [&_:where(p,ul,li,span)]:[font-size:inherit] [&_:where(p,ul,li,span)]:leading-[inherit]">
            <ul className="flex flex-col gap-[0.4rem]">
              {Object.entries(entry.changes).map(([field, change]) => (
                <li key={field} className="wrap-anywhere whitespace-pre-wrap">
                  <span className="font-semibold text-grey-text-strong">
                    {fieldLabel(field)}:
                  </span>{" "}
                  <span>
                    {summaryValue(field, change.before, entry.entityType)}
                  </span>{" "}
                  <span className="text-grey-text-weak" aria-label="changed to">
                    →
                  </span>{" "}
                  <span className="font-semibold text-grey-text-strong">
                    {summaryValue(field, change.after, entry.entityType)}
                  </span>
                </li>
              ))}
            </ul>
            {!Object.keys(entry.changes).length && (
              <p>No field changes recorded.</p>
            )}
          </div>
        ),
      },
    ],
  }));

  function changeFilters(
    setSelected: (values: string[]) => void,
    values: string[],
  ) {
    setLoading(true);
    setError(null);
    setSelected(values);
    setPage(1);
  }

  return (
    <div className="flex min-h-full min-w-0 flex-1 flex-col gap-6 px-(--layout-admin-pad-x) py-(--layout-content-pad-y) lg:pt-[6.4rem] lg:pr-[2.6rem] lg:pl-[5.6rem]">
      <h1 className="font-heading text-mobile-display desktop:text-desktop-display">
        Audit Log
      </h1>
      {selectedEntry && (
        <AuditHistoryModal
          key={selectedEntry.id}
          entry={selectedEntry}
          onClose={() => setSelectedEntry(null)}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            selectedRow.current?.focus();
          }}
        />
      )}

      <EnhancedTable
        columnHeaders={COLUMNS}
        rows={loading || error ? [] : rows}
        searchPlaceholder="Search for an audit entry..."
        emptyMessage={
          error ||
          (loading
            ? "Loading…"
            : "No audit entries match your search or filters.")
        }
        filters={
          <>
            <RideFilter
              label="Entity"
              options={(data?.entityTypes ?? []).map((type) => ({
                value: type,
                label: type,
              }))}
              selected={entityTypes}
              onChange={(values) => changeFilters(setEntityTypes, values)}
            />
            <RideFilter
              label="Action"
              options={[
                AuditAction.Create,
                AuditAction.Update,
                AuditAction.Delete,
              ].map((action) => ({
                value: action,
                label: action,
              }))}
              selected={actions}
              onChange={(values) => changeFilters(setActions, values)}
            />
          </>
        }
      />
      {error && (
        <p
          className="font-paragraph text-mobile-paragraph-1 text-red-700 desktop:text-desktop-paragraph-1"
          role="alert"
        >
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 font-paragraph text-mobile-paragraph-2 desktop:text-desktop-paragraph-2">
        <span>{data?.total ?? 0} total entries</span>
        <div className="flex items-center gap-3">
          <button
            className="rounded border border-grey-stroke-weak px-3 py-2 disabled:opacity-50"
            disabled={loading || page <= 1}
            onClick={() => {
              setLoading(true);
              setError(null);
              setPage((current) => current - 1);
            }}
          >
            Previous
          </button>
          <span>
            Page {page} of {Math.max(1, data?.pageCount ?? 1)}
          </span>
          <button
            className="rounded border border-grey-stroke-weak px-3 py-2 disabled:opacity-50"
            disabled={loading || !data || page >= data.pageCount}
            onClick={() => {
              setLoading(true);
              setError(null);
              setPage((current) => current + 1);
            }}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
