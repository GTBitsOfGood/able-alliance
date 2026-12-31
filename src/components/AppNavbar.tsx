"use client";

import { ICON_SIZES } from "@/utils/iconSizes";

import { ListIcon, XIcon } from "@phosphor-icons/react";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { UserType } from "@db/generated/enums";

export default function AppNavbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLElement>(null);

  const [menuOpenedForPathname, setMenuOpenedForPathname] = useState(pathname);
  if (pathname !== menuOpenedForPathname) {
    setMenuOpenedForPathname(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  useEffect(() => {
    if (!menuOpen) return;

    function handlePointerDown(e: PointerEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  if (pathname === "/login") return null;
  if (!session?.user) return null;

  const userType = session.user?.activeType;
  const showRides =
    userType === UserType.Student || userType === UserType.Driver;
  const showAdmin =
    userType === UserType.Admin || userType === UserType.SuperAdmin;
  const fullName =
    [session.user?.firstName, session.user?.lastName]
      .filter(Boolean)
      .join(" ") ||
    session.user?.name ||
    "User";
  const avatarLetter = fullName.charAt(0).toUpperCase();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const linkClass = (href: string) =>
    `font-paragraph text-mobile-paragraph-1 no-underline hover:underline hover:underline-offset-4 max-desktop:border-grey-off-state max-desktop:p-[1.6rem] max-desktop:not-last:border-b desktop:text-desktop-paragraph-1 ${
      isActive(href)
        ? "font-bold text-grey-text-strong"
        : "font-normal text-grey-text-weak"
    }`;

  // The profile name is a nav link too, so it takes the same active treatment.
  const profileHref = `/profile/${session.user.userId}`;
  const profileActive = isActive(profileHref);

  const ridesPage = pathname === "/rides";
  const avatarClass =
    userType === UserType.Driver
      ? "bg-[#70cd87]"
      : userType === UserType.Admin || userType === UserType.SuperAdmin
        ? "bg-status-red-text"
        : "bg-[#ffcb14]";

  return (
    <header
      className="sticky top-0 z-50 border-b border-grey-off-state bg-solid-bg-base"
      ref={menuRef}
    >
      <div
        className={`flex items-center justify-between gap-8 px-[3.2rem] ${ridesPage ? "py-[2.35rem]" : "py-[2.4rem]"} ${ridesPage && userType === UserType.Driver ? "desktop:px-16" : ""}`}
      >
        <div className="flex items-center gap-[5.6rem]">
          <h3 className="m-0 font-heading text-desktop-heading-4 whitespace-nowrap text-grey-text-strong desktop:text-desktop-heading-3">
            GT Paratransit
          </h3>

          <nav
            className="hidden items-center gap-[5.6rem] desktop:flex"
            aria-label="Primary navigation"
          >
            {showRides && (
              <Link
                href="/rides"
                className={linkClass("/rides")}
                aria-current={isActive("/rides") ? "page" : undefined}
              >
                Your Rides
              </Link>
            )}
            {showAdmin && (
              <Link
                href="/admin"
                className={linkClass("/admin")}
                aria-current={isActive("/admin") ? "page" : undefined}
              >
                Admin Dashboard
              </Link>
            )}
          </nav>
        </div>

        <div
          className={`flex items-center gap-[0.8rem] ${ridesPage ? "max-desktop:gap-[1.2rem]" : ""}`}
        >
          <Link
            href={profileHref}
            className="group flex items-center gap-[0.8rem] no-underline"
            aria-current={profileActive ? "page" : undefined}
          >
            <span
              className={`inline-flex size-16 items-center justify-center rounded-full font-paragraph
                  text-(length:--text-desktop-paragraph-1) leading-none font-bold text-solid-bg-base ${avatarClass ?? ""}`}
              aria-hidden="true"
            >
              {avatarLetter}
            </span>
            <span
              className={`hidden font-paragraph text-mobile-paragraph-1 text-grey-text-strong group-hover:underline group-hover:underline-offset-4 desktop:inline desktop:text-desktop-paragraph-1 ${profileActive ? "font-bold" : "font-normal"}`}
            >
              {fullName}
            </span>
          </Link>

          <div className="flex desktop:hidden">
            <button
              type="button"
              className="inline-flex size-[3.2rem] cursor-pointer items-center justify-center rounded-[0.4rem] border-none bg-transparent p-0 text-grey-text-strong hover:bg-grey-fill-weak"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? (
                <XIcon size={ICON_SIZES.control} aria-hidden="true" />
              ) : (
                <ListIcon size={ICON_SIZES.control} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {menuOpen && (
        <nav
          className="flex flex-col border-b border-b-grey-off-state bg-solid-bg-base
            shadow-[0_0.2rem_0.4rem_rgba(0,0,0,0.08),0_0.4rem_0.8rem_rgba(0,0,0,0.04)]"
          aria-label="Mobile navigation"
        >
          {showRides && (
            <Link
              href="/rides"
              className={linkClass("/rides")}
              aria-current={isActive("/rides") ? "page" : undefined}
            >
              Your Rides
            </Link>
          )}
          {showAdmin && (
            <Link
              href="/admin"
              className={linkClass("/admin")}
              aria-current={isActive("/admin") ? "page" : undefined}
            >
              Admin Dashboard
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
