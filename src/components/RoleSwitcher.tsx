"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { CheckIcon, UserSwitchIcon } from "@phosphor-icons/react";

import { useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { DropdownMenu } from "radix-ui";
import { userTypeHome, userTypeLabel } from "@/utils/userTypes";
import type { UserType } from "@db/generated/enums";

export default function RoleSwitcher() {
  const { data: session, status, update } = useSession();
  const [switching, setSwitching] = useState(false);
  const switchingRef = useRef(false);
  const [error, setError] = useState("");
  const sessionLoading = status === "loading";
  if (!session?.user) return null;
  const { activeType, types } = session.user;
  if (types.length < 2) return null;

  async function switchRole(role: string) {
    if (role === activeType || switchingRef.current) return;
    switchingRef.current = true;
    setSwitching(true);
    setError("");
    try {
      const updated = await update({ activeType: role });
      if (!updated?.user || updated.user.activeType !== role) {
        throw new Error("Unable to switch to this account type");
      }
      // A full navigation clears role-specific cached data and chat connections.
      window.location.assign(userTypeHome(updated.user.activeType));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Unable to switch roles",
      );
      setSwitching(false);
      switchingRef.current = false;
    }
  }

  return (
    <div
      className="fixed right-[max(5.2rem,env(safe-area-inset-right))] bottom-[max(5.3rem,env(safe-area-inset-bottom))] z-100
        font-paragraph max-tablet:right-[max(2rem,env(safe-area-inset-right))]
        max-tablet:bottom-[max(2rem,env(safe-area-inset-bottom))]"
    >
      <DropdownMenu.Root>
        <DropdownMenu.Trigger
          className="group relative block size-[6.4rem] cursor-pointer rounded-full border border-grey-stroke-weak bg-solid-bg-base p-0 shadow-md
            after:pointer-events-none after:absolute after:inset-0 after:rounded-full after:[content:'']
            focus-visible:[outline:2px_solid_var(--color-brand-text)] focus-visible:outline-offset-4 disabled:cursor-wait
            disabled:opacity-60 [&:focus-visible::after]:bg-grey-fill-weak [&:hover::after]:bg-grey-fill-weak"
          disabled={switching || sessionLoading}
          aria-label={`Switch role, currently ${userTypeLabel(activeType)}`}
          aria-busy={switching}
        >
          <UserSwitchIcon
            size={ICON_SIZES.illustration}
            className="pointer-events-none mx-auto text-brand-text"
            aria-hidden="true"
          />
          <span
            className="pointer-events-none invisible absolute bottom-[calc(100%+1.1rem)] left-1/2 transform-[translateX(-50%)] rounded-[0.4rem]
              bg-status-grey px-[0.6rem] py-[0.4rem] text-(length:--text-desktop-small) leading-[1.6rem]
              whitespace-nowrap text-grey-text-strong group-data-[state=closed]:group-hover:visible group-data-[state=closed]:group-focus-visible:visible after:absolute
              after:top-[calc(100%-1px)] after:left-1/2 after:transform-[translateX(-50%)] after:border-[0.5rem]
              after:border-transparent after:border-t-status-grey after:[content:'']"
            aria-hidden="true"
          >
            {switching ? "Switching…" : "Switch role"}
          </span>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="relative z-100 max-h-(--radix-dropdown-menu-content-available-height) min-w-[13.2rem] rounded-[0.4rem]
                        border border-grey-stroke-weak bg-solid-bg-sunken p-[0.4rem] font-paragraph text-grey-text-strong"
            side="top"
            sideOffset={8}
            align="center"
            collisionPadding={12}
            aria-label="Switch role"
          >
            <DropdownMenu.RadioGroup
              value={activeType}
              onValueChange={switchRole}
            >
              {types.map((role: UserType) => (
                <DropdownMenu.RadioItem
                  className="flex min-h-[4.4rem] cursor-pointer items-center gap-[0.8rem] rounded-[0.4rem] px-[0.8rem] py-[1.2rem]
                    data-disabled:cursor-wait data-disabled:opacity-60 data-highlighted:bg-grey-fill-weak
                    data-highlighted:outline-none [&_span]:text-desktop-paragraph-2"
                  value={role}
                  key={role}
                  disabled={switching || sessionLoading}
                >
                  <span className="flex w-[2.4rem] shrink-0 items-center justify-center">
                    <DropdownMenu.ItemIndicator asChild>
                      <CheckIcon size={ICON_SIZES.inline} aria-hidden="true" />
                    </DropdownMenu.ItemIndicator>
                  </span>
                  <span>{userTypeLabel(role)}</span>
                </DropdownMenu.RadioItem>
              ))}
            </DropdownMenu.RadioGroup>
            <DropdownMenu.Arrow
              className="fill-solid-bg-sunken stroke-grey-stroke-weak stroke-[1px]"
              width={27}
              height={13}
            />
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      {error && (
        <span
          className="absolute right-0 bottom-[calc(100%+1.6rem)] w-max max-w-[min(24rem,calc(100vw-4rem))] rounded-[0.4rem]
                      border border-grey-stroke-weak bg-solid-bg-sunken px-[1.2rem] py-[0.8rem] text-grey-text-strong"
          role="alert"
        >
          {error}
        </span>
      )}
    </div>
  );
}
