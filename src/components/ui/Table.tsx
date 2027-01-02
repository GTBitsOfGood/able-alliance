"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import {
  CaretDownIcon,
  CaretUpIcon,
  CheckIcon,
  DotsThreeVerticalIcon,
} from "@phosphor-icons/react";
import { ContextMenu, DropdownMenu } from "radix-ui";
import { useState, type ComponentProps, type ReactNode } from "react";
import { TableSearch } from "@/components/ui/TableControls";
import Checkbox from "@/components/ui/Checkbox";
import { tableCellText, useTableData } from "@/hooks/table/useTableData";
import { useTableColumns } from "@/hooks/table/useTableColumns";
import {
  SortDirection,
  TableDataType,
  type TableColumn,
  type TableDataRow,
  type TableSize,
} from "@/types/table";

export type { TableColumn, TableDataRow, TableSize } from "@/types/table";

export interface TableProps {
  columnHeaders: TableColumn[];
  rows: TableDataRow[];
  searchPlaceholder?: string;
  toolbarActions?: ReactNode;
  filters?: ReactNode;
  columnControls?: boolean;
  size?: TableSize | "responsive";
  emptyMessage?: ReactNode;
  className?: string;
  appearance?: "default" | "compact";
  selectable?: boolean;
  selectedRows?: Set<string>;
  onSelectedRowsChange?: (selected: Set<string>) => void;
  onRowClick?: (sourceIndex: number, rowElement: HTMLTableRowElement) => void;
}

const compactTable = `text-[#1c2024] [&_th]:relative
  [&_th:not(:last-child)]:after:absolute [&_th:not(:last-child)]:after:inset-y-[30%]
  [&_th:not(:last-child)]:after:right-0 [&_th:not(:last-child)]:after:w-px [&_th:not(:last-child)]:after:bg-grey-fill-weak
  [&_tr>:not([data-select])]:min-w-40 data-[size=medium]:[&_tr>:not([data-select])]:min-w-48
  data-[size=large]:[&_tr>:not([data-select])]:min-w-[15.53125rem]
  tablet:data-[size=responsive]:[&_tr>:not([data-select])]:min-w-48
  desktop:data-[size=responsive]:[&_tr>:not([data-select])]:min-w-[15.53125rem]`;

const headerDivider = `[&:not(:first-child)::before]:pointer-events-none [&:not(:first-child)::before]:absolute
  [&:not(:first-child)::before]:top-1/2 [&:not(:first-child)::before]:left-0
  [&:not(:first-child)::before]:h-[2.2rem] [&:not(:first-child)::before]:w-px
  [&:not(:first-child)::before]:transform-[translateY(-50%)] [&:not(:first-child)::before]:bg-grey-fill-weak!
  [&:not(:first-child)::before]:[content:'']`;

function Table({
  columnHeaders,
  rows,
  searchPlaceholder = "Enter text to search",
  toolbarActions,
  filters,
  columnControls = false,
  size = "responsive",
  emptyMessage,
  className,
  appearance = "default",
  selectable = false,
  selectedRows,
  onSelectedRowsChange,
  onRowClick,
}: TableProps) {
  const compact = appearance === "compact";
  // Resizable columns need their own widths, inline sort controls and room for row actions.
  const compactLayout = compact && !columnControls;
  const actionGutter = "pr-16";
  const hasRowActions = rows.some((row) => row.actions?.length);
  const {
    query,
    setQuery,
    sorts,
    setSorts,
    toggleSort,
    filteredRows,
    sortedRows,
  } = useTableData(rows, columnHeaders);
  const {
    tableRef,
    columnWidths,
    drag,
    minimumWidth,
    setHiddenColumns,
    visibleIndices,
    readWidths,
    resizeColumn,
    autofit,
  } = useTableColumns(columnHeaders, columnControls);
  const [internalSelected, setInternalSelected] = useState<Set<string>>(
    new Set(),
  );
  const selectedSet = selectedRows ?? internalSelected;
  const setSelected = (next: Set<string>) => {
    if (selectedRows === undefined) setInternalSelected(next);
    onSelectedRowsChange?.(next);
  };
  const allSelected =
    filteredRows.length > 0 &&
    filteredRows.every((row) => selectedSet.has(row.key));
  const someSelected = filteredRows.some((row) => selectedSet.has(row.key));

  return (
    <div className={`flex flex-col ${compact ? "gap-4" : "gap-[2.4rem]"}`}>
      <div
        className={`flex items-center justify-between ${columnControls ? actionGutter : ""} ${compact ? "gap-4" : "gap-[3.2rem] max-mobile:flex-wrap max-mobile:gap-[1.6rem]"}`}
      >
        <TableSearch
          compact={compact}
          label="Search table"
          placeholder={searchPlaceholder}
          query={query}
          onChange={(value) => {
            setQuery(value);
            if (selectedSet.size) setSelected(new Set());
          }}
        />
        {toolbarActions && (
          <div className="flex shrink-0 items-center gap-[2.4rem]">
            {toolbarActions}
          </div>
        )}
      </div>

      {(columnControls || filters) && (
        <div
          className={`flex flex-wrap items-center ${columnControls ? "gap-[1.2rem]" : "gap-[2.4rem] max-mobile:gap-[1.2rem]"}`}
        >
          {columnControls && (
            <>
              <div className="flex items-center gap-[1.2rem]">
                <DropdownMenu.Root modal={false}>
                  <DropdownMenu.Trigger asChild>
                    <button
                      type="button"
                      className="inline-flex min-h-[3.8rem] cursor-pointer items-center justify-center gap-[0.8rem] rounded-[0.4rem] border border-grey-text-strong bg-solid-bg-base px-[1.2rem] py-[0.8rem] font-paragraph text-desktop-paragraph-2 leading-8 font-semibold text-grey-text-strong focus-visible:[outline:0.2rem_solid_var(--color-brand-stroke-strong)] focus-visible:outline-offset-2"
                    >
                      Columns{" "}
                      <CaretDownIcon
                        size={ICON_SIZES.control}
                        aria-hidden="true"
                      />
                    </button>
                  </DropdownMenu.Trigger>
                  <DropdownMenu.Portal>
                    <DropdownMenu.Content
                      className="z-50 min-w-46 rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken p-[0.4rem] font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-strong shadow-(--shadow-popover)"
                      align="start"
                      sideOffset={8}
                      collisionPadding={16}
                    >
                      <DropdownMenu.Label className="p-[0.8rem] font-semibold">
                        Visible columns
                      </DropdownMenu.Label>
                      {columnHeaders.map((header, index) => {
                        const visible = visibleIndices.includes(index);
                        return (
                          <DropdownMenu.CheckboxItem
                            key={header.content}
                            className={`flex min-h-[4.4rem] cursor-pointer items-center gap-[0.8rem] rounded-[0.4rem] p-[0.8rem] outline-none data-disabled:cursor-default data-disabled:opacity-40 data-highlighted:bg-admin-bg`}
                            checked={visible}
                            disabled={visible && visibleIndices.length === 1}
                            onSelect={(event) => event.preventDefault()}
                            onCheckedChange={(checked) => {
                              setHiddenColumns((current) =>
                                checked
                                  ? current.filter((column) => column !== index)
                                  : [...current, index],
                              );
                              if (!checked)
                                setSorts((current) =>
                                  current.filter(
                                    (sort) => sort.index !== index,
                                  ),
                                );
                            }}
                          >
                            <span className="flex size-[1.6rem] shrink-0 items-center justify-center rounded-[0.2rem] border border-grey-stroke-strong">
                              <DropdownMenu.ItemIndicator>
                                <CheckIcon
                                  size={ICON_SIZES.inline}
                                  aria-hidden="true"
                                />
                              </DropdownMenu.ItemIndicator>
                            </span>
                            {header.content}
                          </DropdownMenu.CheckboxItem>
                        );
                      })}
                    </DropdownMenu.Content>
                  </DropdownMenu.Portal>
                </DropdownMenu.Root>
                <button
                  type="button"
                  className="inline-flex min-h-[3.8rem] cursor-pointer items-center justify-center gap-[0.8rem] rounded-[0.4rem] border border-grey-text-strong bg-solid-bg-base px-[1.2rem] py-[0.8rem] font-paragraph text-desktop-paragraph-2 leading-8 font-semibold text-grey-text-strong focus-visible:[outline:0.2rem_solid_var(--color-brand-stroke-strong)] focus-visible:outline-offset-2"
                  onClick={() => autofit()}
                >
                  Autofit
                </button>
              </div>
              {filters && (
                <div
                  className="h-[2.8rem] w-px shrink-0 bg-grey-stroke-weak"
                  role="separator"
                  aria-orientation="vertical"
                />
              )}
            </>
          )}
          {filters}
        </div>
      )}
      <div
        className={`relative overflow-x-auto font-paragraph ${compactLayout ? `rounded-[0.8rem] ${hasRowActions ? actionGutter : ""}` : actionGutter}`}
      >
        <TableElement
          ref={tableRef}
          size={size}
          style={
            columnControls && columnWidths
              ? {
                  width: visibleIndices.reduce(
                    (sum, index) => sum + columnWidths[index],
                    0,
                  ),
                  minWidth: 0,
                }
              : undefined
          }
          className={`w-full ${compactLayout ? compactTable : columnControls && !columnWidths ? "table-auto" : "min-w-400 table-fixed"} ${className ?? ""}`}
        >
          <thead>
            <tr>
              {selectable && (
                <TableHead
                  data-select
                  className="w-14 max-w-14 border-b border-grey-stroke-weak bg-admin-bg"
                >
                  <div
                    onClick={(event) => event.stopPropagation()}
                    className="flex h-full items-center justify-center"
                  >
                    <Checkbox
                      name="select-all"
                      aria-label="Select all visible rows"
                      checked={
                        allSelected
                          ? true
                          : someSelected
                            ? "indeterminate"
                            : false
                      }
                      onCheckedChange={() => {
                        const next = new Set(selectedSet);
                        for (const row of filteredRows) {
                          if (allSelected) next.delete(row.key);
                          else next.add(row.key);
                        }
                        setSelected(next);
                      }}
                    />
                  </div>
                </TableHead>
              )}
              {columnHeaders.map((header, i) => {
                if (!visibleIndices.includes(i)) return null;
                const direction = sorts.find(
                  (sort) => sort.index === i,
                )?.direction;
                return (
                  <TableHead
                    {...header.styleProps}
                    key={header.content}
                    data-column-index={i}
                    className={`relative border-b border-grey-stroke-weak bg-admin-bg font-paragraph
                        ${compact ? "text-(length:--text-mobile-paragraph-2)" : "text-(length:--text-desktop-paragraph-2) text-grey-text-strong"} font-bold
                        ${compactLayout ? "" : headerDivider} ${header.styleProps?.className ?? ""}`}
                    aria-sort={
                      direction === SortDirection.Asc
                        ? "ascending"
                        : direction === SortDirection.Desc
                          ? "descending"
                          : "none"
                    }
                    style={{
                      ...header.styleProps?.style,
                      width:
                        (columnControls ? columnWidths?.[i] : undefined) ??
                        header.width,
                    }}
                  >
                    <button
                      key="sort"
                      type="button"
                      className={`flex w-full cursor-pointer items-center justify-between gap-[0.4rem] border-0
                          bg-transparent p-0 text-left ${compactLayout ? "pr-6" : "whitespace-nowrap"} focus-visible:rounded-[0.4rem]
                          focus-visible:[outline:0.2rem_solid_var(--color-brand-stroke-strong)] focus-visible:outline-offset-2 ${columnControls ? "min-w-0 overflow-hidden" : ""}`}
                      data-column-content
                      aria-label={`Sort by ${header.content}${direction ? `, ${direction === SortDirection.Asc ? "ascending" : "descending"}` : ""}`}
                      disabled={header.datatype === TableDataType.Other}
                      onClick={() => toggleSort(i)}
                    >
                      <span
                        className={`${compact ? "[font:inherit]" : ""} ${columnControls ? "min-w-0 overflow-hidden text-ellipsis" : ""}`}
                      >
                        {header.content}
                      </span>
                      {header.datatype !== TableDataType.Other && (
                        <span
                          className={`inline-flex shrink-0 flex-col ${compactLayout ? "absolute top-1/2 right-[1.2rem] -translate-y-1/2 [&_svg+svg]:-mt-2" : "[&_svg+svg]:mt-[-0.4rem]"}`}
                          aria-hidden="true"
                        >
                          <CaretUpIcon
                            size={ICON_SIZES.inline}
                            className={
                              direction === SortDirection.Asc
                                ? "text-grey-text-strong"
                                : "text-grey-off-state"
                            }
                            aria-hidden="true"
                          />
                          <CaretDownIcon
                            size={ICON_SIZES.inline}
                            className={
                              direction === SortDirection.Desc
                                ? "text-grey-text-strong"
                                : "text-grey-off-state"
                            }
                            aria-hidden="true"
                          />
                        </span>
                      )}
                    </button>
                    {columnControls && (
                      <div
                        key="resize"
                        role="separator"
                        aria-orientation="vertical"
                        aria-label={`Resize ${header.content} column`}
                        aria-valuemin={minimumWidth}
                        aria-valuenow={columnWidths?.[i]}
                        tabIndex={0}
                        className="absolute inset-y-0 right-0 z-1 w-[0.8rem] cursor-col-resize touch-none select-none hover:bg-brand-stroke-strong
                                      hover:outline-none focus-visible:bg-brand-stroke-strong focus-visible:outline-none"
                        title="Drag to resize; double-click to autofit. Arrow keys resize; Enter autofits."
                        onDoubleClick={() => autofit(i)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            event.preventDefault();
                            autofit(i);
                          } else if (
                            event.key === "ArrowLeft" ||
                            event.key === "ArrowRight"
                          ) {
                            event.preventDefault();
                            const widths = readWidths();
                            resizeColumn(
                              i,
                              widths[i] +
                                (event.key === "ArrowRight" ? 1 : -1) *
                                  (event.shiftKey ? 40 : 10),
                              widths,
                            );
                          }
                        }}
                        onPointerDown={(event) => {
                          if (event.button !== 0) return;
                          event.preventDefault();
                          event.currentTarget.focus();
                          event.currentTarget.setPointerCapture(
                            event.pointerId,
                          );
                          drag.current = {
                            index: i,
                            x: event.clientX,
                            widths: readWidths(),
                          };
                        }}
                        onPointerMove={(event) => {
                          const current = drag.current;
                          if (!current) return;
                          resizeColumn(
                            current.index,
                            current.widths[current.index] +
                              event.clientX -
                              current.x,
                            current.widths,
                          );
                        }}
                        onPointerUp={(event) => {
                          drag.current = null;
                          if (
                            event.currentTarget.hasPointerCapture(
                              event.pointerId,
                            )
                          ) {
                            event.currentTarget.releasePointerCapture(
                              event.pointerId,
                            );
                          }
                        }}
                        onLostPointerCapture={() => {
                          drag.current = null;
                        }}
                        onPointerCancel={() => {
                          drag.current = null;
                        }}
                      />
                    )}
                  </TableHead>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {sortedRows.map((row) => {
              const tableRow = (
                <tr
                  key={row.key ?? row.sourceIndex}
                  {...row.styleProps}
                  className={`group/row ${onRowClick ? "cursor-pointer" : ""} ${row.styleProps?.className ?? ""}`}
                  onClick={(event) => {
                    row.styleProps?.onClick?.(event);
                    if (!event.defaultPrevented)
                      onRowClick?.(row.sourceIndex, event.currentTarget);
                  }}
                  data-route-id={row.key}
                >
                  {selectable && (
                    <TableCell
                      data-select
                      className="w-14 max-w-14 border-b border-grey-stroke-weak"
                    >
                      <div
                        onClick={(event) => event.stopPropagation()}
                        className="flex h-full items-center justify-center"
                      >
                        <Checkbox
                          name={`select-row-${row.key}`}
                          aria-label={`Select ${row.label ?? row.key}`}
                          checked={selectedSet.has(row.key)}
                          onCheckedChange={() => {
                            const next = new Set(selectedSet);
                            if (next.has(row.key)) next.delete(row.key);
                            else next.add(row.key);
                            setSelected(next);
                          }}
                        />
                      </div>
                    </TableCell>
                  )}
                  {row.cells.map((cell, cIdx) =>
                    visibleIndices.includes(cIdx) ? (
                      <TableCell
                        key={`${row.key ?? row.sourceIndex}-cell-${cIdx}`}
                        {...cell.styleProps}
                        className={`relative border-b group-focus-within/row:bg-[#f4f2f3] group-hover/row:bg-[#f4f2f3] group-has-[[data-row-actions][data-state=open]]/row:bg-[#f4f2f3] group-data-[state=open]/row:bg-[#f4f2f3] ${compact ? "border-grey-stroke-weak text-(length:--text-desktop-small)" : "border-grey-fill-weak text-(length:--text-mobile-paragraph-2) text-grey-text-weak"} ${cell.styleProps?.className ?? ""}`}
                      >
                        <div
                          key="content"
                          data-column-content
                          className={
                            cell.wrap
                              ? "wrap-anywhere whitespace-normal"
                              : "truncate"
                          }
                          title={
                            cell.wrap
                              ? undefined
                              : tableCellText(cell) || String(cell.value ?? "")
                          }
                        >
                          {cell.content}
                        </div>
                        {cIdx === visibleIndices[visibleIndices.length - 1] &&
                          row.actions && (
                            <DropdownMenu.Root key="actions">
                              <DropdownMenu.Trigger asChild>
                                <button
                                  type="button"
                                  data-row-actions
                                  className="absolute top-1/2 left-full flex size-16 transform-[translateY(-50%)] cursor-pointer items-center justify-center border-0
                                      bg-transparent opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 group-data-[state=open]/row:opacity-100 focus-visible:rounded-[0.4rem]
                                      focus-visible:[outline:0.2rem_solid_var(--color-brand-stroke-strong)] focus-visible:outline-offset-2
                                      data-[state='open']:opacity-100 [@media(hover:none)]:opacity-100"
                                  aria-label={`Actions for ${row.label ?? row.key ?? `row ${row.sourceIndex + 1}`}`}
                                >
                                  <DotsThreeVerticalIcon
                                    size={ICON_SIZES.control}
                                    aria-hidden="true"
                                  />
                                </button>
                              </DropdownMenu.Trigger>
                              <DropdownMenu.Portal>
                                <DropdownMenu.Content
                                  className="z-50 min-w-46 rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken p-[0.4rem] font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-strong shadow-(--shadow-popover)"
                                  align="end"
                                  sideOffset={4}
                                >
                                  {row.actions.map((action) => (
                                    <DropdownMenu.Item
                                      key={action.label}
                                      className="flex min-h-[4.4rem] cursor-pointer items-center rounded-[0.4rem] p-[0.8rem] outline-none data-disabled:cursor-default data-disabled:opacity-40 data-highlighted:bg-admin-bg"
                                      disabled={action.disabled}
                                      onSelect={action.onSelect}
                                    >
                                      {action.label}
                                    </DropdownMenu.Item>
                                  ))}
                                </DropdownMenu.Content>
                              </DropdownMenu.Portal>
                            </DropdownMenu.Root>
                          )}
                      </TableCell>
                    ) : null,
                  )}
                </tr>
              );
              if (!row.actions?.length) return tableRow;
              return (
                <ContextMenu.Root key={row.key ?? row.sourceIndex}>
                  <ContextMenu.Trigger asChild>{tableRow}</ContextMenu.Trigger>
                  <ContextMenu.Portal>
                    <ContextMenu.Content className="z-50 min-w-46 rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-sunken p-[0.4rem] font-paragraph text-(length:--text-desktop-paragraph-2) text-grey-text-strong shadow-(--shadow-popover)">
                      {row.actions?.map((action) => (
                        <ContextMenu.Item
                          key={action.label}
                          className="flex min-h-[4.4rem] cursor-pointer items-center rounded-[0.4rem] p-[0.8rem] outline-none data-disabled:cursor-default data-disabled:opacity-40 data-highlighted:bg-admin-bg"
                          disabled={action.disabled}
                          onSelect={action.onSelect}
                        >
                          {action.label}
                        </ContextMenu.Item>
                      ))}
                    </ContextMenu.Content>
                  </ContextMenu.Portal>
                </ContextMenu.Root>
              );
            })}
          </tbody>
        </TableElement>
        {filteredRows.length === 0 && emptyMessage && (
          <p className="m-0 bg-solid-bg-base px-[1.6rem] py-[2.4rem] text-center text-(length:--text-desktop-paragraph-2) text-grey-text-weak">
            {emptyMessage}
          </p>
        )}
      </div>
    </div>
  );
}

export default Table;

interface TableElementProps extends ComponentProps<"table"> {
  size?: TableSize | "responsive";
}

function TableElement({
  size = "medium",
  className,
  ...props
}: TableElementProps) {
  return (
    <table
      {...props}
      data-size={size}
      className={`group/table w-full border-collapse text-left align-top font-paragraph ${size === "large" ? "text-(length:--text-desktop-paragraph-2) leading-[2.4rem]" : size === "responsive" ? "text-(length:--text-mobile-paragraph-2) leading-8 desktop:text-(length:--text-desktop-paragraph-2) desktop:leading-[2.4rem]" : "text-(length:--text-mobile-paragraph-2) leading-8"} ${className ?? ""}`}
    />
  );
}

function TableHead({
  className,
  scope = "col",
  ...props
}: ComponentProps<"th">) {
  return (
    <th
      {...props}
      scope={scope}
      className={`h-[3.6rem] p-[0.8rem] align-top font-bold group-data-[size=large]/table:h-[4.8rem] group-data-[size=large]/table:px-[1.6rem] group-data-[size=large]/table:py-[1.2rem] group-data-[size=medium]/table:h-[4.4rem] group-data-[size=medium]/table:p-[1.2rem] tablet:group-data-[size=responsive]/table:h-[4.4rem] tablet:group-data-[size=responsive]/table:p-[1.2rem] desktop:group-data-[size=responsive]/table:h-[4.8rem] desktop:group-data-[size=responsive]/table:px-[1.6rem] desktop:group-data-[size=responsive]/table:py-[1.2rem] ${className ?? ""}`}
    />
  );
}

function TableCell({ className, ...props }: ComponentProps<"td">) {
  return (
    <td
      {...props}
      className={`h-[3.6rem] p-[0.8rem] align-top group-data-[size=large]/table:h-[4.8rem] group-data-[size=large]/table:px-[1.6rem] group-data-[size=large]/table:py-[1.2rem] group-data-[size=medium]/table:h-[4.4rem] group-data-[size=medium]/table:p-[1.2rem] tablet:group-data-[size=responsive]/table:h-[4.4rem] tablet:group-data-[size=responsive]/table:p-[1.2rem] desktop:group-data-[size=responsive]/table:h-[4.8rem] desktop:group-data-[size=responsive]/table:px-[1.6rem] desktop:group-data-[size=responsive]/table:py-[1.2rem] ${className ?? ""}`}
    />
  );
}
