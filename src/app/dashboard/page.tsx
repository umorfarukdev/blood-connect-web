"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import Image from "next/image";

// ---------------------------------------------------------------------------
// Donation request statistics (placeholder)
// There is no donation-request API/database model yet, so these are real
// zero values — NOT fake data. Wire them to the API in a later step.
// ---------------------------------------------------------------------------
const stats = {
  totalRequests: 0,
  pendingRequests: 0,
  inProgressRequests: 0,
  completedDonations: 0,
};

// --- Small inline SVG icons (no icon package is installed in this project) ---
function DropletIcon() {
  return (
    <svg
      width="20"
      height="20"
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

function ClockIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function ProgressIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

// --- Small reusable pieces used on this page ---

function StatCard({
  label,
  value,
  icon,
  iconClass,
}: {
  label: string;
  value: number;
  icon: ReactNode;
  iconClass: string;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${iconClass}`}
      >
        {icon}
      </span>
      <div>
        <p className="text-2xl font-bold text-zinc-900">{value}</p>
        <p className="text-sm text-zinc-500">{label}</p>
      </div>
    </div>
  );
}

function ProfileRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-zinc-900">
        {children}
      </dd>
    </div>
  );
}

// Show "Not provided" when an optional profile field is empty
function showValue(value: string | null | undefined): string {
  return value?.trim() ? value : "Not provided";
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function DashboardPage() {
  const router = useRouter();

  // Reuse the existing Better Auth session — no new auth system
  const { data: session, isPending } = useSession();
  const user = session?.user;

  // Dashboard is only for logged-in users: send guests to the Login page
  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  // While loading (or redirecting a guest), show a simple loading state
  if (isPending || !user) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
        <span className="flex h-12 w-12 animate-pulse items-center justify-center rounded-full bg-red-100 text-red-600">
          <DropletIcon />
        </span>
        <p className="text-sm text-zinc-500">Loading your dashboard...</p>
      </main>
    );
  }

  const firstName = user.name.trim().split(" ")[0] || "Donor";
  const userInitial = (user.name.trim().charAt(0) || "U").toUpperCase();

  const role = user?.role
    ?.split(",")
    .map((r) => r.trim().toLowerCase())
    .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isAdmin = role === "admin";
  const isVolunteer = role === "volunteer";
  const isBlocked = user.status?.toLowerCase() === "blocked";

  const isActive = user.status?.toLowerCase() === "active";

  const statusBadgeClass = isBlocked
    ? "bg-red-50 text-red-700"
    : isActive
    ? "bg-green-50 text-green-700"
    : "bg-zinc-100 text-zinc-600";

  const createRequestButtonClass =
    "inline-block rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-red-700 shadow-sm transition:hover:bg-red-50";

  return (
    <main className="min-h-screen bg-red-50/60">
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Blocked account warning */}
        {isBlocked && (
          <p
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700"
          >
            Your account is blocked. You can view your dashboard, but you cannot
            create donation requests or use donor actions. Please contact the
            administrator for help.
          </p>
        )}

        {/* 1. Welcome section */}
        <section className="rounded-2xl bg-gradient-to-r from-red-700 to-red-500 p-6 text-white shadow-md sm:p-8">
          <h1 className="text-2xl font-bold sm:text-3xl">
            Welcome back, {firstName}!
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-red-50 sm:text-base">
            One donation can save up to three lives. Thank you for being a hero
            — create a request when you or someone you know needs blood.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {isBlocked ? (
              <button
                type="button"
                disabled
                title="Blocked accounts cannot create donation requests"
                className={`${createRequestButtonClass} cursor-not-allowed opacity-60`}
              >
                Create Donation Request
              </button>
            ) : (
              <Link
                href="/donation-requests/create"
                className={createRequestButtonClass}
              >
                Create Donation Request
              </Link>
            )}
            {isAdmin && (
              <Link
                href="/dashboard/users"
                className="inline-block rounded-lg border border-white px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Manage Users
              </Link>
            )}
            {isVolunteer && (
              <Link
                href="/dashboard/all-blood-donation-request"
                className="inline-block rounded-lg border border-white px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                All Donation Requests →
              </Link>
            )}
          </div>
        </section>

        {/* 2 + 3. Profile summary and statistics */}
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Profile summary card (display only — role/status cannot be changed here) */}
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-red-600 text-xl font-bold text-white">
                {user.image ? (
                  <Image
                    src={user.image}
                    alt={`${user.name}'s profile picture`}
                    width={56}
                    height={56}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                ) : (
                  userInitial
                )}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-zinc-900">
                  {user.name}
                </h2>
                <p className="mt-1 inline-block rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                  {user.role ? capitalize(user.role) : "Not provided"}
                </p>
              </div>
            </div>

            <dl className="mt-4 divide-y divide-zinc-100">
              <ProfileRow label="Email">{showValue(user.email)}</ProfileRow>
              <ProfileRow label="Blood Group">
                {showValue(user.bloodGroup)}
              </ProfileRow>
              <ProfileRow label="District">
                {showValue(user.district)}
              </ProfileRow>
              <ProfileRow label="Upazila">{showValue(user.upazila)}</ProfileRow>
              <ProfileRow label="Role">
                {user.role ? capitalize(user.role) : "Not provided"}
              </ProfileRow>
              <ProfileRow label="Account Status">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass}`}
                >
                  {user.status ? capitalize(user.status) : "Not provided"}
                </span>
              </ProfileRow>
            </dl>
          </section>

          {/* Statistics cards */}
          <section className="lg:col-span-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <StatCard
                label="Total Donation Requests"
                value={stats.totalRequests}
                icon={<DropletIcon />}
                iconClass="bg-red-50 text-red-600"
              />
              <StatCard
                label="Pending Requests"
                value={stats.pendingRequests}
                icon={<ClockIcon />}
                iconClass="bg-amber-50 text-amber-600"
              />
              <StatCard
                label="In Progress Requests"
                value={stats.inProgressRequests}
                icon={<ProgressIcon />}
                iconClass="bg-blue-50 text-blue-600"
              />
              <StatCard
                label="Completed Donations"
                value={stats.completedDonations}
                icon={<CheckIcon />}
                iconClass="bg-green-50 text-green-600"
              />
            </div>
            <p className="mt-3 text-center text-xs text-zinc-400">
              These numbers are currently 0 because the donation request backend
              is not connected yet. They will update automatically once it is
              built.
            </p>
          </section>
        </div>

        {/* 4. Recent donation requests */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-zinc-900">
              Recent Donation Requests
            </h2>
            <Link
              href="/dashboard/my-requests"
              className="text-sm font-semibold text-red-600 hover:underline"
            >
              My Donation Requests →
            </Link>
          </div>

          {/* Empty state: no requests exist yet (no fake records are invented) */}
          <div className="flex flex-col items-center px-4 py-12 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-600">
              <span className="scale-150">
                <DropletIcon />
              </span>
            </span>
            <h3 className="mt-4 font-semibold text-zinc-900">
              No donation requests yet
            </h3>
            <p className="mt-1 max-w-md text-sm text-zinc-500">
              When you create a donation request, your latest requests will
              appear here. You can also see all of them on the My Donation
              Requests page.
            </p>
            <div className="mt-5">
              {isBlocked ? (
                <button
                  type="button"
                  disabled
                  title="Blocked accounts cannot create donation requests"
                  className="cursor-not-allowed rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white opacity-60"
                >
                  Create Donation Request
                </button>
              ) : (
                <Link
                  href="/donation-requests/create"
                  className="inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition:hover:bg-red-700"
                >
                  Create Donation Request
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* 5. Quick actions */}
        <section>
          <h2 className="mb-4 text-lg font-bold text-zinc-900">
            Quick Actions
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <QuickAction
              title="Find Donors"
              description="Search donors by blood group and location."
              href="/find-donors"
            />
            <QuickAction
              title="Create Donation Request"
              description="Request blood for yourself or someone in need."
              href="/donation-requests/create"
              disabled={isBlocked}
            />
            <QuickAction
              title="My Donation Requests"
              description="View and track all your requests."
              href="/dashboard/my-requests"
            />
            <QuickAction
              title="Edit Profile"
              description="Update your blood group, district and upazila."
              href="/dashboard/edit-profile"
            />
          </div>
        </section>
      </div>
    </main>
  );
}

// Reuse existing helpers from the original file

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-2 sm:grid-cols-[160px_1fr]">
      <dt className="font-medium text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="text-zinc-800 dark:text-zinc-100">{value}</dd>
    </div>
  );
}

// Reuse existing component definitions
function QuickAction({
  title,
  description,
  href,
  disabled = false,
}: {
  title: string;
  description: string;
  href: string;
  disabled?: boolean;
}) {
  const content = (
    <>
      <p className="font-semibold text-zinc-900">{title}</p>
      <p className="mt-1 text-sm text-zinc-500">{description}</p>
      <p className="mt-3 text-sm font-semibold text-red-600">
        {disabled ? "Not available for blocked accounts" : "Open page →"}
      </p>
    </>
  );

  if (disabled) {
    return (
      <div className="cursor-not-allowed rounded-2xl border border-zinc-200 bg-white p-5 opacity-60 shadow-sm">
        {content}
      </div>
    );
  }

  return (
    <Link
      href={href}
      className="block rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition:hover:border-red-300 hover:shadow"
    >
      {content}
    </Link>
  );
}