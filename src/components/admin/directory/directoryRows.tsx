import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import type { DirectoryRow } from "@/types/admin";
import type { TableDataCell, TableDataRow } from "@/types/table";

const plainCell = (value: string | number): TableDataCell => ({
  content: value,
  value,
});

export function directoryRows(
  rows: DirectoryRow[],
  onVehicleSelect: (id: string) => void,
): TableDataRow[] {
  return rows.map((row) => {
    let cells: TableDataCell[];
    const label = "licensePlate" in row ? row.vehicleId : row.name;

    if ("licensePlate" in row) {
      cells = [
        {
          value: row.vehicleId,
          content: (
            <button
              className="cursor-pointer border-none bg-transparent p-0"
              onClick={(event) => {
                event.stopPropagation();
                onVehicleSelect(row.id);
              }}
            >
              {row.vehicleId}
            </button>
          ),
        },
        plainCell(row.makeModel),
        plainCell(row.accessibilityFeatures),
        plainCell(row.seatCount),
        plainCell(row.licensePlate),
      ];
    } else if ("latitude" in row) {
      cells = [
        plainCell(row.name),
        plainCell(row.latitude),
        plainCell(row.longitude),
      ];
    } else {
      cells = [
        {
          value: row.name,
          content: (
            <Link
              href={`/profile/${row.id}`}
              className="[font-size:inherit] leading-[inherit] no-underline hover:underline"
              onClick={(event) => event.stopPropagation()}
            >
              {row.name}
            </Link>
          ),
        },
        plainCell(row.email),
        plainCell(row.username),
      ];

      if ("adminType" in row) cells.push(plainCell(row.adminType));
      if ("latestRide" in row) {
        const eligibilityEndDateLabel = row.eligibilityEndDate
          ? new Date(row.eligibilityEndDate).toLocaleDateString("en-US", {
              timeZone: "UTC",
              month: "long",
              day: "numeric",
              year: "numeric",
            })
          : "Not set";
        const latestRide = row.latestRide ? new Date(row.latestRide) : null;
        const latestRideLabel = latestRide
          ? formatDistanceToNow(latestRide, { addSuffix: true })
          : "Never";

        cells.push(
          {
            value: row.eligibilityEndDate ?? "",
            searchText:
              `${row.eligibilityEndDate ?? ""} ${eligibilityEndDateLabel}`.trim(),
            content: row.eligibilityEndDate ? (
              <time dateTime={row.eligibilityEndDate}>
                {eligibilityEndDateLabel}
              </time>
            ) : (
              eligibilityEndDateLabel
            ),
          },
          plainCell(row.accessibilityNeeds || "—"),
          plainCell(row.additionalComments || "—"),
          {
            value: latestRide?.getTime() ?? Number.NEGATIVE_INFINITY,
            searchText: latestRideLabel,
            content: latestRide ? (
              <time
                dateTime={row.latestRide!}
                title={latestRide.toLocaleString()}
              >
                {latestRideLabel}
              </time>
            ) : (
              "Never"
            ),
          },
        );
      }
    }

    return { key: row.id, label, cells };
  });
}
