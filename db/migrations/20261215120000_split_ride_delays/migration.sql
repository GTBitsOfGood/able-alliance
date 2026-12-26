ALTER TABLE "Route" RENAME COLUMN "delayMinutes" TO "studentDelayMinutes";
ALTER TABLE "Route" ADD COLUMN "driverDelayMinutes" INTEGER NOT NULL DEFAULT 0;
