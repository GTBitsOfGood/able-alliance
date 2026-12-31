import { HttpError } from "@/utils/errors";
import { apiErrorResponseSchema } from "@/schemas/api";

/** Checks HTTP status and returns the response without reading a successful body. */
export async function apiRequest(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const response = await fetch(url, options);

  if (!response.ok) {
    const body: unknown = await response.json().catch((error) => {
      if (
        options.signal?.aborted ||
        (error instanceof Error && error.name === "AbortError")
      ) {
        throw error;
      }
      // Non-JSON errors fall back to the HTTP status.
    });
    const parsed = apiErrorResponseSchema.safeParse(body);
    const message = parsed.success
      ? parsed.data.error
      : `${response.status} ${response.statusText}`.trim();
    const details = parsed.success ? (parsed.data.details ?? []) : [];

    throw new HttpError(
      response.status,
      [message, ...details].join(" "),
      details,
    );
  }

  return response;
}

/** Reads JSON after status checking. T is an annotation, not runtime validation. */
export async function apiRequestJson<T = unknown>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await apiRequest(url, options);
  return response.json();
}
