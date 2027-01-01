import { ArgumentError, ForbiddenError } from "@/utils/errors";
import { hasAdminType, hasUserType, isAdmin } from "@/utils/userTypes";
import { NextRequest, NextResponse } from "next/server";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { shiftDay, shiftInstant } from "@/utils/shiftCalendar";
import { isValidId } from "@/utils/ids";
import { getUserById, archiveUser, updateUser } from "@/services/users";
import { findInvalidAccommodations } from "@/services/accommodations";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { z } from "zod";
import {
  eligibilityEndDateSchema,
  notificationSettingsSchema,
} from "@/schemas/user";
import { UserType } from "@db/generated/enums";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user: authUser, response } = await authorizeRequest();
  if (response) return response;
  const { id } = await params;
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid user ID"));
  }
  try {
    const week = req.nextUrl.searchParams.get("shiftWeek");
    if (week !== null && !z.iso.date().safeParse(week).success)
      return errorResponse(new ArgumentError("Invalid shift week"));
    const user = await getUserById(
      id,
      week
        ? {
            startsAt: {
              lt: new Date(shiftInstant(shiftDay(week, 7), "00:00")),
            },
            endsAt: { gt: new Date(shiftInstant(week, "00:00")) },
          }
        : undefined,
    );
    // Only allow: Admin/SuperAdmin, or self
    if (isAdmin(authUser.activeType) || user.id === authUser.userId) {
      return NextResponse.json(user, { status: HTTP_STATUS_CODE.OK });
    }
    return errorResponse(new ForbiddenError());
  } catch (error) {
    return errorResponse(error);
  }
}

const studentInfoPatchSchema = z
  .object({
    preferredName: z.string().max(100).nullable().optional(),
    notes: z.string().max(2000).nullable().optional(),
    eligibilityEndDate: eligibilityEndDateSchema,
    accessibilityNeeds: z.array(z.string().min(1)).nullable().optional(),
    settings: notificationSettingsSchema.optional(),
  })
  .strict();

const driverShiftsPatchSchema = z
  .object({
    shifts: z.never().optional(),
    settings: notificationSettingsSchema.optional(),
  })
  .strict();

const settingsPatchSchema = z
  .object({ settings: notificationSettingsSchema.optional() })
  .strict();

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid user ID"));
  }

  const { user: viewer, response } = await authorizeRequest();
  if (response) return response;

  const viewerType = viewer.activeType;
  const viewerId = viewer.userId;

  const isSelf = viewerId === id;
  const viewerIsAdmin = isAdmin(viewerType);

  if (!isSelf && !viewerIsAdmin) {
    return errorResponse(new ForbiddenError());
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return errorResponse(new ArgumentError("Invalid JSON body"));
  }

  try {
    const user = await getUserById(id);
    // Notification settings belong to the account, regardless of role order.
    const settingsPatch = settingsPatchSchema.safeParse(body);
    if (settingsPatch.success && settingsPatch.data.settings !== undefined) {
      const updated = await updateUser(
        id,
        isSelf ? viewer.activeType : user.types[0],
        settingsPatch.data,
        viewerId,
      );
      return NextResponse.json(updated, { status: HTTP_STATUS_CODE.OK });
    }

    const profileRole =
      typeof body === "object" && body !== null && "shifts" in body
        ? UserType.Driver
        : hasUserType(user, UserType.Student)
          ? UserType.Student
          : user.types[0];
    if (!hasUserType(user, profileRole)) {
      return errorResponse(new ArgumentError("User does not have this type"));
    }
    let parsed;
    if (profileRole === UserType.Student) {
      parsed = studentInfoPatchSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse(parsed.error);
      }
      if (parsed.data.eligibilityEndDate !== undefined && !viewerIsAdmin) {
        return errorResponse(
          new ForbiddenError("Only admins can update eligibility end dates"),
        );
      }
      const { accessibilityNeeds } = parsed.data;
      if (accessibilityNeeds && accessibilityNeeds.length > 0) {
        const invalid = await findInvalidAccommodations(accessibilityNeeds);
        if (invalid.length > 0) {
          return errorResponse(
            new ArgumentError(`Invalid accommodations: ${invalid.join(", ")}`),
          );
        }
      }
      const updated = await updateUser(
        id,
        UserType.Student,
        parsed.data,
        viewerId,
      );
      return NextResponse.json(updated, { status: HTTP_STATUS_CODE.OK });
    } else if (profileRole === UserType.Driver) {
      // For drivers, only admins can update shifts
      if (
        !viewerIsAdmin &&
        typeof body === "object" &&
        body !== null &&
        "shifts" in body
      ) {
        return errorResponse(
          new ForbiddenError("Only admins can update driver shifts"),
        );
      }
      parsed = driverShiftsPatchSchema.safeParse(body);
      if (!parsed.success) {
        return errorResponse(parsed.error);
      }
      const updated = await updateUser(
        id,
        UserType.Driver,
        parsed.data,
        viewerId,
      );
      return NextResponse.json(updated, { status: HTTP_STATUS_CODE.OK });
    } else {
      if (!viewerIsAdmin)
        return errorResponse(new ArgumentError("Cannot update this user type"));
      const adminParsed = settingsPatchSchema.safeParse(body);
      if (!adminParsed.success) return errorResponse(adminParsed.error);
      const updated = await updateUser(
        id,
        profileRole,
        adminParsed.data,
        viewerId,
      );
      return NextResponse.json(updated, { status: HTTP_STATUS_CODE.OK });
    }
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { user: authUser, response } = await authorizeRequest();
  if (response) return response;
  const { id } = await params;
  if (!isValidId(id)) {
    return errorResponse(new ArgumentError("Invalid user ID"));
  }
  try {
    const user = await getUserById(id);
    if (
      !isAdmin(authUser.activeType) ||
      (hasAdminType(user) && authUser.activeType !== UserType.SuperAdmin)
    ) {
      return errorResponse(new ForbiddenError());
    }
    if (hasUserType(user, UserType.SuperAdmin)) {
      return errorResponse(
        new ForbiddenError("Super admins cannot be archived"),
      );
    }
    await archiveUser(id, authUser.userId);
    return NextResponse.json(
      { message: "User archived" },
      { status: HTTP_STATUS_CODE.OK },
    );
  } catch (error) {
    return errorResponse(error);
  }
}
