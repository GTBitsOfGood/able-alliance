import { redirect } from "next/navigation";
import { auth } from "@/auth";
import LoginContent from "./LoginContent";
import { UserType } from "@db/generated/enums";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) {
    if (
      session.user.activeType === UserType.Admin ||
      session.user.activeType === UserType.SuperAdmin
    ) {
      redirect("/admin");
    }
    if (
      session.user.activeType === UserType.Student ||
      session.user.activeType === UserType.Driver
    ) {
      redirect("/rides");
    }
  }

  return <LoginContent />;
}
