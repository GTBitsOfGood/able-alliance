import { useRef, useState } from "react";
import type { TableColumn } from "@/types/table";

export function useTableColumns(
  columnHeaders: TableColumn[],
  columnControls: boolean,
) {
  const tableRef = useRef<HTMLTableElement>(null);
  const [columnWidths, setColumnWidths] = useState<number[] | null>(null);
  const drag = useRef<{
    index: number;
    x: number;
    widths: number[];
  } | null>(null);
  const minimumWidth = 40;
  const [hiddenColumns, setHiddenColumns] = useState<number[]>([]);
  const visibleIndices = columnHeaders.flatMap((_, index) =>
    columnControls && hiddenColumns.includes(index) ? [] : [index],
  );

  const readWidths = () => {
    const headers = tableRef.current?.querySelectorAll<HTMLElement>("thead th");
    const widths = columnHeaders.map(
      (_, index) => columnWidths?.[index] ?? minimumWidth,
    );
    headers?.forEach((header) => {
      widths[Number(header.dataset.columnIndex)] =
        header.getBoundingClientRect().width;
    });
    return widths;
  };

  const resizeColumn = (
    index: number,
    width: number,
    widths = readWidths(),
  ) => {
    setColumnWidths(
      widths.map((current, i) =>
        i === index ? Math.max(minimumWidth, Math.round(width)) : current,
      ),
    );
  };

  // Measure rendered content, including chips and nested time labels, at its
  // natural width. The hidden copy leaves the live table and its focus intact.
  const autofit = (index?: number) => {
    // Restore the responsive table layout for all columns. Only a single
    // column needs measuring when the others keep their manual widths.
    if (index === undefined) {
      setColumnWidths(null);
      return;
    }

    const table = tableRef.current;
    if (!table) return;
    const copy = table.cloneNode(true) as HTMLTableElement;
    copy.setAttribute("aria-hidden", "true");
    copy.inert = true;
    copy.classList.add(
      "fixed!",
      "invisible",
      "pointer-events-none",
      "table-auto!",
      "w-max!",
      "min-w-0!",
      "top-0",
      "left-0",
    );
    copy
      .querySelectorAll("th")
      .forEach((cell) => cell.classList.add("w-auto!"));
    copy
      .querySelectorAll("[data-column-content]")
      .forEach((content) =>
        content.classList.add("w-max!", "max-w-none!", "whitespace-nowrap!"),
      );
    const widths = readWidths();
    table.parentElement?.appendChild(copy);
    try {
      copy.querySelectorAll<HTMLElement>("thead th").forEach((cell) => {
        const columnIndex = Number(cell.dataset.columnIndex);
        if (index === columnIndex) {
          widths[columnIndex] = Math.max(
            minimumWidth,
            Math.ceil(cell.getBoundingClientRect().width),
          );
        }
      });
      setColumnWidths(widths);
    } finally {
      copy.remove();
    }
  };

  return {
    tableRef,
    columnWidths,
    drag,
    minimumWidth,
    hiddenColumns,
    setHiddenColumns,
    visibleIndices,
    readWidths,
    resizeColumn,
    autofit,
  };
}
