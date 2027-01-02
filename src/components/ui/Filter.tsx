"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { DropdownMenu } from "radix-ui";

export default function Filter({
  label,
  options,
  selected,
  onChange,
  className = "",
}: {
  label: string;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (values: string[]) => void;
  className?: string;
}) {
  const [query, setQuery] = useState("");
  const filteredOptions = options.filter((option) =>
    option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );

  return (
    <DropdownMenu.Root
      modal={false}
      onOpenChange={(open) => {
        if (!open) setQuery("");
      }}
    >
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className={`inline-flex min-h-[3.8rem] cursor-pointer items-center justify-center gap-[0.8rem] rounded-[0.4rem] border
            border-grey-text-strong bg-solid-bg-base px-4 py-[0.8rem] font-paragraph text-(length:--text-mobile-paragraph-2) leading-8
            font-semibold text-grey-text-strong focus-visible:[outline:2px_solid_var(--color-brand-stroke-strong)]
            focus-visible:outline-offset-2 data-[active='true']:border-transparent data-[active='true']:bg-[#dedbdb] ${className}`}
          data-active={selected.length > 0}
          aria-label={`${label} filter${selected.length ? `, ${selected.length} selected` : ""}`}
        >
          {selected.length > 0 && (
            <span className="h-[1.8rem] min-w-[1.8rem] rounded-[999rem] bg-white px-[0.4rem] py-0 text-[1.2rem] leading-[1.8rem]">
              {selected.length}
            </span>
          )}
          {label}
          <CaretDownIcon size={ICON_SIZES.control} aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="z-50 max-h-(--radix-dropdown-menu-content-available-height) max-w-[min(36rem,calc(100vw-3.2rem))] min-w-88
            overflow-y-auto rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-base p-[0.4rem] font-paragraph
            text-[1.4rem] text-grey-text-strong shadow-[0_8px_24px_rgb(0_0_0/12%)]"
          align="start"
          sideOffset={8}
        >
          <DropdownMenu.Label className="p-[0.8rem] font-semibold">
            {label}
          </DropdownMenu.Label>
          <div className="sticky top-[-0.4rem] z-1 bg-solid-bg-base p-[0.4rem_0.8rem_0.8rem]">
            <input
              type="search"
              className="min-h-[3.6rem] w-full rounded-[0.4rem] border border-grey-stroke-weak bg-solid-bg-base px-[0.8rem] py-[0.6rem]
                text-grey-text-strong focus-visible:[outline:2px_solid_var(--color-brand-stroke-strong)]
                focus-visible:outline-offset-1"
              placeholder={`Search ${label.toLowerCase()}...`}
              aria-label={`Search ${label.toLowerCase()} options`}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => event.stopPropagation()}
            />
          </div>
          {filteredOptions.map((option) => (
            <DropdownMenu.CheckboxItem
              key={option.value}
              className="flex min-h-16 cursor-pointer items-center gap-[0.8rem] rounded-[0.4rem] p-[0.8rem] outline-none data-disabled:cursor-default data-disabled:opacity-40 data-highlighted:bg-admin-bg"
              checked={selected.includes(option.value)}
              onSelect={(event) => event.preventDefault()}
              onCheckedChange={(checked) =>
                onChange(
                  checked
                    ? [...selected, option.value]
                    : selected.filter((value) => value !== option.value),
                )
              }
            >
              <span className="flex size-[1.6rem] shrink-0 items-center justify-center rounded-[0.2rem] border border-grey-stroke-strong">
                <DropdownMenu.ItemIndicator>
                  <CheckIcon size={ICON_SIZES.inline} aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
              </span>
              {option.label}
            </DropdownMenu.CheckboxItem>
          ))}
          {filteredOptions.length === 0 && (
            <div className="p-[0.8rem] font-semibold">
              {options.length === 0 ? "No options available" : "No matches"}
            </div>
          )}
          <DropdownMenu.Separator className="mx-0 my-[0.4rem] h-px bg-grey-stroke-weak" />
          <DropdownMenu.Item
            className="flex min-h-16 cursor-pointer items-center gap-[0.8rem] rounded-[0.4rem] p-[0.8rem] outline-none data-disabled:cursor-default data-disabled:opacity-40 data-highlighted:bg-admin-bg"
            disabled={!selected.length}
            onSelect={() => onChange([])}
          >
            Clear {label.toLowerCase()}
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
