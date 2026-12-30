import type { ReactNode } from "react";

import BogButton from "@/components/BogButton/BogButton";

export default function DashboardReportState({
  loading,
  error,
  refreshError,
  refreshRoutes,
  children,
}: {
  loading: boolean;
  error: string | null;
  refreshError: string | null;
  refreshRoutes: () => void;
  children: ReactNode;
}) {
  if (loading) {
    return (
      <div
        className="grid min-w-0 scroll-mt-(--layout-content-pad-y) justify-items-center gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base px-[1.6rem] py-16 text-center max-tablet:py-[1.6rem]"
        role="status"
      >
        Loading ride statistics…
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid min-w-0 scroll-mt-(--layout-content-pad-y) justify-items-center gap-[1.6rem] rounded-[0.6rem] border border-grey-stroke-weak bg-solid-bg-base px-[1.6rem] py-16 text-center max-tablet:py-[1.6rem]">
        <p role="alert">Unable to load ride statistics.</p>
        <BogButton
          type="button"
          variant="secondary"
          size="small"
          onClick={refreshRoutes}
        >
          Try again
        </BogButton>
      </div>
    );
  }

  return (
    <>
      {refreshError && (
        <p
          role="status"
          className="m-0 text-(length:--text-mobile-paragraph-2) text-grey-text-weak"
        >
          {refreshError}
        </p>
      )}
      {children}
    </>
  );
}
