import { z } from "zod";

export const apiErrorResponseSchema = z.object({
  error: z.string().trim().min(1),
  details: z.array(z.string()).optional(),
});

export type ApiErrorResponse = z.infer<typeof apiErrorResponseSchema>;
