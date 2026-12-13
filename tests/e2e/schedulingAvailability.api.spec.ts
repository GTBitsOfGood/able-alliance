/**
 * Scheduling availability, UI-agnostic. Assignments honor driver shifts and
 * include travel time between consecutive rides.
 */
import { estDateKey } from "@/utils/dateEst";
import type { ShiftDetailResponse } from "@/types/api";
import { test, expect } from "./fixtures";
import { LOCATIONS } from "./seed";
import {
  createDriver,
  createRide,
  createStudent,
  createShift,
  createVehicle,
  futureSlot,
  routeState,
  schedule,
  studentApi,
} from "./schedulingTestHelpers";

test("scheduling availability: checks shifts and travel time", async ({
  apiAs,
  playwright,
}) => {
  const admin = await apiAs("admin");
  const firstPickup = futureSlot(31, "10:00");
  const firstVehicle = await createVehicle(admin, "firstvehicle");
  const driver = await createDriver(
    admin,
    "availabilitydriver",
    firstPickup,
    firstVehicle,
    "10:00",
    "11:00",
  );

  const students = await Promise.all([
    createStudent(admin, "firststudent"),
    createStudent(admin, "secondstudent"),
    createStudent(admin, "offshiftstudent"),
  ]);
  const clients = await Promise.all(
    students.map((student) => studentApi(playwright, student)),
  );

  try {
    const firstRoute = await createRide(clients[0], firstPickup);
    const firstAssignment = await schedule(
      admin,
      firstRoute,
      driver.id,
      firstVehicle.id,
    );
    expect(firstAssignment.status(), await firstAssignment.text()).toBe(200);

    const tooSoon = new Date(firstPickup.getTime() + 8 * 60_000);
    const travelRoute = await createRide(clients[1], tooSoon, {
      pickup: LOCATIONS.exhibitionHall.id,
      dropoff: LOCATIONS.techSquare.id,
    });
    const travelConflict = await schedule(
      admin,
      travelRoute,
      driver.id,
      firstVehicle.id,
    );
    const travelBody = (await travelConflict.json()) as {
      details?: string[];
    };
    expect(travelConflict.status()).toBe(409);
    expect(travelBody.details?.join(" ")).toMatch(/already driving/i);
    expect((await routeState(admin, travelRoute)).status).toBe("Requested");

    const offShiftRoute = await createRide(clients[2], futureSlot(31, "12:00"));
    const offShift = await schedule(
      admin,
      offShiftRoute,
      driver.id,
      firstVehicle.id,
    );
    const offShiftBody = (await offShift.json()) as {
      details?: string[];
    };
    expect(offShift.status()).toBe(409);
    expect(offShiftBody.details?.join(" ")).toMatch(/not on shift/i);
    expect((await routeState(admin, offShiftRoute)).status).toBe("Requested");

    // A second shift uses its own vehicle. Requests in the break are excluded.
    const afternoonVehicle = await createVehicle(admin, "afternoonvehicle");
    const shifted = await createShift(
      admin,
      driver,
      afternoonVehicle,
      firstPickup,
      "13:00",
      "17:00",
    );
    expect(shifted.status(), await shifted.text()).toBe(200);
    const afternoonRoute = await createRide(
      clients[0],
      futureSlot(31, "14:00"),
    );
    const response = await admin.get(
      `/api/shifts/${driver.id}?date=${estDateKey(firstPickup)}`,
    );
    expect(response.status(), await response.text()).toBe(200);
    const day: ShiftDetailResponse = await response.json();
    expect(day.shifts).toHaveLength(2);
    expect(day.shifts[0].scheduledRoutes.map((r) => r.id)).toContain(
      firstRoute,
    );
    expect(day.shifts[1].requestedRoutes.map((r) => r.id)).toContain(
      afternoonRoute,
    );
    expect(day.requestedRoutes.map((r) => r.id)).not.toContain(offShiftRoute);
    const assigned = await admin.post("/api/routes/schedule", {
      data: { routeId: afternoonRoute, driverId: driver.id },
    });
    expect(assigned.status(), await assigned.text()).toBe(200);
    expect((await routeState(admin, afternoonRoute)).vehicle?.id).toBe(
      afternoonVehicle.id,
    );
  } finally {
    await Promise.all(clients.map((client) => client.dispose()));
  }
});
