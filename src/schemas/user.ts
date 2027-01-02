import { z } from "zod";
import { UserType } from "@db/generated/enums";

export const eligibilityEndDateSchema = z.iso.date().nullable().optional();

export const userTypesSchema = z
  .array(z.enum(UserType))
  .min(1, "Assign at least one role")
  .max(4)
  .refine(
    (roles) => new Set(roles).size === roles.length,
    "Roles must be unique",
  );

export const notificationSettingsSchema = z.object({
  driverAssigned: z.boolean().optional(),
  driverEnRoute: z.boolean().optional(),
  rideCancelled: z.boolean().optional(),
  rideAssigned: z.boolean().optional(),
  rideCompleted: z.boolean().optional(),
  rideDelayed: z.boolean().optional(),
  newMessageFromDriver: z.boolean().optional(),
});

export const baseUserSchema = z
  .object({
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
    preferredName: z.string().optional(),
    // GT Account username (the CAS `cas:user` value) — the primary identity for
    // CAS login. Required: a user provisioned without one can never log in.
    username: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, "username is required")
      .regex(/^[a-z0-9]+$/i, "username must be alphanumeric"),
    email: z
      .string()
      .trim()
      .check(z.email({ error: "Enter a valid email address" })),
    types: userTypesSchema,
    settings: notificationSettingsSchema.optional(),
  })
  .strict();

export const userProfilePatchSchema = baseUserSchema
  .pick({ firstName: true, lastName: true, settings: true })
  .partial()
  .extend({
    firstName: baseUserSchema.shape.firstName
      .trim()
      .min(1, "First name is required")
      .optional(),
    lastName: baseUserSchema.shape.lastName
      .trim()
      .min(1, "Last name is required")
      .optional(),
    preferredName: z.string().max(100).nullable().optional(),
  });

export const studentSchema = baseUserSchema.extend({
  studentInfo: z
    .object({
      notes: z.string().optional(),
      eligibilityEndDate: eligibilityEndDateSchema,
      accessibilityNeeds: z.array(z.string().min(1)).optional(),
    })
    .default({}),
});

export type BaseUserInput = z.infer<typeof baseUserSchema>;
export type StudentInput = z.infer<typeof studentSchema>;
