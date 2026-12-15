BEGIN;

ALTER TABLE "Route" RENAME COLUMN "pickupWindowStart" TO "tripWindowStart";
ALTER TABLE "Route" RENAME COLUMN "pickupWindowEnd" TO "tripWindowEnd";

ALTER TABLE "ProposedRideChange" RENAME COLUMN "pickupWindowStart" TO "tripWindowStart";
ALTER TABLE "ProposedRideChange" RENAME COLUMN "pickupWindowEnd" TO "tripWindowEnd";

ALTER TABLE "RideSeries" RENAME COLUMN "pickupWindowStartOffsetMs" TO "tripWindowStartOffsetMs";
ALTER TABLE "RideSeries" RENAME COLUMN "pickupWindowEndOffsetMs" TO "tripWindowEndOffsetMs";

COMMIT;
