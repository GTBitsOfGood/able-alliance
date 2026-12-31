"use client";

import { ICON_SIZES } from "@/styles/iconSizes";
import {
  CalendarDotsIcon,
  CaretDoubleLeftIcon,
  CaretDoubleRightIcon,
  ChatsCircleIcon,
  ClockIcon,
  GearIcon,
  InfoIcon,
  ListIcon,
  ListMagnifyingGlassIcon,
  NotebookIcon,
  VanIcon,
  WarningIcon,
  XIcon,
  type Icon,
} from "@phosphor-icons/react";
import { useEffect, useState, type ReactElement } from "react";
import { UserType } from "@db/generated/enums";
import { DropdownMenu, Tooltip } from "radix-ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import { useAdminRides } from "@/hooks/admin/useAdminRides";
import { apiRequestJson } from "@/lib/apiClient";
import type { ShiftCoverageSummary } from "@/types/shifts";
import { shiftNotices as getShiftNotices } from "@/utils/shiftCalendar";
import { AdminTableType } from "@/types/admin";

const preferenceKey = "admin-sidebar-collapsed";

function SidebarTooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side="right"
          sideOffset={10}
          className="z-1000 max-w-120 rounded-[0.6rem] bg-grey-text-strong px-4 py-[0.6rem] text-solid-bg-base shadow-[0_0.4rem_1.6rem_rgb(0_0_0/14%)] [font:500_1.4rem/1.4_var(--font-paragraph)]"
        >
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

function SidebarGroup({
  label,
  href,
  icon: Icon,
  items,
  collapsed,
  pathname,
}: {
  label: string;
  href: string;
  icon: Icon;
  items: string[];
  collapsed: boolean;
  pathname: string;
}) {
  const active = pathname === href || pathname.startsWith(href + "/");
  const [open, setOpen] = useState(true);
  const links = items.map((item) => {
    const url = href + "/" + item.toLowerCase();
    const current = pathname === url;
    const link = (
      <Link
        key={url}
        href={url}
        className={`flex h-[4.2rem] items-center rounded-[0.4rem] px-[1.2rem] py-[0.8rem] font-heading text-label
            text-grey-text-weak no-underline [transition:background_0.15s] hover:bg-grey-fill-weak
            data-highlighted:bg-grey-fill-weak ${current ? "bg-admin-bg text-grey-text-strong!" : ""}`}
        aria-current={current ? "page" : undefined}
      >
        {item}
      </Link>
    );
    return collapsed ? (
      <DropdownMenu.Item key={url} asChild>
        {link}
      </DropdownMenu.Item>
    ) : (
      link
    );
  });

  const icon = (
    <Icon size={ICON_SIZES.control} className="shrink-0" aria-hidden="true" />
  );
  if (collapsed)
    return (
      <DropdownMenu.Root>
        <SidebarTooltip label={label}>
          <DropdownMenu.Trigger
            aria-label={label}
            className={`${styles.navGroup} justify-center ${active ? "bg-admin-bg text-grey-text-strong!" : ""}`}
          >
            {icon}
          </DropdownMenu.Trigger>
        </SidebarTooltip>{" "}
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className="z-1000 max-h-(--radix-dropdown-menu-content-available-height) min-w-xs overflow-y-auto rounded-[0.6rem]
              border border-grey-stroke-weak bg-solid-bg-base p-[0.8rem] text-grey-text-strong
              shadow-[0_0.4rem_1.6rem_rgb(0_0_0/14%)] [font:500_1.4rem/1.4_var(--font-paragraph)]"
            side="right"
            align="start"
            sideOffset={12}
            collisionPadding={8}
            aria-label={label}
          >
            <DropdownMenu.Label className="px-[1.2rem] py-[0.8rem] font-semibold">
              {label}
            </DropdownMenu.Label>
            {links}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    );

  return (
    <div>
      <button
        type="button"
        className={`${styles.navGroup} gap-[1.2rem] p-[0.8rem_0.4rem_0.8rem_1.2rem] ${active && !open ? "bg-admin-bg text-grey-text-strong!" : ""}`}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        {icon}
        <span>{label}</span>
        <span
          className={`ml-auto inline-block size-[1.4rem] shrink-0 bg-grey-text-weak [clip-path:polygon(20%_35%,50%_65%,80%_35%,90%_45%,50%_80%,10%_45%)] [transition:transform_0.4s] ${open ? "transform-[rotate(180deg)]" : "transform-[rotate(0deg)]"}`}
        />
      </button>
      {open && (
        <div className="mt-[0.2rem] ml-8 flex flex-col gap-[0.2rem] border-l-2 border-l-admin-bg pl-[1.2rem]">
          {links}
        </div>
      )}
    </div>
  );
}

export default function AdminSidebar() {
  const { actionRequiredCount, loading } = useAdminRides();
  const { data: session } = useSession();
  const pathname = usePathname();

  const [compact, setCompact] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem(preferenceKey) === "true";
    } catch {
      return false;
    }
  });
  const [desktop, setDesktop] = useState(false);
  const collapsed = compact && desktop;

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const sync = () => setDesktop(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  function toggleSidebar() {
    setCompact(!compact);
    try {
      localStorage.setItem(preferenceKey, String(!compact));
    } catch {
      // Keep the preference in memory when storage is unavailable.
    }
  }

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuOpenedForPathname, setMenuOpenedForPathname] = useState(pathname);
  if (pathname !== menuOpenedForPathname) {
    setMenuOpenedForPathname(pathname);
    if (menuOpen) setMenuOpen(false);
  }

  const userType = session?.user?.activeType;
  const canViewShiftNotices =
    userType === UserType.Admin || userType === UserType.SuperAdmin;
  const [notices, setNotices] = useState<ReturnType<typeof getShiftNotices>>(
    [],
  );

  const [coverageStale, setCoverageStale] = useState(false);

  useEffect(() => {
    if (!canViewShiftNotices) return;

    let controller: AbortController | null = null;
    const refresh = async () => {
      controller?.abort();
      const requestController = new AbortController();
      controller = requestController;

      try {
        const data = await apiRequestJson<ShiftCoverageSummary>(
          "/api/shifts/coverage",
          {
            signal: requestController.signal,
            cache: "no-store",
          },
        );

        if (requestController.signal.aborted) return;
        setNotices(getShiftNotices(data));
        setCoverageStale(false);
      } catch {
        if (!requestController.signal.aborted) setCoverageStale(true);
      }
    };

    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    void refresh();
    window.addEventListener("shifts-changed", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);
    document.addEventListener("visibilitychange", refreshWhenVisible);

    const interval = window.setInterval(refreshWhenVisible, 60_000);

    return () => {
      controller?.abort();
      window.clearInterval(interval);
      window.removeEventListener("shifts-changed", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
    };
  }, [canViewShiftNotices]);

  const shiftNotices = canViewShiftNotices ? notices : [];
  const isSuperAdmin = userType === UserType.SuperAdmin;
  const userId = session?.user?.userId;
  const fullName =
    [session?.user?.firstName, session?.user?.lastName]
      .filter(Boolean)
      .join(" ") || "User";
  const avatarLetter = fullName.charAt(0).toUpperCase();

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const ridesLabel =
    !loading && actionRequiredCount
      ? `Rides · ${actionRequiredCount} require action`
      : "Rides";
  const shiftsCoverageStale = canViewShiftNotices && coverageStale;
  const shiftsSummary = shiftNotices.length
    ? `Shifts, next 2 weeks: ${shiftNotices.map((n) => n.label).join(", ")}`
    : "Shifts";
  const shiftsLabel = shiftsCoverageStale
    ? `${shiftsSummary} · Coverage update failed; coverage may be out of date`
    : shiftsSummary;
  const navItem = `relative flex h-[4.2rem] items-center rounded-[0.4rem] font-heading text-label text-grey-text-weak no-underline transition-colors hover:bg-grey-fill-weak aria-[current=page]:bg-admin-bg aria-[current=page]:text-grey-text-strong ${
    collapsed
      ? "justify-center"
      : "gap-[1.2rem] py-[0.8rem] pr-[1.6rem] pl-[1.2rem]"
  }`;
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const withTooltip = (label: string, child: ReactElement) =>
    collapsed ? <SidebarTooltip label={label}>{child}</SidebarTooltip> : child;

  return (
    <Tooltip.Provider delayDuration={200}>
      <aside
        className={`sticky top-0 flex h-screen flex-col overflow-y-auto border-r border-grey-off-state bg-solid-bg-base max-desktop:relative max-desktop:top-auto max-desktop:h-auto max-desktop:max-h-screen max-desktop:w-full max-desktop:flex-none max-desktop:border-r-0 max-desktop:border-b desktop:overflow-x-hidden desktop:motion-safe:transition-[width,min-width] desktop:motion-safe:duration-200 ${
          collapsed
            ? "w-[6.4rem] min-w-[6.4rem] scrollbar-thin"
            : "desktop:w-sm desktop:min-w-sm"
        }`}
      >
        <div className="hidden max-desktop:flex max-desktop:min-h-[7.2rem] max-desktop:items-center max-desktop:justify-between max-desktop:px-[2.4rem] max-desktop:py-[1.6rem]">
          <h3 className="max-desktop:m-0 max-desktop:font-heading max-desktop:text-desktop-heading-4 max-desktop:text-grey-text-strong">
            GT Paratransit
          </h3>
          <Link
            href={`/profile/${userId}`}
            className="max-desktop:ml-auto max-desktop:inline-flex max-desktop:no-underline"
            aria-label={`Profile: ${fullName}`}
          >
            <span className={`${styles.avatar} size-16`} aria-hidden="true">
              {avatarLetter}
            </span>
          </Link>
          <button
            type="button"
            className="hidden max-desktop:inline-flex max-desktop:size-16 max-desktop:cursor-pointer max-desktop:items-center
              max-desktop:justify-center max-desktop:rounded-[0.4rem] max-desktop:border-0 max-desktop:bg-transparent
              max-desktop:p-0 max-desktop:text-grey-text-strong max-desktop:hover:bg-grey-fill-weak"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="admin-navigation"
          >
            {menuOpen ? (
              <XIcon size={ICON_SIZES.control} aria-hidden="true" />
            ) : (
              <ListIcon size={ICON_SIZES.control} aria-hidden="true" />
            )}
          </button>
        </div>
        <div
          className={`flex flex-1 flex-col pb-[1.6rem] max-desktop:flex-none desktop:pt-[2.4rem] ${collapsed ? "px-[0.8rem]" : "px-[1.6rem] desktop:min-w-sm"} ${!menuOpen ? "max-desktop:hidden" : ""}`}
        >
          <div
            className={`mb-[2.4rem] flex items-center whitespace-nowrap max-desktop:hidden ${collapsed ? "justify-center" : "justify-between"}`}
          >
            {!collapsed && (
              <h3 className="m-0 px-[0.8rem] py-0 font-heading text-[2rem] leading-none text-grey-text-strong">
                GT Paratransit
              </h3>
            )}
            <button
              type="button"
              className="desktop:grid desktop:size-[3.6rem] desktop:cursor-pointer desktop:place-items-center desktop:rounded-[0.4rem]
                desktop:border-0 desktop:bg-transparent desktop:text-grey-text-weak desktop:hover:bg-grey-fill-weak"
              onClick={toggleSidebar}
              aria-label={toggleLabel}
              title={toggleLabel}
              aria-expanded={!collapsed}
              aria-controls="admin-navigation"
            >
              {collapsed ? (
                <CaretDoubleRightIcon
                  size={ICON_SIZES.control}
                  aria-hidden="true"
                />
              ) : (
                <CaretDoubleLeftIcon
                  size={ICON_SIZES.control}
                  aria-hidden="true"
                />
              )}
            </button>
          </div>

          <nav
            className="flex flex-col gap-[0.2rem]"
            id="admin-navigation"
            aria-label="Admin navigation"
          >
            {withTooltip(
              ridesLabel,
              <Link
                href="/admin/rides"
                className={navItem}
                aria-label={ridesLabel}
                aria-current={isActive("/admin/rides") ? "page" : undefined}
              >
                <VanIcon
                  size={ICON_SIZES.control}
                  className="shrink-0"
                  aria-hidden="true"
                />
                {!collapsed && <span>Rides</span>}
                {!loading && actionRequiredCount > 0 && (
                  <span
                    className={`rounded-full bg-status-red-text ${
                      collapsed
                        ? styles.dot
                        : "ml-auto inline-flex h-[1.8rem] min-w-[1.8rem] items-center justify-center px-[0.4rem] font-paragraph text-[1.2rem] leading-[1.8rem] font-semibold text-white"
                    }`}
                    aria-label={`${actionRequiredCount} rides require action`}
                  >
                    {!collapsed && actionRequiredCount}
                  </span>
                )}
              </Link>,
            )}
            {withTooltip(
              "Dashboard",
              <Link
                href="/admin/dashboard"
                className={navItem}
                aria-current={isActive("/admin/dashboard") ? "page" : undefined}
                aria-label="dashboard"
              >
                <InfoIcon
                  size={ICON_SIZES.control}
                  weight="regular"
                  className="shrink-0"
                  aria-hidden="true"
                />
                {!collapsed && <span>Dashboard</span>}
              </Link>,
            )}
            {withTooltip(
              "Schedule",
              <Link
                href="/admin/schedule"
                className={navItem}
                aria-current={isActive("/admin/schedule") ? "page" : undefined}
                aria-label="Schedule"
              >
                <CalendarDotsIcon
                  size={ICON_SIZES.control}
                  className="shrink-0"
                  aria-hidden="true"
                />
                {!collapsed && <span>Schedule</span>}
              </Link>,
            )}
            {withTooltip(
              "Chats",
              <Link
                href="/admin/chats"
                className={navItem}
                aria-current={isActive("/admin/chats") ? "page" : undefined}
                aria-label="Chats"
              >
                <ChatsCircleIcon
                  size={ICON_SIZES.control}
                  weight="regular"
                  className="shrink-0"
                  aria-hidden="true"
                />
                {!collapsed && <span>Chats</span>}
              </Link>,
            )}
            {withTooltip(
              shiftsLabel,
              <Link
                href="/admin/shifts"
                className={navItem}
                aria-current={isActive("/admin/shifts") ? "page" : undefined}
                aria-label={shiftsLabel}
              >
                <ClockIcon
                  size={ICON_SIZES.control}
                  className="shrink-0"
                  aria-hidden="true"
                />
                {!collapsed && <span>Shifts</span>}
                {shiftsCoverageStale && (
                  <span
                    className={
                      collapsed
                        ? "absolute right-2 bottom-2 size-[0.8rem] rounded-full bg-status-amber-icon"
                        : "text-status-amber-text"
                    }
                    title="Coverage update failed; coverage may be out of date"
                    aria-hidden="true"
                  >
                    {!collapsed && "Stale"}
                  </span>
                )}
                {shiftNotices.length > 0 && (
                  <span
                    className={
                      collapsed
                        ? `${styles.dot ?? ""} ${
                            shiftNotices.every(({ kind }) => kind === "partial")
                              ? "bg-status-amber-icon"
                              : "bg-status-red-text"
                          }`
                        : "ml-auto inline-flex items-center gap-[0.8rem] font-paragraph text-[1.3rem] leading-none font-semibold tabular-nums"
                    }
                    aria-hidden="true"
                  >
                    {!collapsed &&
                      shiftNotices.map(({ kind, dates, label }) => (
                        <span
                          className={`inline-flex items-center gap-[0.2rem] ${
                            kind === "partial"
                              ? "text-status-amber-text [&_svg]:text-status-amber-icon"
                              : "text-status-red-text"
                          }`}
                          key={kind}
                          title={`${label} in the next 2 weeks`}
                        >
                          <WarningIcon
                            weight="fill"
                            size={ICON_SIZES.inline}
                            aria-hidden="true"
                          />
                          {dates.length}
                        </span>
                      ))}
                  </span>
                )}
              </Link>,
            )}

            <SidebarGroup
              label="Directory"
              href="/admin/directory"
              icon={NotebookIcon}
              items={[
                AdminTableType.Students,
                AdminTableType.Drivers,
                AdminTableType.Vehicles,
                ...(isSuperAdmin ? [AdminTableType.Admins] : []),
              ]}
              collapsed={collapsed}
              pathname={pathname}
            />
            <SidebarGroup
              label="Configurations"
              href="/admin/configurations"
              icon={GearIcon}
              items={[AdminTableType.Locations, "Accommodations"]}
              collapsed={collapsed}
              pathname={pathname}
            />
            {withTooltip(
              "Audit Log",
              <Link
                href="/admin/audit-log"
                className={navItem}
                aria-current={isActive("/admin/audit-log") ? "page" : undefined}
                aria-label="Audit Log"
              >
                <ListMagnifyingGlassIcon
                  size={ICON_SIZES.control}
                  className="shrink-0"
                  aria-hidden="true"
                />
                {!collapsed && <span>Audit Log</span>}
              </Link>,
            )}
          </nav>
        </div>

        <div
          className={`flex flex-col gap-[0.8rem] border-t border-grey-stroke-weak py-[1.6rem] ${collapsed ? "px-[0.8rem]" : "px-[1.6rem] desktop:min-w-sm"} ${
            menuOpen
              ? "max-desktop:px-[2.4rem] max-desktop:py-[1.2rem]"
              : "max-desktop:hidden"
          }`}
        >
          {withTooltip(
            fullName,
            <Link
              aria-label={`Profile: ${fullName}`}
              href={`/profile/${userId}`}
              className={`flex items-center rounded-[0.6rem] py-[0.8rem] no-underline transition-colors hover:bg-grey-fill-weak ${collapsed ? "justify-center" : "gap-[1.2rem] px-[0.8rem]"}`}
            >
              <div
                className={`${styles.avatar ?? ""} ${collapsed ? "size-16" : "size-[4.8rem]"}`}
              >
                {avatarLetter}
              </div>
              <div className={collapsed ? "hidden" : "flex min-w-0 flex-col"}>
                <div className="truncate font-paragraph text-desktop-paragraph-1 font-semibold text-grey-text-strong">
                  {fullName}
                </div>
                <div className="font-paragraph text-desktop-small font-normal text-grey-stroke-strong">
                  {userType}
                </div>
              </div>
            </Link>,
          )}
        </div>
      </aside>
    </Tooltip.Provider>
  );
}

const styles = {
  dot: "absolute right-2 top-2 size-[0.8rem] rounded-full",
  navGroup:
    "flex h-[4.2rem] w-full cursor-pointer items-center rounded-[0.4rem] border-none text-left font-heading text-label text-grey-text-weak [transition:background_0.15s] hover:bg-grey-fill-weak",
  avatar:
    "inline-flex shrink-0 items-center justify-center rounded-[999px] bg-status-green-text font-paragraph text-[1.6rem] font-bold text-solid-bg-base",
};
