import { HTTP_STATUS_CODE } from "@/constants/http";

export class HttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
    readonly details: string[] = [],
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class ArgumentError extends HttpError {
  constructor(message: string, details: string[] = []) {
    super(HTTP_STATUS_CODE.BAD_REQUEST, message, details);
  }
}

export class UnauthorizedError extends HttpError {
  constructor(message = "Unauthorized", details: string[] = []) {
    super(HTTP_STATUS_CODE.UNAUTHORIZED, message, details);
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = "Forbidden", details: string[] = []) {
    super(HTTP_STATUS_CODE.FORBIDDEN, message, details);
  }
}

export class NotFoundError extends HttpError {
  constructor(message: string, details: string[] = []) {
    super(HTTP_STATUS_CODE.NOT_FOUND, message, details);
  }
}

export class ConflictError extends HttpError {
  constructor(message: string, details: string[] = []) {
    super(HTTP_STATUS_CODE.CONFLICT, message, details);
  }
}

export class InternalError extends HttpError {
  constructor(message = "Internal server error", details: string[] = []) {
    super(HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR, message, details);
  }
}

export class EmailFailedToSendException extends Error {
  code: HTTP_STATUS_CODE = HTTP_STATUS_CODE.INTERNAL_SERVER_ERROR;

  constructor(message = "Failed to send email", options?: ErrorOptions) {
    super(message, options);
    this.name = "EmailFailedToSendException";
  }
}
