import React, { ButtonHTMLAttributes, ReactNode, CSSProperties } from "react";
import type { IconProps } from "@/utils/design-system/types/types";

import { useResponsive } from "@/utils/design-system/hooks/useResponsive";
import { getSizeFromBreakpoint } from "@/utils/design-system/breakpoints/breakpoints";
import BogIcon from "@/components/BogIcon/BogIcon";

interface BogButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The type of the button. Values are "primary", "secondary", or "tertiary" */
  variant?: "primary" | "secondary" | "tertiary";
  /** The size of the button. Values are "small", "medium", "large", or "responsive" which
   * makes the button automatically resize with the screen. */
  size?: "small" | "medium" | "large" | "responsive";
  /**
   * The icon to display in the button.
   * This is an object containing the React node of the icon
   * to display and whether to place it on the left or right side
   * of the button.
   * */
  iconProps?: IconProps;
  /** The name of the data this button represents for forms. */
  name?: string;
  /** The value of the data this button represents for forms. */
  value?: string;
  /** The content that appears inside the button. */
  children: ReactNode;
  /** Additional class names to apply styles to the button. Use Tailwind utility classes. */
  className?: string;
  /** Additional CSS styles to apply to the button. */
  style?: CSSProperties;
  /** Whether the button is disabled or not */
  disabled?: boolean;
}

export default function BogButton({
  variant = "primary",
  size = "responsive",
  iconProps,
  name,
  value,
  children,
  className = "",
  ...props
}: BogButtonProps) {
  const breakpoint = useResponsive();
  const responsiveSize =
    size === "responsive" ? getSizeFromBreakpoint(breakpoint) : size;

  return (
    <button
      className={`inline-block h-fit cursor-pointer rounded-sm font-paragraph ${styles[variant] ?? ""} ${styles[responsiveSize] ?? ""} ${className ?? ""}`}
      name={name}
      value={value}
      {...props}
    >
      <div className="flex h-fit items-center justify-center gap-[0.4rem]">
        {iconProps && iconProps.position === "left" && (
          <BogIcon {...iconProps.iconProps} />
        )}
        {children}
        {iconProps && iconProps.position === "right" && (
          <BogIcon {...iconProps.iconProps} />
        )}
      </div>
    </button>
  );
}

const styles = {
  small: "p-[0.4rem] text-mobile-small desktop:text-desktop-small",
  medium: "p-[0.8rem] text-mobile-paragraph-2 desktop:text-desktop-paragraph-2",
  large:
    "py-[0.8rem] px-[1.2rem] text-mobile-paragraph-1 desktop:text-desktop-paragraph-1",
  primary:
    "bg-brand-text text-white enabled:hover:bg-brand-hover enabled:active:bg-brand-text disabled:cursor-not-allowed disabled:bg-grey-fill-weak disabled:text-grey-off-state",
  secondary: `border border-brand-stroke-strong bg-white text-brand-text enabled:hover:border-brand-hover
      enabled:hover:text-brand-hover enabled:active:border-brand-stroke-strong enabled:active:text-brand-hover
      disabled:cursor-not-allowed disabled:border-grey-stroke-weak disabled:text-grey-off-state`,
  tertiary:
    "bg-transparent text-brand-text enabled:hover:text-brand-hover enabled:active:text-brand-text disabled:cursor-not-allowed disabled:text-grey-off-state",
};
