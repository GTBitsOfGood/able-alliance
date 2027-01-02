import type { ReactNode } from "react";
import DashboardNavigation from "@/components/admin/dashboard/DashboardNavigation";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className="flex min-h-full min-w-0 flex-1 flex-col gap-[2.4rem] px-(--layout-admin-pad-x) py-(--layout-content-pad-y)
        font-paragraph text-mobile-paragraph-2 text-grey-text-strong"
    >
      <h1 className="font-heading text-mobile-display desktop:text-desktop-display">
        Dashboard
      </h1>
      <DashboardNavigation />
      {children}
    </div>
  );
}
