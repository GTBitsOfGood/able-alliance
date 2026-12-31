"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { UserType } from "@db/generated/enums";

export default function Home() {
  const router = useRouter();
  const { data: session, status } = useSession();
  const userType = session?.user?.activeType;

  useEffect(() => {
    if (status === "loading") return;
    if (userType === UserType.Admin || userType === UserType.SuperAdmin) {
      router.replace("/admin");
    } else if (userType === UserType.Student || userType === UserType.Driver) {
      router.replace("/rides");
    }
  }, [status, userType, router]);

  return null;
}
