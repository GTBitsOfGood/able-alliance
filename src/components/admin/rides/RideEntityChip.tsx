"use client";

import { HoverCard } from "radix-ui";
import { Fragment, useState } from "react";

export default function RideEntityChip({
  kind,
  name,
  details,
}: {
  kind: "Student" | "Driver" | "Vehicle";
  name: string;
  details: Record<string, string | number>;
}) {
  const [open, setOpen] = useState(false);

  return (
    <HoverCard.Root open={open} onOpenChange={setOpen} openDelay={200}>
      <HoverCard.Trigger asChild>
        <button
          type="button"
          title=""
          aria-label={`${kind} details for ${name}`}
          aria-expanded={open}
          onClick={() => setOpen(true)}
          onPointerUp={(event) => {
            if (event.pointerType === "touch") setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          className="inline-flex h-[2.6rem] max-w-full cursor-pointer items-center rounded-full bg-grey-fill-weak px-4 align-middle font-paragraph text-(length:--text-desktop-small) font-semibold text-grey-text-strong hover:bg-admin-bg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-stroke-strong data-[state=open]:bg-admin-bg"
        >
          <span className="truncate [font:inherit]">{name}</span>
        </button>
      </HoverCard.Trigger>
      <HoverCard.Portal>
        <HoverCard.Content
          side="top"
          sideOffset={8}
          collisionPadding={12}
          className="z-50 max-h-(--radix-hover-card-content-available-height) w-[min(36rem,100vw-2.4rem)] overflow-auto rounded-[0.8rem] border border-grey-stroke-weak bg-solid-bg-base p-[1.6rem] font-paragraph text-mobile-paragraph-2 font-normal wrap-anywhere text-grey-text-strong shadow-popover"
        >
          <h4 className="mb-4 font-heading text-mobile-heading-4 font-bold">
            {name}
          </h4>
          <dl className="grid grid-cols-[auto_1fr] gap-[0.6rem_1.6rem] border-t border-grey-stroke-weak pt-4">
            {Object.entries(details).map(([label, value]) => (
              <Fragment key={label}>
                <dt className="text-grey-text-weak">{label}</dt>
                <dd className="text-right">{value}</dd>
              </Fragment>
            ))}
          </dl>
        </HoverCard.Content>
      </HoverCard.Portal>
    </HoverCard.Root>
  );
}
