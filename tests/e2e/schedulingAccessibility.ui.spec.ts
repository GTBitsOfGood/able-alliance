/**
 * Scheduling accessibility through the pages. An inaccessible shift is excluded and leaves the requested ride in the admin table.
 */
import { RouteStatus, VehicleAccessibility } from "@db/generated/enums";
import { test, expect } from "./fixtures";
import {
  createDriver,
  createRide,
  createStudent,
  createVehicle,
  futureSlot,
  openScheduleModal,
  routeState,
  modalDropdown,
  studentApi,
} from "./schedulingTestHelpers";

test("scheduling accessibility: inaccessible shift is excluded (UI)", async ({
  apiAs,
  pageAs,
  playwright,
  diag,
}) => {
  test.setTimeout(90_000);

  const adminApi = await apiAs("admin");
  const pickup = futureSlot(37, "11:00");
  const vehicle = await createVehicle(
    adminApi,
    "uiinaccessible",
    VehicleAccessibility.None,
  );
  const driver = await createDriver(
    adminApi,
    "uiaccessdriver",
    pickup,
    vehicle,
  );
  const accessible = await createDriver(
    adminApi,
    "accessible",
    pickup,
    await createVehicle(adminApi, "liftvan", VehicleAccessibility.Wheelchair),
  );
  const student = await createStudent(adminApi, "uiwheelchair", ["Wheelchair"]);
  const studentClient = await studentApi(playwright, student);

  try {
    const routeId = await createRide(studentClient, pickup);
    const admin = await pageAs("admin");
    await admin.goto("/admin/rides");

    const { dialog, row } = await openScheduleModal(admin, routeId);
    await (await modalDropdown(dialog, "Choose a driver")).click();
    await expect(
      admin.getByRole("menuitem", {
        name: `${accessible.lastName}, ${accessible.firstName}`,
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      admin.getByRole("menuitem", {
        name: `${driver.lastName}, ${driver.firstName}`,
        exact: true,
      }),
    ).toHaveCount(0);
    await admin.keyboard.press("Escape");
    await expect(row).toHaveCount(1);
    expect(await routeState(adminApi, routeId)).toMatchObject({
      status: RouteStatus.Requested,
      driver: null,
      vehicle: null,
    });
    expect(diag.apiFailures).toHaveLength(0);
  } finally {
    await studentClient.dispose();
  }
});
