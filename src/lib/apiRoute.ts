import "server-only";
import { db } from "@db";
import { auth } from "@/auth";
import { hasUserType } from "@/utils/userTypes";
import { type User } from "@db/generated/browser";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { type ApiErrorResponse } from "@/schemas/api";
import { ArgumentError, HttpError, InternalError } from "@/utils/errors";
import { HTTP_STATUS_CODE } from "@/utils/consts";
import { Status } from "@db/generated/enums";

export type AuthUser = Pick<User, "types"> & {
  activeType: User["types"][number];
} & { userId: User["id"] };

export async function getUserFromRequest(): Promise<AuthUser> {
  const session = await auth();
  if (
    !session ||
    !session.user ||
    !session.user.userId ||
    !session.user.activeType
  ) {
    throw new Error("Invalid session or missing user info");
  }

  const dbUser = await db.user.findUnique({
    where: { id: session.user.userId },
    select: { status: true, types: true },
  });
  if (!dbUser || dbUser.status === Status.archived) {
    throw new Error("Account is archived or no longer exists");
  }
  if (!hasUserType(dbUser, session.user.activeType)) {
    throw new Error("Active role is no longer assigned");
  }
  return {
    userId: session.user.userId,
    activeType: session.user.activeType,
    types: dbUser.types,
  };
}

type Authorization =
  | { user: AuthUser; response?: never }
  | { user?: never; response: NextResponse };

/** Each endpoint supplies its own active-role permission check. */
export async function authorizeRequest(
  allowed?: (user: AuthUser) => boolean,
): Promise<Authorization> {
  let user: AuthUser;
  try {
    user = await getUserFromRequest();
  } catch {
    return {
      response: errorResponse(
        new HttpError(HTTP_STATUS_CODE.UNAUTHORIZED, "Unauthorized"),
      ),
    };
  }

  if (allowed && !allowed(user)) {
    return {
      response: errorResponse(
        new HttpError(HTTP_STATUS_CODE.FORBIDDEN, "Forbidden"),
      ),
    };
  }

  return { user };
}

export async function readJsonBody(
  request: Request,
  message = "Invalid JSON body",
): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ArgumentError(message);
  }
}

/** For handlers that validate individual fields after requiring a JSON object. */
export async function readJsonObjectBody(
  request: Request,
  message = "Invalid JSON body",
): Promise<Record<string, unknown>> {
  const body = await readJsonBody(request, message);
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ArgumentError("Invalid request body");
  }
  return body as Record<string, unknown>;
}

export function errorResponse(error: unknown): NextResponse<ApiErrorResponse> {
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        error: "Invalid request.",
        details: error.issues.map(({ path, message }) =>
          path.length ? `${path.join(".")}: ${message}` : message,
        ),
      },
      { status: HTTP_STATUS_CODE.BAD_REQUEST },
    );
  }

  if (error instanceof HttpError && !(error instanceof InternalError)) {
    return NextResponse.json(
      { error: error.message, details: error.details },
      { status: error.statusCode },
    );
  }

  console.error("API error", error);
  return NextResponse.json(
    { error: "Internal server error" },
    { status: HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR },
  );
}
