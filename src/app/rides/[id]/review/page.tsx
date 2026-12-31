import { getUserFromRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";
import RideReview from "@/components/rides/RideReview";

export default async function ReviewRidePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const user = await getUserFromRequest();

  return <RideReview routeId={id} admin={isAdmin(user.activeType)} />;
}
