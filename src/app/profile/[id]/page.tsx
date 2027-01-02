import { isAdmin } from "@/utils/userTypes";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { driverProfileResponse, getUserById } from "@/services/users";
import { NotFoundError } from "@/utils/errors";
import { ProfileView } from "@/components/profile/ProfileView";
import { UserType } from "@db/generated/enums";

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user) {
    redirect("/login");
  }

  const { id: targetId } = await params;
  const viewerId = session.user.userId;
  const viewerType = session.user.activeType;

  const canView =
    viewerId === targetId ||
    viewerType === UserType.Driver ||
    isAdmin(viewerType);

  if (!canView) {
    redirect("/"); // default redirect to home if not allowed
  }

  const data = await getUserById(targetId).catch((error) => {
    if (error instanceof NotFoundError) return null;
    throw error;
  });

  if (!data) redirect("/");

  const isOwnProfile = viewerId === targetId;
  const user =
    viewerType === UserType.Driver && !isOwnProfile
      ? driverProfileResponse(data)
      : data;

  return (
    <ProfileView
      key={`${targetId}:${viewerType}`}
      user={user}
      viewerType={viewerType}
      isOwnProfile={isOwnProfile}
    />
  );
}
