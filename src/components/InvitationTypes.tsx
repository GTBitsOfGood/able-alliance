"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";

import { DropdownMenu } from "radix-ui";
import type { UserType } from "@db/generated/enums";
import { USER_TYPES, userTypeLabel, isAdmin } from "@/utils/userTypes";

const descriptions: Record<UserType, string> = {
  Student: "Request and manage personal rides",
  Driver: "View assigned rides and transport students",
  Admin: "Manage rides, users, vehicles, and locations",
  SuperAdmin: "Admin access, plus invite administrators",
};

export default function InvitationTypes({
  value,
  onChange,
  canInviteAdmins,
  disabled = false,
}: {
  value: UserType[];
  onChange: (types: UserType[]) => void;
  canInviteAdmins: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-[0.8rem] font-paragraph text-mobile-paragraph-2 desktop:text-desktop-paragraph-2">
      <span id="invite-types-label" className="inline-flex">
        Account types&nbsp;
        <span className="text-status-red-text" aria-hidden="true">
          *
        </span>
      </span>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          type="button"
          className="flex w-full cursor-pointer items-center justify-between gap-[0.8rem] rounded-[0.4rem] border
            border-grey-stroke-weak bg-solid-bg-sunken px-2 py-3 text-left text-grey-text-strong
            focus-visible:[outline:2px_solid_var(--color-brand-stroke-strong)] focus-visible:outline-offset-2
            disabled:cursor-not-allowed disabled:opacity-85 data-placeholder:text-grey-text-weak [&_>_svg]:shrink-0"
          data-placeholder={value.length === 0 ? "" : undefined}
          disabled={disabled}
          aria-labelledby="invite-types-label invite-types-value"
          aria-describedby="invite-types-help"
        >
          <span id="invite-types-value" className="min-w-0 truncate">
            {value.length
              ? value.map(userTypeLabel).join(", ")
              : "Select account types"}
          </span>
          <CaretDownIcon size={ICON_SIZES.control} aria-hidden="true" />
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="z-100 max-h-(--radix-dropdown-menu-content-available-height) w-(--radix-dropdown-menu-trigger-width)
              max-w-[calc(100vw-2.4rem)] overflow-y-auto rounded-[0.8rem] border border-grey-stroke-weak bg-solid-bg-base
              p-[0.4rem] font-paragraph text-desktop-paragraph-2 text-grey-text-strong
              shadow-[0_0.8rem_2.4rem_rgb(34_7_11/12%)]"
            align="start"
            sideOffset={8}
            collisionPadding={12}
          >
            {USER_TYPES.map((type) => {
              const restricted = isAdmin(type) && !canInviteAdmins;
              return (
                <DropdownMenu.CheckboxItem
                  key={type}
                  className="group flex cursor-pointer items-center gap-[1.2rem] rounded-[0.4rem] px-[1.2rem] py-[0.8rem]
                    data-disabled:cursor-not-allowed data-disabled:opacity-55 data-highlighted:bg-grey-fill-weaker
                    data-highlighted:outline-none"
                  checked={value.includes(type)}
                  disabled={restricted}
                  textValue={userTypeLabel(type)}
                  onSelect={(event) => event.preventDefault()}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked
                        ? USER_TYPES.filter(
                            (option) =>
                              option === type || value.includes(option),
                          )
                        : value.filter((option) => option !== type),
                    )
                  }
                >
                  <span className="grid size-[1.6rem] shrink-0 place-items-center rounded-[0.4rem] border border-grey-stroke-strong group-data-[state=checked]:border-brand-text group-data-[state=checked]:bg-brand-text group-data-[state=checked]:text-white">
                    <DropdownMenu.ItemIndicator>
                      <CheckIcon size={ICON_SIZES.inline} aria-hidden="true" />
                    </DropdownMenu.ItemIndicator>
                  </span>
                  <span>
                    <span className="block font-semibold">
                      {userTypeLabel(type)}
                    </span>
                    <span className="mt-[0.2rem] block text-[1.4rem] text-grey-text-weak">
                      {restricted
                        ? "Only Super Admins can assign this type"
                        : descriptions[type]}
                    </span>
                  </span>
                </DropdownMenu.CheckboxItem>
              );
            })}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <p
        id="invite-types-help"
        className="m-0 text-[1.4rem] text-grey-text-weak"
      >
        Choose all that apply. Types cannot be changed after invitation.
      </p>
    </div>
  );
}
