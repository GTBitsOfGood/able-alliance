import * as React from "react";
import { Badge, type BadgeProps } from "@radix-ui/themes";

import { useResponsive } from "@/utils/design-system/hooks/useResponsive";
import BogIcon from "@/components/BogIcon/BogIcon";
import { getNumericalSizeFromBreakpoint } from "@/utils/design-system/breakpoints/breakpoints";

export type BogChipState = "complete" | "failure" | "in-progress" | "in-review";

export interface BogChipProps extends Omit<
  React.ComponentProps<typeof Badge>,
  "size"
> {
  size?: "1" | "2" | "3" | "responsive";
  color?: BadgeProps["color"];
  highContrast?: boolean;
  asChild?: boolean;
  radius?: BadgeProps["radius"];
  state?: BogChipState;
  style?: React.CSSProperties;
  className?: string;
  children?: React.ReactNode;
  variant?: "solid" | "soft" | "surface" | "outline";
}

const iconPxBySize: Record<"1" | "2" | "3", number> = {
  "1": 12,
  "2": 16,
  "3": 18,
};

const styles = {
  "radius-none": "",
  "variant-soft": "bg-(--background) text-(--foreground)",
  chip: "flex items-center justify-center py-[0.4rem] px-[0.8rem]",
  complete:
    "[--background:var(--color-status-green-fill)] [--foreground:var(--color-status-green-text)]",
  failure:
    "[--background:var(--color-status-red-fill)] [--foreground:var(--color-status-red-text)]",
  "in-progress":
    "[--background:var(--color-status-amber-fill)] [--foreground:var(--color-status-amber-text)]",
  "in-review":
    "[--background:var(--color-status-blue-fill)] [--foreground:var(--color-status-blue-text)]",
  gray: "[--foreground:gray] [--background:rgba(128,128,128,0.05)]",
  gold: "[--foreground:gold] [--background:rgba(255,215,0,0.05)]",
  bronze:
    "[--foreground:rgba(205,127,50,1)] [--background:rgba(205,127,50,0.05)]",
  brown: "[--foreground:brown] [--background:rgba(165,42,42,0.05)]",
  yellow: "[--foreground:yellow] [--background:rgba(255,255,0,0.05)]",
  amber: "[--foreground:rgba(255,191,0,1)] [--background:rgba(255,191,0,0.05)]",
  orange: "[--foreground:orange] [--background:rgba(255,165,0,0.05)]",
  tomato: "[--foreground:tomato] [--background:rgba(255,99,71,0.05)]",
  red: "[--foreground:red] [--background:rgba(255,0,0,0.05)]",
  ruby: "[--foreground:rgba(225,23,99,1)] [--background:rgba(225,23,99,0.05)]",
  crimson: "[--foreground:crimson] [--background:rgba(220,20,60,0.05)]",
  pink: "[--foreground:pink] [--background:rgba(255,192,203,0.05)]",
  plum: "[--foreground:plum] [--background:rgba(221,160,221,0.05)]",
  purple: "[--foreground:purple] [--background:rgba(128,0,128,0.05)]",
  violet: "[--foreground:violet] [--background:rgba(238,130,238,0.05)]",
  iris: "[--foreground:rgba(93,63,211)] [--background:rgba(93,63,211,0.05)]",
  indigo: "[--foreground:indigo] [--background:rgba(75,0,130,0.05)]",
  blue: "[--foreground:blue] [--background:rgba(0,0,255,0.05)]",
  cyan: "[--foreground:cyan] [--background:rgba(0,255,255,0.05)]",
  teal: "[--foreground:teal] [--background:rgba(0,128,128,0.05)]",
  jade: "[--foreground:rgba(0,168,107,1)] [--background:rgba(0,168,107,0.05)]",
  green: "[--foreground:green] [--background:rgba(0,128,0,0.05)]",
  grass: "[--foreground:rgba(52,140,49,1)] [--background:rgba(52,140,49,0.05)]",
  lime: "[--foreground:lime] [--background:rgba(0,255,0,0.05)]",
  mint: "[--foreground:rgba(152,255,152,1)] [--background:rgba(152,255,152,0.05)]",
  sky: "[--foreground:skyblue] [--background:rgba(135,206,235,0.05)]",
  small:
    "h-[2.4rem] [&_:is(p,span,pre,a)]:font-paragraph [&_:is(p,span,pre,a)]:text-mobile-small [&_:is(p,span,pre,a)]:font-semibold desktop:[&_:is(p,span,pre,a)]:text-desktop-small",
  medium:
    "h-[3.2rem] [&_:is(p,span,pre,a)]:font-paragraph [&_:is(p,span,pre,a)]:text-mobile-paragraph-2 [&_:is(p,span,pre,a)]:font-semibold desktop:[&_:is(p,span,pre,a)]:text-desktop-paragraph-2",
  large:
    "h-[3.8rem] text-mobile-paragraph-1 font-paragraph font-semibold desktop:text-desktop-paragraph-1",
  "radius-small": "rounded-[0.1rem]",
  "radius-medium": "rounded-sm",
  "radius-large": "rounded-lg",
  "radius-full": "rounded-2xl",
  "variant-surface":
    "bg-(--background) text-(--foreground) [border:0.1rem_solid_var(--foreground)]",
  "variant-solid": "bg-(--foreground) text-white",
  "variant-outline":
    "bg-transparent text-(--foreground) [border:0.1rem_solid_var(--foreground)]",
  contentContainer: "flex items-center gap-2",
};

const sizeMap: Record<"1" | "2" | "3", string> = {
  "1": styles.small,
  "2": styles.medium,
  "3": styles.large,
};

export default function BogChip({
  asChild,
  children,
  size = "responsive",
  color,
  highContrast = false,
  radius = "full",
  state = undefined,
  className,
  style,
  variant = "soft",
  ...rest
}: BogChipProps) {
  const breakpoint = useResponsive();
  const responsiveSize: "1" | "2" | "3" =
    size === "responsive" ? getNumericalSizeFromBreakpoint(breakpoint) : size;

  const defaultStateChildren: Record<BogChipState, React.ReactNode> = {
    complete: (
      <div className={styles.contentContainer}>
        <BogIcon name="check" size={iconPxBySize[responsiveSize]} />
        <span>Complete</span>
      </div>
    ),
    failure: (
      <div className={styles.contentContainer}>
        <BogIcon name="x" size={iconPxBySize[responsiveSize]} />
        <span>Failure</span>
      </div>
    ),
    "in-progress": (
      <div className={styles.contentContainer}>
        <BogIcon name="warning" size={iconPxBySize[responsiveSize]} />
        <span>In Progress</span>
      </div>
    ),
    "in-review": (
      <div className={styles.contentContainer}>
        <BogIcon name="info" size={iconPxBySize[responsiveSize]} />
        <span>In Review</span>
      </div>
    ),
  };

  const content = state ? defaultStateChildren[state] : children;

  return (
    <Badge
      asChild={asChild}
      highContrast={highContrast}
      radius={radius}
      className={`${styles.chip ?? ""} ${!state && !color ? "[--foreground:var(--color-grey-text-strong)]" : ""} ${sizeMap[responsiveSize] ?? ""} ${radius ? styles[`radius-${radius}`] : ""} ${state ? styles[state] : ""} ${color ? styles[color] : ""} ${styles[`variant-${variant ?? "soft"}`] ?? ""} ${className ?? ""}`}
      style={style}
      {...rest}
    >
      {content}
    </Badge>
  );
}
