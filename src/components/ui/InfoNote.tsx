import type { ReactNode } from "react";
import { InfoIcon } from "@phosphor-icons/react";
import { ICON_SIZES } from "@/styles/iconSizes";

export default function InfoNote({
  children,
  className = "",
  inline = false,
}: {
  children: ReactNode;
  className?: string;
  inline?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-[0.8rem] rounded-[0.4rem] border-l-[0.3rem] border-l-brand-text bg-brand-fill
        px-[1.1rem] py-[0.9rem] compact-form:gap-4 compact-form:px-[1.4rem] compact-form:py-[1.2rem] ${className}`}
    >
      <InfoIcon
        size={ICON_SIZES.inline}
        aria-hidden="true"
        className="shrink-0 text-brand-text"
      />
      <div
        className={`flex font-paragraph text-[1.2rem] leading-[1.6rem] font-normal text-grey-text-strong compact-form:text-[1.4rem] compact-form:leading-[1.9rem] [&>p]:m-0 [&>p]:[font:inherit] ${inline ? "flex-row flex-wrap gap-x-[0.4rem] gap-y-[0.3rem]" : "flex-col gap-[0.3rem]"}`}
      >
        {children}
      </div>
    </div>
  );
}
