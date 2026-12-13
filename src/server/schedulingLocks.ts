import { Prisma } from "@db/generated/client";

export type SchedulingResources = { driverId: string; vehicleId: string };

// Lock drivers before vehicles, each in ID order, before checking availability.
// NO KEY UPDATE lets unrelated foreign key references (e.g. audit actors) proceed.
export async function lockSchedulingResources(
  tx: Prisma.TransactionClient,
  resources: SchedulingResources[],
) {
  if (!resources.length) return;

  const ids = (key: keyof SchedulingResources) =>
    Prisma.join(
      resources.map((resource) => Prisma.sql`${resource[key]}::uuid`),
    );

  await tx.$queryRaw`SELECT id FROM "User" WHERE id IN (${ids("driverId")}) ORDER BY id FOR NO KEY UPDATE`;
  await tx.$queryRaw`SELECT id FROM "Vehicle" WHERE id IN (${ids("vehicleId")}) ORDER BY id FOR NO KEY UPDATE`;
}
