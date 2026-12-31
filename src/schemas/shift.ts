import { z } from "zod";

const shiftInputSchema = z
  .object({
    driverId: z.uuid(),
    vehicleId: z.uuid(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
  })
  .strict();

export const shiftMutationSchema = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("create"),
      shifts: z.array(shiftInputSchema).min(1).max(100),
    })
    .strict(),
  z
    .object({
      action: z.literal("update"),
      id: z.uuid(),
      expected: shiftInputSchema,
      shift: shiftInputSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("delete"),
      id: z.uuid(),
      expected: shiftInputSchema,
    })
    .strict(),
]);

export type ShiftMutationInput = z.infer<typeof shiftMutationSchema>;
