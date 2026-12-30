import type { TableColumn } from "@/components/Table/types";

/** Display labels for admin user types. */
export const ADMIN_TYPE_LABELS = {
  Admin: "Admin",
  SuperAdmin: "Super Admin",
} as const;

export const STUDENT_COLUMNS: TableColumn[] = [
  { content: "Name", datatype: "string" },
  { content: "Email", datatype: "string" },
  { content: "GT username", datatype: "string" },
  { content: "Accessibility needs", datatype: "string" },
  { content: "Additional comments", datatype: "string" },
  { content: "Latest ride", datatype: "string" },
];

export const DRIVER_COLUMNS: TableColumn[] = [
  { content: "Name", datatype: "string" },
  { content: "Email", datatype: "string" },
  { content: "GT username", datatype: "string" },
];

export const ADMIN_COLUMNS: TableColumn[] = [
  { content: "Name", datatype: "string" },
  { content: "Email", datatype: "string" },
  { content: "GT username", datatype: "string" },
  { content: "Admin Type", datatype: "string" },
];

export const VEHICLE_COLUMNS: TableColumn[] = [
  { content: "License Plate", datatype: "string" },
  { content: "Make & Model", datatype: "string" },
  { content: "Accessibility Features", datatype: "string" },
  { content: "Seat Count", datatype: "number" },
];

export const LOCATION_COLUMNS: TableColumn[] = [
  { content: "Location", datatype: "string" },
  { content: "Latitude", datatype: "number" },
  { content: "Longitude", datatype: "number" },
];
