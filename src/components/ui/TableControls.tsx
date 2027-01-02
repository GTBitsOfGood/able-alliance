"use client";

import {
  CheckIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
} from "@phosphor-icons/react";
import { ICON_SIZES } from "@/styles/iconSizes";
import TextInput from "@/components/ui/TextInput";

export function TableSearch({
  compact = false,
  label,
  placeholder,
  query,
  onChange,
}: {
  compact?: boolean;
  label: string;
  placeholder: string;
  query: string;
  onChange: (value: string) => void;
}) {
  return (
    <div
      className={`relative flex-1 ${compact ? "after:pointer-events-none after:absolute after:inset-y-0 after:right-[3.8rem] after:border-l after:border-grey-stroke-weak" : "max-mobile:min-w-xs"}`}
    >
      <TextInput
        aria-label={label}
        name="search"
        placeholder={placeholder}
        value={query}
        onChange={(event) => {
          onChange(event.currentTarget.value);
        }}
        inputClassName={`${compact ? "rounded-[0.4rem]!" : "h-[3.6rem]! rounded-[0.6rem]!"} border! border-[#d1d5db]!
                bg-solid-bg-base! pr-[2.6rem]! font-paragraph!
                text-(length:--text-mobile-paragraph-2)! focus:border-[#6b7280]!
                focus:outline-none! enabled:hover:border-[#9ca3af]!`}
      />
      <MagnifyingGlassIcon
        size={ICON_SIZES.inline}
        className="pointer-events-none absolute top-1/2 right-[1.2rem] transform-[translateY(-50%)] text-grey-stroke-strong"
        aria-hidden="true"
      />
    </div>
  );
}

export function FilterToggle({
  alert = false,
  label,
  count,
  active,
  onChange,
}: {
  alert?: boolean;
  label: string;
  count: number;
  active: boolean;
  onChange: (active: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={!count && !active}
      onClick={() => onChange(!active)}
      className={`inline-flex min-h-[3.8rem] cursor-pointer items-center gap-[0.8rem] rounded-[0.4rem] border bg-solid-bg-base px-[1.2rem] py-[0.8rem] font-paragraph text-(length:--text-mobile-paragraph-2) leading-8 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-stroke-strong disabled:cursor-default disabled:border-grey-stroke-weak disabled:text-grey-text-weak aria-pressed:text-white ${alert ? "border-status-red-text text-status-red-text enabled:hover:bg-status-red-fill aria-pressed:bg-status-red-text aria-pressed:enabled:hover:bg-status-red-text" : "border-brand-text text-brand-text enabled:hover:bg-brand-fill aria-pressed:bg-brand-text aria-pressed:enabled:hover:bg-brand-text"}`}
    >
      {active ? (
        <CheckIcon size={ICON_SIZES.inline} aria-hidden />
      ) : (
        <FunnelIcon size={ICON_SIZES.inline} aria-hidden />
      )}
      {label}
      <span
        className={`min-w-[1.8rem] rounded-full bg-white px-[0.4rem] text-[1.2rem] leading-[1.8rem] ${alert ? "text-status-red-text" : "text-brand-text"}`}
      >
        {count}
      </span>
    </button>
  );
}
