import { isValidElement, useMemo, useState, type ReactNode } from "react";

import type {
  TableColumn,
  TableDataCell,
  TableDataRow,
  TableSort,
} from "@/types/table";

export function extractTableText(node: ReactNode): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(extractTableText).join(" ");
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractTableText(node.props.children);
  }
  return "";
}

function sortValue(cell: TableDataCell | undefined, column: TableColumn) {
  if (cell?.value !== undefined) return cell.value;
  const text = extractTableText(cell?.content).trim();
  if (column.datatype === "number" || column.datatype === "number[]") {
    return Number(text.match(/-?\d+(\.\d+)?/)?.[0] ?? Number.POSITIVE_INFINITY);
  }
  return text;
}

export function useTableData(rows: TableDataRow[], columns: TableColumn[]) {
  const [query, setQuery] = useState("");
  const [sorts, setSorts] = useState<TableSort[]>([]);

  const toggleSort = (index: number) => {
    setSorts((previous) => {
      const current = previous.find((sort) => sort.index === index);
      if (!current) return [...previous, { index, direction: "asc" }];
      return current.direction === "asc"
        ? previous.map((sort) =>
            sort.index === index
              ? { ...sort, direction: "desc" as const }
              : sort,
          )
        : previous.filter((sort) => sort.index !== index);
    });
  };

  const filteredRows = useMemo(() => {
    const search = query.trim().toLowerCase();
    return rows
      .map((row, sourceIndex) => ({ ...row, sourceIndex }))
      .filter(
        (row) =>
          !search ||
          row.cells.some((cell) =>
            `${extractTableText(cell.content)} ${cell.value ?? ""}`
              .toLowerCase()
              .includes(search),
          ),
      );
  }, [rows, query]);

  const sortedRows = useMemo(
    () =>
      filteredRows.toSorted((a, b) => {
        for (const { index, direction } of sorts) {
          const column = columns[index];
          if (!column || column.datatype === "other") continue;
          const av = sortValue(a.cells[index], column);
          const bv = sortValue(b.cells[index], column);
          const compared =
            typeof av === "number" && typeof bv === "number"
              ? av === bv
                ? 0
                : av < bv
                  ? -1
                  : 1
              : String(av).localeCompare(String(bv), undefined, {
                  numeric: true,
                  sensitivity: "base",
                });
          if (compared) return direction === "asc" ? compared : -compared;
        }
        return a.sourceIndex - b.sourceIndex;
      }),
    [filteredRows, sorts, columns],
  );

  return {
    query,
    setQuery,
    sorts,
    setSorts,
    toggleSort,
    filteredRows,
    sortedRows,
  };
}
