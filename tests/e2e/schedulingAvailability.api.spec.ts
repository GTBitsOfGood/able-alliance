/**
 * Scheduling availability, UI-agnostic. Assignments honor driver shifts and
 * include travel time between consecutive rides.
 */
import { estDateKey } from "@/utils/dateEst";
import type { AvailableShiftsResponse } from "@/types/api";
import type { ShiftPlanner } from "@/types/shifts";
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
    const firstAssignment = await schedule(admin, firstRoute, driver.shiftId);
    expect(firstAssignment.status(), await firstAssignment.text()).toBe(200);

    const tooSoon = new Date(firstPickup.getTime() + 8 * 60_000);
    const travelRoute = await createRide(clients[1], tooSoon, {
      pickup: LOCATIONS.exhibitionHall.id,
      dropoff: LOCATIONS.techSquare.id,
    });
    const travelConflict = await schedule(admin, travelRoute, driver.shiftId);
    const travelBody = (await travelConflict.json()) as {
      details?: string[];
    };
    expect(travelConflict.status()).toBe(409);
    expect(travelBody.details?.join(" ")).toMatch(/already driving/i);
    expect((await routeState(admin, travelRoute)).status).toBe("Requested");

    const offShiftRoute = await createRide(clients[2], futureSlot(31, "12:00"));
    const offShift = await schedule(admin, offShiftRoute, driver.shiftId);
    const offShiftBody = (await offShift.json()) as {
      details?: string[];
    };
    expect(offShift.status()).toBe(409);
    expect(offShiftBody.details?.join(" ")).toMatch(/shift does not cover/i);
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
      `/api/shifts/planner?week=${estDateKey(firstPickup)}`,
    );
    expect(response.status(), await response.text()).toBe(200);
    const planner: ShiftPlanner = await response.json();
    const shifts = planner.shifts.filter(
      (shift) => shift.driver.id === driver.id,
    );
    expect(shifts).toHaveLength(2);
    expect((await routeState(admin, firstRoute)).shiftId).toBe(shifts[0].id);
    const availableResponse = await admin.get(
      `/api/routes/${afternoonRoute}/available-shifts`,
    );
    expect(availableResponse.status(), await availableResponse.text()).toBe(
      200,
    );
    const available: AvailableShiftsResponse = await availableResponse.json();
    expect(available.shifts.map((shift) => shift.id)).toContain(shifts[1].id);
    const offShiftResponse = await admin.get(
      `/api/routes/${offShiftRoute}/available-shifts`,
    );
    expect(offShiftResponse.status(), await offShiftResponse.text()).toBe(200);
    const offShiftOptions: AvailableShiftsResponse =
      await offShiftResponse.json();
    expect(
      offShiftOptions.shifts.map((shift) => shift.driver.id),
    ).not.toContain(driver.id);
    const assigned = await admin.post("/api/routes/schedule", {
      data: { routeId: afternoonRoute, shiftId: shifts[1].id },
    });
    expect(assigned.status(), await assigned.text()).toBe(200);
    expect((await routeState(admin, afternoonRoute)).shift?.vehicle?.id).toBe(
      afternoonVehicle.id,
    );
  } finally {
    await Promise.all(clients.map((client) => client.dispose()));
  }
});
