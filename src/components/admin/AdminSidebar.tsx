"use client";

import { useEffect, useState, type ReactElement } from "react";
import { UserType } from "@db/generated/enums";
import { DropdownMenu, Tooltip } from "radix-ui";
import {
  CaretDoubleLeftIcon,
  CaretDoubleRightIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useSession } from "next-auth/react";
import styles from "./AdminSidebar.module.css";
import { useAdminRides } from "@/hooks/useAdminRides";
import useShiftPlanning from "@/hooks/useShiftPlanning";
import BogIcon from "@/components/BogIcon/BogIcon";
import { MenuCloseIcon, MenuHamburgerIcon } from "@/components/AppNavbar.icons";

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
          className={styles.tooltip}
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
  icon,
  items,
  collapsed,
  pathname,
}: {
  label: string;
  href: string;
  icon: string;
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
        className={`${styles.subItem} ${current ? styles.active : ""}`}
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

  const image = <Image src={icon} alt="" width={20} height={20} />;
  if (collapsed)
    return (
      <DropdownMenu.Root>
        <SidebarTooltip label={label}>
          <DropdownMenu.Trigger
            aria-label={label}
            className={`${styles.navGroup} ${active ? styles.active : ""}`}
          >
            {image}
          </DropdownMenu.Trigger>
        </SidebarTooltip>{" "}
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            className={styles.flyout}
            side="right"
            align="start"
            sideOffset={12}
            collisionPadding={8}
            aria-label={label}
          >
            <DropdownMenu.Label className={styles.groupTitle}>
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
        className={`${styles.navGroup} ${active && !open ? styles.active : ""}`}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
      >
        {image}
        <span>{label}</span>
        <span
          className={`${styles.chevron} ${open ? styles.chevronUp : styles.chevronDown}`}
        />
      </button>
      {open && <div className={styles.subItems}>{links}</div>}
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
  const shiftNotices = useShiftPlanning(
    userType === UserType.Admin || userType === UserType.SuperAdmin,
  );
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
  const shiftsLabel = shiftNotices.length
    ? `Shifts, next 2 weeks: ${shiftNotices.map((n) => n.label).join(", ")}`
    : "Shifts";
  const toggleLabel = collapsed ? "Expand sidebar" : "Collapse sidebar";
  const withTooltip = (label: string, child: ReactElement) =>
    collapsed ? <SidebarTooltip label={label}>{child}</SidebarTooltip> : child;

  return (
    <Tooltip.Provider delayDuration={200}>
      <aside
        className={`${styles.sidebar} ${collapsed ? styles.collapsed : ""} ${menuOpen ? styles.mobileMenuOpen : ""}`}
      >
        <div className={styles.mobileHeader}>
          <h3 className={styles.mobileBrand}>GT Paratransit</h3>
          <Link
            href={`/profile/${userId}`}
            className={styles.mobileProfile}
            aria-label={`Profile: ${fullName}`}
          >
            <span className={styles.avatar} aria-hidden="true">
              {avatarLetter}
            </span>
          </Link>
          <button
            type="button"
            className={styles.mobileToggle}
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="admin-navigation"
          >
            {menuOpen ? (
              <MenuCloseIcon className={styles.menuIcon} />
            ) : (
              <MenuHamburgerIcon className={styles.menuIcon} />
            )}
          </button>
        </div>
        <div className={styles.top}>
          <div className={styles.desktopHeader}>
            {!collapsed && <h3 className={styles.brand}>GT Paratransit</h3>}
            <button
              type="button"
              className={styles.collapseToggle}
              onClick={toggleSidebar}
              aria-label={toggleLabel}
              title={toggleLabel}
              aria-expanded={!collapsed}
              aria-controls="admin-navigation"
            >
              {collapsed ? (
                <CaretDoubleRightIcon size={20} />
              ) : (
                <CaretDoubleLeftIcon size={20} />
              )}
            </button>
          </div>

          <nav
            className={styles.nav}
            id="admin-navigation"
            aria-label="Admin navigation"
          >
            {withTooltip(
              "Dashboard",
              <Link
                href="/admin/dashboard"
                className={`${styles.navItem} ${isActive("/admin/dashboard") ? styles.active : ""}`}
                aria-current={isActive("/admin/dashboard") ? "page" : undefined}
                aria-label="dashboard"
              >
                <BogIcon name="info" size={20} weight="regular" />
                <span>Dashboard</span>
              </Link>,
            )}
            {withTooltip(
              ridesLabel,
              <Link
                href="/admin/rides"
                className={`${styles.navItem} ${isActive("/admin/rides") ? styles.active : ""}`}
                aria-label={ridesLabel}
                aria-current={isActive("/admin/rides") ? "page" : undefined}
              >
                <Image src="/car.svg" alt="" width={20} height={16} />
                <span>Rides</span>
                {!loading && actionRequiredCount > 0 && (
                  <span
                    className={styles.notificationBadge}
                    aria-label={`${actionRequiredCount} rides require action`}
                  >
                    {actionRequiredCount}
                  </span>
                )}
              </Link>,
            )}
            {withTooltip(
              "Schedule",
              <Link
                href="/admin/schedule"
                className={`${styles.navItem} ${isActive("/admin/schedule") ? styles.active : ""}`}
                aria-current={isActive("/admin/schedule") ? "page" : undefined}
                aria-label="Schedule"
              >
                <Image src="/calendar.svg" alt="" width={20} height={20} />
                <span>Schedule</span>
              </Link>,
            )}
            {withTooltip(
              "Chats",
              <Link
                href="/admin/chats"
                className={`${styles.navItem} ${isActive("/admin/chats") ? styles.active : ""}`}
                aria-current={isActive("/admin/chats") ? "page" : undefined}
                aria-label="Chats"
              >
                <BogIcon name="chats" size={20} weight="regular" />
                <span>Chats</span>
              </Link>,
            )}
            {withTooltip(
              shiftsLabel,
              <Link
                href="/admin/shifts"
                className={`${styles.navItem} ${isActive("/admin/shifts") ? styles.active : ""}`}
                aria-current={isActive("/admin/shifts") ? "page" : undefined}
                aria-label={shiftsLabel}
              >
                <Image src="/clock.svg" alt="" width={20} height={20} />
                <span>Shifts</span>
                {shiftNotices.length > 0 && (
                  <span className={styles.shiftNotices} aria-hidden="true">
                    {shiftNotices.map(({ kind, dates, label }) => (
                      <span
                        key={kind}
                        data-kind={kind}
                        title={`${label} in the next 2 weeks`}
                      >
                        <WarningIcon weight="fill" size={16} />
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
              icon="/folder.svg"
              items={[
                "Students",
                "Drivers",
                "Vehicles",
                ...(isSuperAdmin ? ["Admins"] : []),
              ]}
              collapsed={collapsed}
              pathname={pathname}
            />
            <SidebarGroup
              label="Configurations"
              href="/admin/configurations"
              icon="/settings.svg"
              items={["Locations", "Accommodations"]}
              collapsed={collapsed}
              pathname={pathname}
            />
            {withTooltip(
              "Audit Log",
              <Link
                href="/admin/audit-log"
                className={`${styles.navItem} ${pathname.startsWith("/admin/audit-log") ? styles.active : ""}`}
                aria-current={isActive("/admin/audit-log") ? "page" : undefined}
                aria-label="Audit Log"
              >
                <Image src="/archive.svg" alt="" width={20} height={20} />
                <span>Audit Log</span>
              </Link>,
            )}
          </nav>
        </div>

        <div className={styles.bottom}>
          {withTooltip(
            fullName,
            <Link
              aria-label={`Profile: ${fullName}`}
              href={`/profile/${userId}`}
              className={styles.userCard}
            >
              <div className={styles.avatar}>{avatarLetter}</div>
              <div className={styles.userInfo}>
                <div className={styles.userName}>{fullName}</div>
                <div className={styles.userRole}>{userType}</div>
              </div>
            </Link>,
          )}
        </div>
      </aside>
    </Tooltip.Provider>
  );
}
