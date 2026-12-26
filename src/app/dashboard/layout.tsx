"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useSession } from "@/app/lib/auth-client";

// ---------------------------------------------------------------------------
// Shared dashboard layout: sidebar navigation for every /dashboard/* page.
// Desktop shows a sticky sidebar; mobile gets a top bar that opens a
// slide-in drawer. Links are role-based (Admin / Volunteer / Donor) so
// unauthorized dashboard destinations are never offered in the UI — each
// page still re-checks the role on its own (and the API re-checks too).
// ---------------------------------------------------------------------------

type SidebarRole = "" | "admin" | "volunteer" | "donor";

type NavItem = {
  label: string;
  href: string;
  /** Hide the link for roles that must not see it. */
  visible: (role: SidebarRole) => boolean;
  /** Show the link but disable it (no navigation), e.g. blocked accounts. */
  disabled?: (role: SidebarRole, isBlocked: boolean) => boolean;
};

const navItems: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", visible: () => true },
  {
    label: "Create Donation Request",
    href: "/dashboard/create-donation-request",
    visible: (role) => role === "donor" || role === "admin" || role === "volunteer",
    disabled: (_role, isBlocked) => isBlocked,
  },
  {
    label: "My Donation Requests",
    href: "/dashboard/my-donation-requests",
    visible: () => true,
  },
  {
    label: "All Donation Requests",
    href: "/dashboard/all-blood-donation-request",
    visible: (role) => role === "admin" || role === "volunteer",
  },
  {
    label: "All Users",
    href: "/dashboard/all-users",
    visible: (role) => role === "admin",
  },
  { label: "Profile", href: "/dashboard/profile", visible: () => true },
  { label: "Funding", href: "/funding", visible: () => true },
];

/** Active state: exact match, or any child route of the link. */
function isActiveHref(href: string, pathname: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function MenuIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function BloodDropIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
    </svg>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const pathname = usePathname();
  const { data: session, isPending, refetch } = useSession();
  const user = session?.user;

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Same role detection pattern as the dashboard pages.
  const role: SidebarRole =
    user?.role
      ?.split(",")
      .map((r) => r.trim().toLowerCase())
      .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isBlocked = user?.status?.toLowerCase() === "blocked";

  // Close the mobile drawer whenever the route changes (render-phase state
  // adjustment — the recommended alternative to an effect, same as the
  // create-request page uses for profile prefill).
  const [lastPathname, setLastPathname] = useState(pathname);
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    setIsDrawerOpen(false);
  }

  // Escape closes the drawer (same behaviour as the navbar dropdown).
  useEffect(() => {
    if (!isDrawerOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsDrawerOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isDrawerOpen]);

  // Refetch session when the tab regains focus so role/profile changes made by
  // admin (or in another tab) are picked up without logout/login.
  useEffect(() => {
    function handleFocus() {
      void refetch();
    }
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [refetch]);

  const showSkeleton = isPending || !user;
  const visibleItems = navItems.filter((item) => item.visible(role));

  function renderItem(item: NavItem, onNavigate?: () => void): ReactNode {
    const active = isActiveHref(item.href, pathname);
    const disabled = item.disabled?.(role, isBlocked) ?? false;

    if (disabled) {
      return (
        <span
          key={item.href}
          aria-disabled="true"
          title="Your account is blocked, so this action is unavailable."
          className="block cursor-not-allowed rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-400"
        >
          {item.label}
        </span>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={`block rounded-lg px-3 py-2.5 text-sm font-medium transition ${
          active
            ? "bg-red-50 text-red-600"
            : "text-zinc-700 hover:bg-zinc-50 hover:text-red-600"
        }`}
      >
        {item.label}
      </Link>
    );
  }

  const skeletonNav = (
    <div className="space-y-2 p-4" aria-hidden="true">
      {[80, 65, 72, 55, 62].map((width, index) => (
        <div
          key={index}
          className="h-9 animate-pulse rounded-lg bg-zinc-100"
          style={{ width: `${width}%` }}
        />
      ))}
    </div>
  );

  const navLinks = showSkeleton
    ? skeletonNav
    : visibleItems.map((item) => renderItem(item, () => setIsDrawerOpen(false)));

  return (
    <div className="flex min-h-[calc(100vh-4rem)] overflow-x-hidden">
      {/* Desktop sidebar (sticky under the navbar) */}
      <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-64 shrink-0 overflow-y-auto border-r border-zinc-200 bg-white lg:block">
        <div className="flex items-center gap-2 border-b border-zinc-100 px-4 py-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
            <BloodDropIcon />
          </span>
          <span className="min-w-0 text-sm font-bold tracking-tight text-zinc-900">
            Blood<span className="text-red-600">Connect</span> Dashboard
          </span>
        </div>
        <nav aria-label="Dashboard" className="space-y-1 p-4">
          {navLinks}
        </nav>
      </aside>

      {/* Content + mobile top bar */}
      <div className="min-w-0 flex-1">
        <div className="sticky top-16 z-40 flex items-center gap-3 border-b border-zinc-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-expanded={isDrawerOpen}
            aria-label="Open dashboard menu"
            className="inline-flex shrink-0 items-center justify-center rounded-lg p-2 text-zinc-700 transition hover:bg-zinc-100"
          >
            <MenuIcon />
          </button>
          <span className="min-w-0 truncate text-sm font-semibold text-zinc-900">
            Dashboard Menu
          </span>
        </div>
        <div className="min-w-0 overflow-x-hidden">{children}</div>
      </div>

      {/* Mobile slide-in drawer */}
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-[70] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation"
        >
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setIsDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-4">
              <span className="flex items-center gap-2 text-sm font-bold text-zinc-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-600 text-white">
                  <BloodDropIcon />
                </span>
                Dashboard
              </span>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close dashboard menu"
                className="rounded-lg p-2 text-zinc-700 transition hover:bg-zinc-100"
              >
                <CloseIcon />
              </button>
            </div>
            <nav aria-label="Dashboard" className="space-y-1 p-4">
              {navLinks}
            </nav>
          </div>
        </div>
      )}
    </div>
  );
}
