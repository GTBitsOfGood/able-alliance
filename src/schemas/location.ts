import { z } from "zod";

export const locationSchema = z.object({
  name: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export type LocationInput = z.infer<typeof locationSchema>;

export const locationUpdateSchema = locationSchema
  .pick({ name: true })
  .strict();

export type LocationUpdateInput = z.infer<typeof locationUpdateSchema>;

export const favoriteLocationSchema = z
  .object({
    locationId: z.uuid(),
    favorite: z.boolean(),
  })
  .strict();

export type FavoriteLocationInput = z.infer<typeof favoriteLocationSchema>;
