import { ArgumentError } from "@/utils/errors";
import { NextRequest, NextResponse } from "next/server";
import { getAuditEntries, isAuditAction, isAuditEntityType } from "@db/audit";
import { errorResponse, authorizeRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";

export async function GET(request: NextRequest) {
  const { response } = await authorizeRequest((user) =>
    isAdmin(user.activeType),
  );
  if (response) return response;

  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number.parseInt(params.get("page") ?? "1", 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number.parseInt(params.get("pageSize") ?? "50", 10) || 50),
  );
  const entityType = params.getAll("entityType");
  const action = params.getAll("action");
  const query: Parameters<typeof getAuditEntries>[0] = { page, pageSize };
  const entityId = params.get("entityId");
  if (entityId) query.entityId = entityId;

  if (entityType.length) {
    if (!entityType.every(isAuditEntityType)) {
      return errorResponse(new ArgumentError("Invalid entity type"));
    }
    query.entityType = entityType;
  }
  if (action.length) {
    if (!action.every(isAuditAction)) {
      return errorResponse(new ArgumentError("Invalid audit action"));
    }
    query.action = action;
  }

  try {
    return NextResponse.json(await getAuditEntries(query));
  } catch (error) {
    return errorResponse(error);
  }
}
