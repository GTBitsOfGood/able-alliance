export async function reviewRideChange(
  routeId: string,
  changeId: string,
  action: "accept" | "decline",
) {
  const response = await fetch(`/api/routes/${routeId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, changeId }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? "Unable to review changes");
  }
}
