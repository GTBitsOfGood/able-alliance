import { type Location, type Vehicle } from "@db/generated/browser";

export enum AdminTableType {
  Students = "Students",
  Drivers = "Drivers",
  Vehicles = "Vehicles",
  Locations = "Locations",
  Admins = "Admins",
}

/** Raw row shape for Students table (aligns with API). */
export type StudentRowRaw = {
  id: string;
  name: string;
  email: string;
  username: string;
  eligibilityEndDate: string | null;
  accessibilityNeeds: string;
  additionalComments: string;
  latestRide: string | null;
};

/** Raw row shape for Drivers table. */
export type DriverRowRaw = {
  id: string;
  name: string;
  email: string;
  username: string;
};

/** Raw row shape for Admins table. */
export type AdminRowRaw = DriverRowRaw & {
  adminType: string;
};

/** Raw row shape for Vehicles table. */
export type VehicleRowRaw = Pick<
  Vehicle,
  "id" | "vehicleId" | "licensePlate" | "seatCount"
> & {
  makeModel: string;
  accessibilityFeatures: string;
};

/** Raw row shape for Locations table */
export type LocationRowRaw = Pick<
  Location,
  "id" | "name" | "latitude" | "longitude"
>;

export type { Vehicle as VehicleEntry } from "@db/generated/browser";
export type {
  UserResponse as DriverEntry,
  AdminRouteResponse as RouteEntry,
} from "./api";

export type LngLat = { longitude: number; latitude: number };

export type DirectoryRow =
  StudentRowRaw | DriverRowRaw | AdminRowRaw | VehicleRowRaw | LocationRowRaw;
