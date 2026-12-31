import { useMemo, useState } from "react";

import {
  type TableColumn,
  type TableDataCell,
  type TableDataRow,
  type TableSort,
  SortDirection,
  TableDataType,
} from "@/types/table";

export function tableCellText(cell: TableDataCell | undefined): string {
  if (cell?.searchText !== undefined) return cell.searchText;
  if (typeof cell?.content === "string" || typeof cell?.content === "number") {
    return String(cell.content);
  }
  return String(cell?.value ?? "");
}

function sortValue(cell: TableDataCell | undefined) {
  return cell?.value ?? tableCellText(cell);
}

export function useTableData(rows: TableDataRow[], columns: TableColumn[]) {
  const [query, setQuery] = useState("");
  const [sorts, setSorts] = useState<TableSort[]>([]);

  const toggleSort = (index: number) => {
    setSorts((previous) => {
      const current = previous.find((sort) => sort.index === index);
      if (!current)
        return [...previous, { index, direction: SortDirection.Asc }];
      return current.direction === SortDirection.Asc
        ? previous.map((sort) =>
            sort.index === index
              ? { ...sort, direction: SortDirection.Desc as const }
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
            tableCellText(cell).toLowerCase().includes(search),
          ),
      );
  }, [rows, query]);

  const sortedRows = useMemo(
    () =>
      filteredRows.toSorted((a, b) => {
        for (const { index, direction } of sorts) {
          const column = columns[index];
          if (!column || column.datatype === TableDataType.Other) continue;
          const av = sortValue(a.cells[index]);
          const bv = sortValue(b.cells[index]);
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
          if (compared)
            return direction === SortDirection.Asc ? compared : -compared;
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
