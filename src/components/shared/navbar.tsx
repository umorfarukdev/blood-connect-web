"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut, useSession } from "@/app/lib/auth-client";
import Image from "next/image";

// Main menu links (pages will be built in later steps)
const navLinks = [
  { label: "Home", href: "/" },
  { label: "Find Donors", href: "/find-donors" },
  { label: "Donation Requests", href: "/donation-requests" },
  { label: "About Us", href: "/about" },
];

// Small blood-drop icon (inline SVG, no icon package installed)
function BloodDropIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <line x1="4" x2="20" y1="6" y2="6" />
      <line x1="4" x2="20" y1="12" y2="12" />
      <line x1="4" x2="20" y1="18" y2="18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();

  // Better Auth session: tells us if a user is logged in
  const { data: session, isPending } = useSession();
  const user = session?.user;

  // Mobile menu open/close state
  const [isOpen, setIsOpen] = useState(false);

  function isActive(href: string) {
    if (href === "/") return pathname === "/";
    return pathname.startsWith(href);
  }

  async function handleLogout() {
    setIsOpen(false);
    try {
      await signOut();
    } catch {
      // Ignore logout errors and leave the page anyway
    }
    router.push("/");
    router.refresh();
  }

  // First letter of the user name, used as avatar text
  const userInitial = (user?.name?.trim().charAt(0) || "U").toUpperCase();

  const linkClass = (href: string) =>
    `text-sm font-medium transition ${
      isActive(href) ? "text-red-600" : "text-zinc-700 hover:text-red-600"
    }`;

  return (
    <header className="sticky top-0 z-50 border-b border-zinc-200 bg-white/95 shadow-sm backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2"
          aria-label="BloodConnect home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-red-600 text-white shadow-sm">
            <BloodDropIcon />
          </span>
          <span className="text-xl font-bold tracking-tight text-zinc-900">
            Blood<span className="text-red-600">Connect</span>
          </span>
        </Link>

        {/* Desktop menu links */}
        <nav className="hidden items-center gap-8 md:flex" aria-label="Main">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={linkClass(link.href)}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Desktop auth area */}
        <div className="hidden items-center gap-3 md:flex">
          {isPending ? (
            // Placeholder while the session is loading (avoids button flash)
            <span
              className="h-9 w-28 animate-pulse rounded-lg bg-zinc-100"
              aria-hidden="true"
            />
          ) : user ? (
            <>
              <div
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-red-100 text-sm font-bold text-red-700"
                title={user.name}
              >
                {user.image ? (
                  <Image
                    src={user.image}
                    alt={user.name}
                    width={36}
                    height={36}
                    unoptimized
                    className="h-9 w-9 rounded-full object-cover"
                  />
                ) : (
                  userInitial
                )}
              </div>
              <Link
                href="/dashboard"
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600"
              >
                Dashboard
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
              >
                Register
              </Link>
            </>
          )}
        </div>

        {/* Mobile hamburger button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label="Toggle menu"
          className="rounded-lg p-2 text-zinc-700 transition hover:bg-zinc-100 md:hidden"
        >
          {isOpen ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>

      {/* Mobile menu panel (smooth open/close animation) */}
      <div
        className={`overflow-hidden transition-all duration-300 md:hidden ${
          isOpen
            ? "visible max-h-[480px] opacity-100"
            : "pointer-events-none invisible max-h-0 opacity-0"
        }`}
      >
        <nav
          className="space-y-1 border-t border-zinc-100 px-4 py-4"
          aria-label="Mobile"
        >
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setIsOpen(false)}
              className={`block rounded-lg px-3 py-2.5 text-base font-medium transition ${
                isActive(link.href)
                  ? "bg-red-50 text-red-600"
                  : "text-zinc-700 hover:bg-zinc-50 hover:text-red-600"
              }`}
            >
              {link.label}
            </Link>
          ))}

          {/* Mobile auth area */}
          {!isPending && (
            <div className="flex flex-col gap-2 border-t border-zinc-100 pt-4">
              {user ? (
                <>
                  <div className="flex items-center gap-3 px-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-red-100 text-sm font-bold text-red-700">
                      {user.image ? (
                        <Image
                          src={user.image}
                          alt={user.name}
                          width={36}
                          height={36}
                          unoptimized
                          className="h-9 w-9 rounded-full object-cover"
                        />
                      ) : (
                        userInitial
                      )}
                    </div>
                    <span className="truncate text-sm font-medium text-zinc-700">
                      {user.name}
                    </span>
                  </div>
                  <Link
                    href="/dashboard"
                    onClick={() => setIsOpen(false)}
                    className="rounded-lg border border-zinc-300 px-4 py-2.5 text-center text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600"
                  >
                    Dashboard
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
                  >
                    Logout
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setIsOpen(false)}
                    className="rounded-lg border border-zinc-300 px-4 py-2.5 text-center text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setIsOpen(false)}
                    className="rounded-lg bg-red-600 px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-red-700"
                  >
                    Register
                  </Link>
                </>
              )}
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
