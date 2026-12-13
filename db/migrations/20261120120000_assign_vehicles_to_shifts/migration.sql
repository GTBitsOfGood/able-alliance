BEGIN;

-- Reset legacy scheduling data before introducing dated, vehicle-assigned shifts. This is intentional for production
TRUNCATE TABLE "Message", "ProposedRideChange", "Route", "RideSeries", "Shift";

-- DropForeignKey
ALTER TABLE "Shift" DROP CONSTRAINT "Shift_userId_fkey";

-- DropForeignKey
ALTER TABLE "Route" DROP CONSTRAINT "Route_driverId_fkey";

-- DropForeignKey
ALTER TABLE "Route" DROP CONSTRAINT "Route_vehicleId_fkey";

-- DropIndex
DROP INDEX "Shift_userId_idx";

-- DropIndex
DROP INDEX "Route_driverId_idx";

-- DropIndex
DROP INDEX "Route_vehicleId_idx";

-- AlterTable
ALTER TABLE "Shift" DROP COLUMN "dayOfWeek",
DROP COLUMN "endTime",
DROP COLUMN "startTime",
DROP COLUMN "userId",
ADD COLUMN     "driverId" UUID NOT NULL,
ADD COLUMN     "endsAt" TIMESTAMPTZ(3) NOT NULL,
ADD COLUMN     "startsAt" TIMESTAMPTZ(3) NOT NULL,
ADD COLUMN     "vehicleId" UUID NOT NULL;

-- AlterTable
ALTER TABLE "Route" DROP COLUMN "driverId",
DROP COLUMN "vehicleId",
ADD COLUMN     "shiftId" UUID;

-- CreateIndex
CREATE INDEX "Shift_vehicleId_startsAt_endsAt_idx" ON "Shift"("vehicleId", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "Shift_startsAt_idx" ON "Shift"("startsAt");

-- CreateIndex
CREATE UNIQUE INDEX "Shift_driverId_startsAt_endsAt_key" ON "Shift"("driverId", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "Route_shiftId_idx" ON "Route"("shiftId");

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Route" ADD CONSTRAINT "Route_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;

