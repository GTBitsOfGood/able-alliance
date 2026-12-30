import * as Tabs from "@radix-ui/react-tabs";
import React from "react";

import { useResponsive } from "@/utils/design-system/hooks/useResponsive";

export type BogTab = {
  label: string;
  content: React.ReactNode;
  /** Optional href — when present the tab should navigate instead of rendering content. */
  href?: string;
};

export interface BogTabsProps extends React.ComponentProps<typeof Tabs.Root> {
  /** The tab value to select by default */
  defaultValue: string;
  /** Map of tab value to BogTab (label/content) */
  tabContents: Record<string, BogTab>;
  /** Responsive size: 1=mobile/tablet, 2=desktop. If not provided, uses useResponsive */
  size?: 1 | 2;
  /** Additional class names for tab styling */
  className?: string;
  /** Additional CSS styles for tab styling */
  style?: React.CSSProperties;
}

function getTabsSizeClass(size: 1 | 2) {
  return size === 2 ? "text-desktop-paragraph-1" : "text-mobile-paragraph-1";
}

export const BogTabs: React.FC<BogTabsProps> = ({
  defaultValue,
  tabContents,
  size,
  className = "",
  style,
  ...rootProps
}) => {
  const breakpoint = useResponsive();
  // Map responsive breakpoint to size if not provided
  const responsiveSize = size ?? (breakpoint === "desktop" ? 2 : 1);

  const rootClass = `w-full flex flex-col font-paragraph ${className}`.trim();
  const listClass = `flex justify-between gap-2 border-b border-b-grey-stroke-weak bg-transparent ${getTabsSizeClass(responsiveSize) ?? ""}`;
  return (
    <Tabs.Root
      defaultValue={defaultValue}
      className={rootClass}
      style={style}
      {...rootProps}
    >
      <Tabs.List className={listClass}>
        {Object.entries(tabContents).map(([value, { label, href }]) => (
          <Tabs.Trigger
            key={value}
            value={value}
            className={`group relative flex cursor-pointer justify-center border-b-2 border-transparent bg-transparent font-normal
                text-grey-text-weak data-[state='active']:border-b-grey-stroke-strong data-[state='active']:font-semibold
                data-[state='active']:text-grey-text-strong ${!href ? "px-5 py-2" : ""}`}
          >
            {href ? (
              <a href={href} className="flex w-full justify-center px-5 py-2">
                <div className="rounded-sm p-1 group-hover:bg-grey-fill-weak">
                  {label}
                </div>
              </a>
            ) : (
              <div className="rounded-sm p-1 group-hover:bg-grey-fill-weak">
                {label}
              </div>
            )}
          </Tabs.Trigger>
        ))}
      </Tabs.List>

      {/* Only render content for tabs that do not have an href (navigational tabs shouldn't render content) */}
      {Object.entries(tabContents)
        .filter(([, tab]) => !tab.href)
        .map(([value, { content }]) => (
          <Tabs.Content key={value} value={value} className="mt-4">
            {content}
          </Tabs.Content>
        ))}
    </Tabs.Root>
  );
};

export default BogTabs;
