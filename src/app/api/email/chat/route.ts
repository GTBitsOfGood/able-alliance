import {
  HttpError,
  NotFoundError,
  ForbiddenError,
  UnauthorizedError,
} from "@/utils/errors";
import { errorResponse } from "@/lib/apiRoute";
import { after, NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { idSchema } from "@/schemas/id";
import { getEmailRoute } from "@/services/emails";
import { isUserActive } from "@/services/users";
import { sendNewMessageFromDriver } from "@/lib/email/email";
import { getRouteMessage } from "@/services/messages";
import { emitToast } from "@/lib/notifications/emitToast";
import { RIDE_NOTIFICATIONS } from "@/constants/notifications";
import { UserType } from "@db/generated/enums";

const requestSchema = z.object({
  routeId: idSchema,
  messageId: idSchema,
});

export async function POST(req: NextRequest) {
  let userId: string;

  try {
    const authorization = req.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) throw new Error("Missing token");

    const claims = jwt.verify(
      authorization.slice(7),
      process.env.NEXTAUTH_SECRET!,
      {
        algorithms: ["HS256"],
      },
    );

    userId = z.object({ userId: z.string() }).parse(claims).userId;
  } catch {
    return errorResponse(new UnauthorizedError());
  }

  const body = requestSchema.safeParse(await req.json().catch(() => null));

  if (!body.success) {
    return errorResponse(body.error);
  }

  const { routeId, messageId } = body.data;

  try {
    const route = await getEmailRoute(routeId);

    if (route?.shift?.driverId !== userId) {
      return errorResponse(new ForbiddenError());
    }

    if (!(await isUserActive(userId))) {
      return errorResponse(new ForbiddenError());
    }

    const message = await getRouteMessage(routeId, messageId);

    if (
      !message ||
      message.senderId !== userId ||
      message.senderType !== UserType.Driver
    ) {
      return errorResponse(new NotFoundError("Message not found"));
    }

    // Start both deliveries independently. Track the toast after the response
    // so a slow websocket service never delays email or its HTTP result.
    const toastDelivery = emitToast(
      route.student.id,
      UserType.Student,
      RIDE_NOTIFICATIONS.driverMessage(message.text),
    );
    after(() => toastDelivery);

    await sendNewMessageFromDriver(routeId, messageId);

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Driver-message email failed:", error);

    return errorResponse(new HttpError(500, "Email notification failed"));
  }
}
