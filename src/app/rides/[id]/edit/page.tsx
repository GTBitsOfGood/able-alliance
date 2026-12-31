import { RideForm } from "@/components/rides/RideForm";
import { getUserFromRequest } from "@/lib/apiRoute";
import { isAdmin } from "@/utils/userTypes";

export default async function EditRidePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  const user = await getUserFromRequest();

  return <RideForm editId={id} admin={isAdmin(user.activeType)} />;
}
