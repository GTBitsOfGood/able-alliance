"use client";

import DriverRidesView from "@/components/rides/DriverRidesView";
import StudentRidesView from "@/components/rides/StudentRidesView";
import { UserType } from "@db/generated/enums";
import { useSession } from "next-auth/react";

export default function RidesPage() {
  const { data: session, status } = useSession();

  return (
    <div className="flex h-auto min-h-[calc(100dvh-8.8rem)] w-full">
      {status === "loading" ? (
        <main className="mx-auto flex w-full max-w-[113.8rem] min-w-0 flex-1 scrollbar-none flex-col gap-8 overflow-visible bg-solid-bg-base px-[3.2rem] py-[5.4rem] tablet-down:left-0 tablet-down:max-w-none tablet-down:px-[1.6rem] tablet-down:py-[3.2rem] [&::-webkit-scrollbar]:hidden">
          <p className="text-grey-text-weak">Loading…</p>
        </main>
      ) : session?.user?.activeType === UserType.Driver ? (
        <DriverRidesView
          key={session.user.userId}
          userId={session.user.userId}
        />
      ) : session?.user?.activeType === UserType.Student ? (
        <StudentRidesView
          key={session.user.userId}
          userId={session.user.userId}
        />
      ) : null}
    </div>
  );
}
