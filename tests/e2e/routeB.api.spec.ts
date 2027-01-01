/**
 * Route B, UI-agnostic. Every step is an HTTP call; if this is red the backend
 * is broken regardless of what the pages do.
 *
 *   student  POST /api/routes           Requested
 *   admin    POST /api/routes/schedule  Scheduled
 *   driver   POST /api/routes/start     En-route
 *   driver   POST /api/routes/arrive    Arrived
 *   driver   POST /api/routes/pickup    Pickedup
 *   driver   POST /api/routes/complete  Completed
 */
import { test, expect } from "./fixtures";
import { TRIP_WINDOW_DEFAULT_MINUTES } from "@/constants/ridePolicy";
import { LOCATIONS } from "./seed";
import { servicePickupTime, assignmentShiftId } from "./routeTestHelpers";

const MINUTE = 60 * 1000;

test("route B: driver start → pickup → dropoff", async ({ apiAs }) => {
  const student = await apiAs("student");
  const admin = await apiAs("admin");
  const driver = await apiAs("driver");

  // Different locations from the UI flow so the two never look alike in the admin table.
  const pickup = servicePickupTime("13:00");
  const create = await student.post("/api/routes", {
    data: {
      pickupLocation: LOCATIONS.studentCenter.id,
      dropoffLocation: LOCATIONS.techSquare.id,
      scheduledPickupTime: pickup.toISOString(),
      tripWindowStart: new Date(
        pickup.getTime() - TRIP_WINDOW_DEFAULT_MINUTES * MINUTE,
      ).toISOString(),
      tripWindowEnd: new Date(
        pickup.getTime() + TRIP_WINDOW_DEFAULT_MINUTES * MINUTE,
      ).toISOString(),
    },
  });
  expect(create.status(), await create.text()).toBe(201);
  const { id: routeId, status } = (await create.json()) as {
    id: string;
    status: string;
  };
  expect(status).toBe("Requested");

  const step = async (
    who: typeof driver,
    path: string,
    body: Record<string, string>,
    expected: string,
  ) => {
    const res = await who.post(path, { data: body });
    expect(res.status(), `${path}: ${await res.text()}`).toBe(200);
    expect(((await res.json()) as { status: string }).status).toBe(expected);
  };

  const scheduled = await admin.post("/api/routes/schedule", {
    data: { routeId, shiftId: await assignmentShiftId(admin, routeId) },
  });
  expect(
    scheduled.status(),
    `/api/routes/schedule: ${await scheduled.text()}`,
  ).toBe(200);
  expect(((await scheduled.json()) as { status: string }).status).toBe(
    "Scheduled",
  );
  const prematureArrival = await driver.post("/api/routes/arrive", {
    data: { routeId },
  });
  expect(prematureArrival.status()).toBe(409);
  for (const path of ["/api/routes/pickup", "/api/routes/missing"]) {
    const rejected = await driver.post(path, { data: { routeId } });
    expect(rejected.status(), await rejected.text()).toBe(409);
  }
  await step(driver, "/api/routes/start", { routeId }, "EnRoute");
  for (const path of ["/api/routes/pickup", "/api/routes/missing"]) {
    const rejected = await driver.post(path, { data: { routeId } });
    expect(rejected.status(), await rejected.text()).toBe(409);
  }

  for (const unauthorized of [student, admin]) {
    const arrival = await unauthorized.post("/api/routes/arrive", {
      data: { routeId },
    });
    expect(arrival.status()).toBe(403);
  }
  await step(driver, "/api/routes/arrive", { routeId }, "Arrived");
  const duplicateArrival = await driver.post("/api/routes/arrive", {
    data: { routeId },
  });
  expect(duplicateArrival.status()).toBe(409);
  await step(driver, "/api/routes/pickup", { routeId }, "Pickedup");
  await step(driver, "/api/routes/complete", { routeId }, "Completed");

  // Student, driver, and admin all see the completed final state.
  for (const [label, who] of [
    ["student", student],
    ["driver", driver],
    ["admin", admin],
  ] as const) {
    const readBack = await who.get(`/api/routes?id=${routeId}`);
    const body = await readBack.text();
    expect(readBack.status(), `${label}: ${body}`).toBe(200);
    expect((JSON.parse(body) as { status: string }).status).toBe("Completed");
  }
});
