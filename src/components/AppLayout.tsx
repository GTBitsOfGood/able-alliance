"use client";

import { useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import StudentDriverNavbar from "@/components/StudentDriverNavbar";
import AdminSidebar from "@/components/admin/AdminSidebar";
import RoleSwitcher from "@/components/RoleSwitcher";
import AdminRidesProvider from "@/components/admin/rides/AdminRidesProvider";
import { UserType } from "@db/generated/enums";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();

  // The login page is outside the authenticated check, including for
  // signed-in users while its redirect is resolving
  if (pathname === "/login") return <>{children}</>;

  const userType = session?.user?.activeType;
  const hasSession = Boolean(session?.user);
  const isAdmin =
    hasSession &&
    (userType === UserType.Admin || userType === UserType.SuperAdmin);

  // Initial loading has no session. During a session update, keep the existing
  // layout and switcher mounted until navigation to the new role completes.
  if (status === "loading" && !hasSession) {
    return null;
  }

  // A role switch updates the session before the full navigation completes.
  // Admin pages must never render outside their role's provider.
  if (!isAdmin && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    return null;
  }

  if (isAdmin) {
    return (
      <AdminRidesProvider>
        <div className="fixed inset-0 flex h-dvh overflow-hidden max-desktop:flex-col">
          <AdminSidebar />
          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain">
            {children}
          </main>
        </div>
        <RoleSwitcher />
      </AdminRidesProvider>
    );
  }

  return (
    <>
      <StudentDriverNavbar />
      {children}
      <RoleSwitcher />
    </>
  );
}
