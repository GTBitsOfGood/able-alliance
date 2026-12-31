import { NextResponse } from "next/server";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import { getAdminChatSummaries } from "@/services/messages";

export async function GET() {
  const { response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;
  try {
    return NextResponse.json(await getAdminChatSummaries());
  } catch (error) {
    return errorResponse(error);
  }
}
