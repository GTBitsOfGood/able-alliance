import type { ComponentProps, ReactNode } from "react";

export type TableSize = "small" | "medium" | "large";

export interface TableColumn {
  content: string;
  width?: string;
  datatype?: "string" | "string[]" | "number" | "number[]" | "other";
  styleProps?: ComponentProps<"th">;
}

export interface TableRowAction {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
}

export interface TableDataCell {
  content: ReactNode;
  value?: string | number;
  searchText?: string;
  wrap?: boolean;
  styleProps?: ComponentProps<"td">;
}

export interface TableDataRow {
  key: string;
  cells: TableDataCell[];
  label: string;
  actions?: TableRowAction[];
  styleProps?: ComponentProps<"tr">;
}

export interface TableSort {
  index: number;
  direction: "asc" | "desc";
}
