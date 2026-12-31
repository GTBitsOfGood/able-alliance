import type { ShiftSummary } from "@/types/shifts";

export function shiftVehicleLabel(vehicle: ShiftSummary["vehicle"]): string {
  return `${vehicle.name} (${vehicle.licensePlate})`;
}

export function shiftLabel({ driver, vehicle }: ShiftSummary): string {
  return `${driver.lastName}, ${driver.firstName} · ${shiftVehicleLabel(vehicle)}`;
}
