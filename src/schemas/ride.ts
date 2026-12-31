import { z } from "zod";
import { idSchema } from "@/schemas/id";
import { recurrenceRequestSchema } from "./rideSeries";
import { RideReviewAction } from "@/types/api";

/** Schema for POST /api/routes only: no status, driver, or vehicle (use schedule for those). */
export const createRouteSchema = z
  .object({
    pickupLocation: idSchema,
    dropoffLocation: idSchema,
    student: idSchema,
    scheduledPickupTime: z.coerce.date(),
    tripWindowStart: z.coerce.date(),
    tripWindowEnd: z.coerce.date(),
  })
  .strict();

export type CreateRouteInput = z.infer<typeof createRouteSchema>;

export const batchRideRequestSchema = z
  .object({
    rides: z
      .array(
        z
          .object({
            pickupLocation: idSchema,
            dropoffLocation: idSchema,
            scheduledPickupTime: z.coerce.date(),
            tripWindowStart: z.coerce.date(),
            tripWindowEnd: z.coerce.date(),
            recurring: recurrenceRequestSchema.optional(),
          })
          .strict(),
      )
      .min(1)
      .max(25),
  })
  .strict();

export type BatchRideRequest = z.infer<typeof batchRideRequestSchema>;

export const editRouteSchema = createRouteSchema.omit({ student: true });

export type EditRouteInput = z.infer<typeof editRouteSchema>;

export const rideReviewSchema = z
  .object({
    action: z.enum(RideReviewAction),
    changeId: idSchema,
  })
  .strict();
