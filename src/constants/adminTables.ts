import { type TableColumn, TableDataType } from "@/types/table";
import { UserType } from "@db/generated/enums";

/** Display labels for admin user types. */
export const ADMIN_TYPE_LABELS = {
  Admin: UserType.Admin,
  SuperAdmin: "Super Admin",
} as const;

export const STUDENT_COLUMNS: TableColumn[] = [
  { content: "Name", datatype: TableDataType.String },
  { content: "Email", datatype: TableDataType.String },
  { content: "GT username", datatype: TableDataType.String },
  { content: "Eligibility End Date", datatype: TableDataType.String },
  { content: "Accessibility needs", datatype: TableDataType.String },
  { content: "Additional comments", datatype: TableDataType.String },
  { content: "Latest ride", datatype: TableDataType.String },
];

export const DRIVER_COLUMNS: TableColumn[] = [
  { content: "Name", datatype: TableDataType.String },
  { content: "Email", datatype: TableDataType.String },
  { content: "GT username", datatype: TableDataType.String },
];

export const ADMIN_COLUMNS: TableColumn[] = [
  { content: "Name", datatype: TableDataType.String },
  { content: "Email", datatype: TableDataType.String },
  { content: "GT username", datatype: TableDataType.String },
  { content: "Admin Type", datatype: TableDataType.String },
];

export const VEHICLE_COLUMNS: TableColumn[] = [
  { content: "Vehicle ID", datatype: TableDataType.String },
  { content: "Make & Model", datatype: TableDataType.String },
  { content: "Accessibility Features", datatype: TableDataType.String },
  { content: "Seat Count", datatype: TableDataType.Number },
  { content: "License Plate", datatype: TableDataType.String },
];

export const LOCATION_COLUMNS: TableColumn[] = [
  { content: "Location", datatype: TableDataType.String },
  { content: "Latitude", datatype: TableDataType.Number },
  { content: "Longitude", datatype: TableDataType.Number },
];
