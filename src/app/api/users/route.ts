import { db } from "@db";
import { hasAdminType, isAdmin } from "@/utils/userTypes";
import { UserType } from "@db/generated/enums";
import { z } from "zod";
import { NextRequest, NextResponse } from "next/server";
import {
  errorResponse,
  authorizeRequest,
  readJsonObjectBody,
} from "@/lib/apiRoute";
import { createUser, getUsers } from "@/services/users";
import {
  baseUserSchema,
  studentSchema,
  type StudentInput,
} from "@/schemas/user";
import { HTTP_STATUS_CODE } from "@/constants/http";
import { findInvalidAccommodations } from "@/services/accommodations";
import { ArgumentError, ForbiddenError } from "@/utils/errors";

export async function GET(request: NextRequest) {
  const { response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  try {
    const searchParams = request.nextUrl.searchParams;
    //so you can filter by the type of user
    const type = searchParams.get("type");
    const parsedType = type ? z.enum(UserType).safeParse(type) : null;
    if (parsedType && !parsedType.success)
      throw new ArgumentError("Invalid user type");
    const users = await getUsers(parsedType?.data);
    if (parsedType?.data === UserType.Student) {
      const latestRides = await db.route.groupBy({
        by: ["studentId"],
        where: {
          studentId: { in: users.map(({ id }) => id) },
          status: "Completed",
          scheduledPickupTime: { lte: new Date() },
        },
        _max: { scheduledPickupTime: true },
      });
      const latestRideByStudent = new Map(
        latestRides.map((ride) => [
          ride.studentId,
          ride._max.scheduledPickupTime,
        ]),
      );

      return NextResponse.json(
        users.map((student) => ({
          ...student,
          latestRide: latestRideByStudent.get(student.id) ?? null,
        })),
        { status: HTTP_STATUS_CODE.OK },
      );
    }

    return NextResponse.json(users, { status: HTTP_STATUS_CODE.OK });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  const { user, response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  try {
    const body = await readJsonObjectBody(request);
    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : body.username;
    const userData = {
      ...body,
      username,
    };
    let parsed;

    if (Array.isArray(body.types) && body.types.includes(UserType.Student)) {
      parsed = studentSchema.safeParse(userData);
    } else {
      parsed = baseUserSchema.safeParse(userData);
    }

    if (!parsed.success) {
      return errorResponse(parsed.error);
    }

    if (user.activeType !== UserType.SuperAdmin && hasAdminType(parsed.data)) {
      return errorResponse(new ForbiddenError());
    }

    const data = parsed.data;
    const studentInfo = data.types.includes(UserType.Student)
      ? (data as StudentInput).studentInfo
      : undefined;
    if (studentInfo?.accessibilityNeeds?.length) {
      const invalid = await findInvalidAccommodations(
        studentInfo.accessibilityNeeds,
      );
      if (invalid.length) {
        return errorResponse(
          new ArgumentError(`Invalid accommodations: ${invalid.join(", ")}`),
        );
      }
    }
    const created = await createUser(
      {
        firstName: data.firstName,
        lastName: data.lastName,
        preferredName: data.preferredName,
        username: data.username,
        email: data.email,
        types: data.types,
        settings: { create: data.settings ?? {} },
        ...(studentInfo
          ? {
              studentInfo: {
                create: {
                  notes: studentInfo.notes,
                  eligibilityEndDate: studentInfo.eligibilityEndDate
                    ? new Date(studentInfo.eligibilityEndDate)
                    : null,
                  accessibilityNeeds: {
                    connect: (studentInfo.accessibilityNeeds ?? []).map(
                      (label) => ({ label }),
                    ),
                  },
                },
              },
            }
          : {}),
      },
      user.userId,
    );
    return NextResponse.json(created, { status: HTTP_STATUS_CODE.CREATED });
  } catch (error) {
    return errorResponse(error);
  }
}
