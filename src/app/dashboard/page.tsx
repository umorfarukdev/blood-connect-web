"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { authClient, useSession } from "@/app/lib/auth-client";
import {
  deleteDonationRequest,
  getDashboardStats,
  getMyDonationRequests,
  updateDonationRequest,
  type DashboardStats,
  type DonationRequest,
  type DonationRequestStatus,
} from "@/app/lib/api-client";
import {
  fetchFundingRecords,
  formatAmount,
  sumFunding,
} from "@/app/lib/funding";
import { DashboardCharts } from "@/components/shared/dashboard-charts";
import WelcomeBanner from "@/components/shared/welcome-banner";

const statusLabels: Record<DonationRequestStatus, string> = {
  pending: "Pending",
  inprogress: "In Progress",
  done: "Done",
  canceled: "Canceled",
};

const statusBadgeClass: Record<DonationRequestStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  inprogress: "bg-blue-100 text-blue-800",
  done: "bg-green-100 text-green-800",
  canceled: "bg-red-100 text-red-700",
};

function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatTime(time: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return time;
  const hour24 = Number(match[1]);
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${match[2]} ${suffix}`;
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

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
function UsersIcon() {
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
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}
function HeartIcon() {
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
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}
function MoneyIcon() {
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
      <path d="M12 2v20" />
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  );
}

function StatCard({
  label,
  value,
  icon,
  iconClass,
}: {
  label: string;
  value: number | string;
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
    <div className="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="break-words text-sm font-medium text-zinc-900 sm:text-right">
        {children}
      </dd>
    </div>
  );
}

function showValue(value: string | null | undefined): string {
  return value?.trim() ? value : "Not provided";
}
function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user;

  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DonationRequest | null>(
    null,
  );
  // Funding total from database (same source as /funding page).
  const [fundingSummary, setFundingSummary] = useState({ total: 0, count: 0 });

  useEffect(() => {
    let cancelled = false;
    void fetchFundingRecords()
      .then((records) => {
        if (!cancelled) {
          setFundingSummary({
            total: sumFunding(records),
            count: records.length,
          });
        }
      })
      .catch(() => {
        // Keep zeros if funding records cannot be loaded.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;
    let cancelled = false;
    getMyDonationRequests(userId)
      .then((data) => {
        if (!cancelled) setRequests(data);
      })
      .catch(() => {
        if (!cancelled) setRequests([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRequests(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Role detection (same pattern as the other dashboard pages) — derived
  // before the early return so the statistics effect below can use it.
  const role =
    user?.role
      ?.split(",")
      .map((r) => r.trim().toLowerCase())
      .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isAdmin = role === "admin";
  const isVolunteer = role === "volunteer";
  const isStaff = isAdmin || isVolunteer;

  // Platform-wide statistics (Admin: 6 cards, Volunteer: 4 cards) loaded from
  // real database counts via existing endpoints. Donors keep their personal
  // stats below, which need no extra request.
  const [platformStats, setPlatformStats] = useState<DashboardStats | null>(
    null,
  );
  const [totalUsers, setTotalUsers] = useState<number | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState("");
  const [statsRetryKey, setStatsRetryKey] = useState(0);

  // Loads real database counts for Admin/Volunteer. State is only updated
  // inside the async callbacks (never synchronously in the effect body);
  // the retry button flips loading/error from its event handler instead.
  useEffect(() => {
    if (!isStaff) return;
    let cancelled = false;
    (async () => {
      try {
        const statsPromise = getDashboardStats();
        // Total users come from the Better Auth Admin Plugin (server-enforced
        // admin-only); volunteers never call it, so no 403 is possible.
        const usersPromise = isAdmin
          ? authClient.admin
              .listUsers({ query: { limit: 1 } })
              .then((result) => {
                if (result.error) {
                  throw new Error(
                    result.error.message || "Failed to load user statistics.",
                  );
                }
                return result.data?.total ?? 0;
              })
          : Promise.resolve(null);
        const [nextStats, nextTotalUsers] = await Promise.all([
          statsPromise,
          usersPromise,
        ]);
        if (!cancelled) {
          setPlatformStats(nextStats);
          setTotalUsers(nextTotalUsers);
          setStatsError("");
          setStatsLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setPlatformStats(null);
          setTotalUsers(null);
          setStatsError(
            errorMessage(err, "Could not load dashboard statistics."),
          );
          setStatsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isStaff, isAdmin, statsRetryKey]);

  /** Retry button: show loading again, then re-run the effect above. */
  function retryStats() {
    setStatsLoading(true);
    setStatsError("");
    setStatsRetryKey((key) => key + 1);
  }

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

  const userId = user.id;
  const firstName = user.name.trim().split(" ")[0] || "Donor";
  const userInitial = (user.name.trim().charAt(0) || "U").toUpperCase();
  const isBlocked = user.status?.toLowerCase() === "blocked";
  const isActive = user.status?.toLowerCase() === "active";
  const statusBadge = isBlocked
    ? "bg-red-50 text-red-700"
    : isActive
      ? "bg-green-50 text-green-700"
      : "bg-zinc-100 text-zinc-600";

  const recentRequests = requests.slice(0, 3);
  const stats = {
    totalRequests: requests.length,
    pendingRequests: requests.filter((r) => r.status === "pending").length,
    inProgressRequests: requests.filter((r) => r.status === "inprogress")
      .length,
    completedDonations: requests.filter((r) => r.status === "done").length,
  };

  async function handleStatusUpdate(
    request: DonationRequest,
    status: "done" | "canceled",
  ) {
    setActionError("");
    setActionSuccess("");
    setBusyId(request._id);
    try {
      const updated = await updateDonationRequest(
        request._id,
        { status },
        userId,
        role || undefined,
      );
      setRequests((prev) =>
        prev.map((r) => (r._id === updated._id ? updated : r)),
      );
      setActionSuccess(
        `Request marked as ${status === "done" ? "done" : "canceled"}.`,
      );
    } catch (err) {
      setActionError(errorMessage(err, "Could not update the request status."));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setActionError("");
    setActionSuccess("");
    setBusyId(confirmDelete._id);
    try {
      await deleteDonationRequest(confirmDelete._id, userId, role || undefined);
      setRequests((prev) => prev.filter((r) => r._id !== confirmDelete._id));
      setActionSuccess("Donation request deleted.");
      setConfirmDelete(null);
    } catch (err) {
      setActionError(errorMessage(err, "Could not delete the request."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="min-h-screen bg-red-50/60 mt-16">
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {isBlocked && (
          <p
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700"
          >
            Your account is blocked. You can view information, but actions are
            currently restricted.
          </p>
        )}

        <WelcomeBanner
          firstName={firstName}
          isBlocked={isBlocked}
          isAdmin={isAdmin}
          isVolunteer={isVolunteer}
        />

        <div className="grid gap-6 lg:grid-cols-3">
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
                  className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge}`}
                >
                  {user.status ? capitalize(user.status) : "Not provided"}
                </span>
              </ProfileRow>
            </dl>
          </section>

          <section
            className="lg:col-span-2"
            aria-busy={isStaff && statsLoading}
          >
            {isStaff ? (
              statsLoading ? (
                /* Loading state: pulsing card skeletons */
                <div className="grid gap-4 sm:grid-cols-2" aria-hidden="true">
                  {Array.from({ length: isAdmin ? 7 : 6 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-[92px] animate-pulse rounded-2xl border border-zinc-200 bg-white shadow-sm"
                    />
                  ))}
                </div>
              ) : statsError ? (
                /* Error state: friendly message + retry */
                <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm">
                  <p role="alert" className="text-sm font-medium text-red-600">
                    {statsError}
                  </p>
                  <button
                    type="button"
                    onClick={retryStats}
                    className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                  >
                    Try Again
                  </button>
                </div>
              ) : platformStats ? (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {isAdmin && (
                      <StatCard
                        label="Total Users"
                        value={totalUsers ?? 0}
                        icon={<UsersIcon />}
                        iconClass="bg-violet-50 text-violet-600"
                      />
                    )}
                    <StatCard
                      label="Total Donors"
                      value={platformStats.activeDonors}
                      icon={<HeartIcon />}
                      iconClass="bg-teal-50 text-teal-600"
                    />
                    <StatCard
                      label="Total Funding"
                      value={formatAmount(fundingSummary.total)}
                      icon={<MoneyIcon />}
                      iconClass="bg-emerald-50 text-emerald-600"
                    />
                    <StatCard
                      label="Total Donation Requests"
                      value={platformStats.totalRequests}
                      icon={<DropletIcon />}
                      iconClass="bg-red-50 text-red-600"
                    />
                    <StatCard
                      label="Pending Requests"
                      value={platformStats.pendingRequests}
                      icon={<ClockIcon />}
                      iconClass="bg-amber-50 text-amber-600"
                    />
                    <StatCard
                      label="In Progress Requests"
                      value={platformStats.inProgressRequests}
                      icon={<ProgressIcon />}
                      iconClass="bg-blue-50 text-blue-600"
                    />
                    <StatCard
                      label="Completed Donations"
                      value={platformStats.completedRequests}
                      icon={<CheckIcon />}
                      iconClass="bg-green-50 text-green-600"
                    />
                  </div>
                  <p className="mt-3 text-center text-xs text-zinc-400">
                    Real platform statistics from the database.
                  </p>
                  {platformStats.totalRequests === 0 && (
                    /* Empty state: nothing to count yet */
                    <p className="mt-3 rounded-lg bg-zinc-50 px-4 py-3 text-center text-sm text-zinc-500">
                      No donation requests yet — new statistics will appear here
                      as requests come in.
                    </p>
                  )}
                </>
              ) : null
            ) : (
              /* Donor: personal statistics from this user's own requests */
              <>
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
                  Statistics are based on your real donation requests.
                </p>
              </>
            )}
          </section>
        </div>

        {/* Total funding (demo/frontend-only — reads the same local records as /funding). */}
        {isStaff && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                  Funding statistics
                </p>
                <h2 className="mt-2 text-lg font-bold text-zinc-900">
                  Total funding
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Total contributions recorded on the funding page.
                </p>
              </div>
              <Link
                href="/funding"
                className="inline-flex items-center self-start rounded-full border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100"
              >
                Open Funding page
              </Link>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5">
                <p className="text-sm font-medium text-zinc-600">
                  Total funded
                </p>
                <p className="mt-2 text-3xl font-bold text-zinc-900">
                  {formatAmount(fundingSummary.total)}
                </p>
                <p className="mt-2 text-xs text-zinc-500">
                  All recorded funding (BDT).
                </p>
              </div>
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5">
                <p className="text-sm font-medium text-zinc-600">
                  Total contributions
                </p>
                <p className="mt-2 text-3xl font-bold text-zinc-900">
                  {fundingSummary.count}
                </p>
                <p className="mt-2 text-xs text-zinc-500">
                  Number of funding records.
                </p>
              </div>
            </div>
          </section>
        )}

        {isStaff && <DashboardCharts />}

        {/* Recent donation requests (hidden when none exist) */}
        {!isLoadingRequests && recentRequests.length > 0 && (
          <section className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">
                  Recent Donation Requests
                </h2>
                <p className="mt-1 text-sm text-zinc-500">
                  Your latest {recentRequests.length} request
                  {recentRequests.length === 1 ? "" : "s"}.
                </p>
              </div>
              <Link
                href="/dashboard/my-donation-requests"
                className="inline-flex items-center rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                View My All Requests
              </Link>
            </div>

            {actionError && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {actionError}
              </p>
            )}
            {actionSuccess && (
              <p className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">
                {actionSuccess}
              </p>
            )}

            {/* Mobile */}
            <div className="block lg:hidden">
              {recentRequests.map((request) => {
                const isBusy = busyId === request._id;
                const showDonorInfo = request.status === "inprogress";
                const donorInfo = showDonorInfo
                  ? [request.donorName, request.donorEmail]
                      .filter(Boolean)
                      .join(" • ") || "Not available"
                  : "—";
                const isVolunteerRole = role === "volunteer";
                return (
                  <article
                    key={request._id}
                    className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-zinc-900">
                          {request.recipientName}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500">
                          {request.district}, {request.upazila}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClass[request.status]}`}
                      >
                        {statusLabels[request.status]}
                      </span>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                      <div>
                        <dt className="text-xs text-zinc-500">Blood Group</dt>
                        <dd className="font-semibold text-red-700">
                          {request.bloodGroup}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-zinc-500">Date</dt>
                        <dd className="text-zinc-700">
                          {formatDate(request.donationDate)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-zinc-500">Time</dt>
                        <dd className="text-zinc-700">
                          {formatTime(request.donationTime)}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-xs text-zinc-500">Donor Info</dt>
                        <dd className="break-words text-zinc-700">
                          {donorInfo}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {request.status === "inprogress" && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy || isBlocked}
                            onClick={() => handleStatusUpdate(request, "done")}
                            className="rounded-md bg-green-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            Done
                          </button>
                          <button
                            type="button"
                            disabled={isBusy || isBlocked}
                            onClick={() =>
                              handleStatusUpdate(request, "canceled")
                            }
                            className="rounded-md bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            Cancel
                          </button>
                        </>
                      )}
                      {!isVolunteerRole && (
                        <Link
                          href={`/dashboard/donation-requests/edit/${request._id}`}
                          className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600"
                        >
                          Edit
                        </Link>
                      )}
                      {!isVolunteerRole && (
                        <button
                          type="button"
                          disabled={isBusy || isBlocked}
                          onClick={() => {
                            setActionError("");
                            setActionSuccess("");
                            setConfirmDelete(request);
                          }}
                          className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          Delete
                        </button>
                      )}
                      <Link
                        href={`/dashboard/donation-requests/${request._id}`}
                        className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600"
                      >
                        View
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Tablet + Desktop */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="min-w-[860px] w-full divide-y divide-zinc-200 text-left text-sm">
                <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                  <tr>
                    <th className="px-3 py-3 font-semibold">Recipient Name</th>
                    <th className="px-3 py-3 font-semibold">
                      Recipient Location
                    </th>
                    <th className="px-3 py-3 font-semibold">Donation Date</th>
                    <th className="px-3 py-3 font-semibold">Time</th>
                    <th className="px-3 py-3 font-semibold">Blood Group</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 font-semibold">Donor Info</th>
                    <th className="px-3 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {recentRequests.map((request) => {
                    const isBusy = busyId === request._id;
                    const showDonorInfo = request.status === "inprogress";
                    const donorInfo = showDonorInfo
                      ? [request.donorName, request.donorEmail]
                          .filter(Boolean)
                          .join(" • ") || "Not available"
                      : "—";
                    const isVolunteerRole = role === "volunteer";
                    return (
                      <tr key={request._id} className="align-top">
                        <td className="px-3 py-3 font-medium text-zinc-900">
                          {request.recipientName}
                        </td>
                        <td className="px-3 py-3 text-zinc-600">
                          {request.district}, {request.upazila}
                        </td>
                        <td className="px-3 py-3 text-zinc-600 whitespace-nowrap">
                          {formatDate(request.donationDate)}
                        </td>
                        <td className="px-3 py-3 text-zinc-600 whitespace-nowrap">
                          {formatTime(request.donationTime)}
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex rounded-md bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">
                            {request.bloodGroup}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClass[request.status]}`}
                          >
                            {statusLabels[request.status]}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-zinc-600">{donorInfo}</td>
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-2">
                            {request.status === "inprogress" && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy || isBlocked}
                                  onClick={() =>
                                    handleStatusUpdate(request, "done")
                                  }
                                  className="rounded-md bg-green-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Done
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy || isBlocked}
                                  onClick={() =>
                                    handleStatusUpdate(request, "canceled")
                                  }
                                  className="rounded-md bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            {!isVolunteerRole && (
                              <Link
                                href={`/dashboard/donation-requests/edit/${request._id}`}
                                className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600"
                              >
                                Edit
                              </Link>
                            )}
                            {!isVolunteerRole && (
                              <button
                                type="button"
                                disabled={isBusy || isBlocked}
                                onClick={() => {
                                  setActionError("");
                                  setActionSuccess("");
                                  setConfirmDelete(request);
                                }}
                                className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                Delete
                              </button>
                            )}
                            <Link
                              href={`/dashboard/donation-requests/${request._id}`}
                              className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600"
                            >
                              View
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {isLoadingRequests && (
          <section
            className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
            aria-hidden="true"
          >
            <div className="h-6 w-56 animate-pulse rounded bg-zinc-100" />
            <div className="mt-4 h-32 animate-pulse rounded bg-zinc-50" />
          </section>
        )}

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
            {!isVolunteer && (
              <QuickAction
                title="Create Donation Request"
                description="Request blood for yourself or someone in need."
                href="/dashboard/create-donation-request"
                disabled={isBlocked}
              />
            )}
            <QuickAction
              title="My Donation Requests"
              description="View and track all your requests."
              href="/dashboard/my-donation-requests"
            />
            <QuickAction
              title="My Profile"
              description="View your profile and account details."
              href="/dashboard/profile"
            />
          </div>
        </section>
      </div>

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={() => !busyId && setConfirmDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm delete"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-zinc-900">
              Delete donation request?
            </h3>
            <p className="mt-2 text-sm text-zinc-600">
              This will permanently delete the request for{" "}
              <span className="font-semibold">
                {confirmDelete.recipientName}
              </span>
              . This action cannot be undone.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleDelete}
                disabled={busyId === confirmDelete._id}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busyId === confirmDelete._id ? "Deleting..." : "Yes, Delete"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                disabled={busyId === confirmDelete._id}
                className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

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
      className="block rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-red-300 hover:shadow"
    >
      {content}
    </Link>
  );
}
