"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import {
  getAllDonationRequests,
  type AdminDonationRequestListResult,
  type AdminDonationRequestListMeta,
  type AdminDonationRequestFilters,
  type BloodGroup,
  type DonationRequest,
  type DonationRequestStatus,
  updateDonationRequest,
} from "@/app/lib/api-client";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

// Shared Tailwind classes
const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-200";
const fieldErrorClass = "mt-1 text-sm text-red-600 dark:text-red-400";

const statusLabels: Record<DonationRequestStatus, string> = {
  pending: "Pending",
  inprogress: "In Progress",
  done: "Done",
  canceled: "Canceled",
};

const statusBadgeClass: Record<DonationRequestStatus, string> = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  inprogress: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  done: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  canceled: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
};

function StatusBadge({ status }: { status: DonationRequestStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClass[status]}`}
    >
      {statusLabels[status]}
    </span>
  );
}

/** "2026-01-12" -> "Jan 12, 2026" (UTC, so the day never shifts by timezone). */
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

/** "14:30" -> "2:30 PM" */
function formatTime(time: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return time;
  const hour24 = Number(match[1]);
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${match[2]} ${suffix}`;
}

/** ISO timestamp -> "Jan 12, 2026, 2:30 PM" */
function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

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

export default function AdminAllDonationRequestsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const userId = user?.id ?? "";
  const isBlocked = user?.status?.toLowerCase() === "blocked";

  // Role detection
  const role = user?.role
    ?.split(",")
    .map((r) => r.trim().toLowerCase())
    .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isAdmin = role === "admin";
  const isVolunteer = role === "volunteer";

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  // Filters state
  const [filters, setFilters] = useState<{
    bloodGroup: BloodGroup | "";
    district: string;
    upazila: string;
    status: DonationRequestStatus | "";
  }>({
    bloodGroup: "",
    district: "",
    upazila: "",
    status: "",
  });

  // Page control - separate from filters
  const [page, setPage] = useState(1);

  const [list, setList] = useState<AdminDonationRequestListResult | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [success, setSuccess] = useState("");

  const [selected, setSelected] = useState<DonationRequest | null>(null);
  const [statusUpdateId, setStatusUpdateId] = useState<string | null>(null);
  const [statusUpdateError, setStatusUpdateError] = useState("");
  const [statusUpdateSuccess, setStatusUpdateSuccess] = useState("");

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getAllDonationRequests({ status: "", bloodGroup: "", district: "", upazila: "" })
      .then((data) => {
        if (!cancelled) {
          setList(data);
          setLoadError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            errorMessage(err, "Failed to load donation requests. Please try again."),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function handleRetry() {
    setIsLoadingList(true);
    setLoadError("");
    try {
      const data = await getAllDonationRequests({ status: "", bloodGroup: "", district: "", upazila: "" });
      setList(data);
    } catch (err) {
      setLoadError(
        errorMessage(err, "Failed to load donation requests. Please try again."),
      );
    } finally {
      setIsLoadingList(false);
    }
  }

  async function applyFilters(newFilters: typeof filters) {
    setFilters(newFilters);
    setIsLoadingList(true);
    setLoadError("");
    try {
      const data = await getAllDonationRequests({
        ...newFilters,
        page: page,
      } as AdminDonationRequestFilters);
      setList(data);
    } catch (err) {
      setLoadError(
        errorMessage(err, "Failed to load donation requests. Please try again."),
      );
    } finally {
      setIsLoadingList(false);
    }
  }

  async function handleStatusUpdate(
    requestId: string,
    newStatus: DonationRequestStatus,
  ) {
    if (
      !window.confirm(
        `Are you sure you want to change this request status to "${newStatus}"?`,
      )
    ) {
      return;
    }

    setStatusUpdateId(requestId);
    setStatusUpdateError("");
    setStatusUpdateSuccess("");

    try {
      const updated = await updateDonationRequest(requestId, { status: newStatus });
      const currentFilters = filters;
      const data = await getAllDonationRequests({
        ...currentFilters,
        page: page,
      } as AdminDonationRequestFilters);
      setList(data);
      setStatusUpdateSuccess("Donation request status updated successfully.");
    } catch (err) {
      setStatusUpdateError(
        errorMessage(err, "Failed to update donation request status. Please try again."),
      );
    } finally {
      setStatusUpdateId(null);
    }
  }

  function replaceRequest(updated: DonationRequest) {
    if (!list?.items) return;
    setList({
      items: list.items.map((item) =>
        item._id === updated._id ? updated : item,
      ),
      meta: list.meta,
    });
    setSelected((prev) => (prev?._id === updated._id ? updated : prev));
  }

  if (isPending || !user) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
        <span className="h-12 w-12 animate-pulse rounded-full bg-red-100" aria-hidden="true" />
        <p className="text-sm text-zinc-500">Loading...</p>
      </main>
    );
  }

  // Derived values
  const hasItems = list?.items && list.items.length > 0;
  const listItemsText = "request";

  if (isLoadingList) {
    return (
      <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div></div>
            <div className="relative"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() => applyFilters({ bloodGroup: "", district: "", upazila: "", status: "" })} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
            >
              Clear All
            </button>
            <button
              onClick={() => applyFilters(filters)} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Apply Filters
            </button>
          </div>

          <div className="mt-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
              {[0, 1, 2].map((index) => (
                <div key={index} className="h-44 animate-pulse rounded-2xl bg-white dark:bg-zinc-900" />
              ))}
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div></div>
            <div className="relative"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() => applyFilters({ bloodGroup: "", district: "", upazila: "", status: "" })} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
            >
              Clear All
            </button>
            <button
              onClick={() => applyFilters(filters)} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Apply Filters
            </button>
          </div>

          <div className="mt-6">
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center dark-border-zinc-800 dark:bg-zinc-900">
              <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
                {loadError}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition:hover:bg-red-700"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!hasItems) {
    return (
      <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div></div>
            <div className="relative"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() => applyFilters({ bloodGroup: "", district: "", upazila: "", status: "" })} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
            >
              Clear All
            </button>
            <button
              onClick={() => applyFilters(filters)} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Apply Filters
            </button>
          </div>

          <div className="mt-6">
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center sm:p-12 dark-border-zinc-800 dark:bg-zinc-900">
              <p className="text-lg font-semibold text-zinc-900 dark:text-white">
                No donation requests found
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                No donation requests match the selected filters. Try adjusting the
                blood group, district, upazila, or status filters.
              </p>
              <div className="mt-5">
                <button
                  onClick={() => applyFilters({ bloodGroup: "", district: "", upazila: "", status: "" })} className="inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition:hover:bg-red-700"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  /* Has items - show full list with pagination and cards */
  return (
    <main className="min-h-screen bg-red-50/60 dark:bg-zin-950">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
              All Donation Requests
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              View all donation requests across the system
            </p>
          </div>

          <div className="relative">
            <select
              value={filters.status}
              onChange={(e) => {
                setFilters({
                  ...filters,
                  status:
                    e.target.value === ""
                      ? ""
                      : e.target.value as DonationRequestStatus,
                });
              }}
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="inprogress">In Progress</option>
              <option value="done">Done</option>
              <option value="canceled">Canceled</option>
            </select>
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">
              →
            </span>
          </div>

          <div className="relative mt-2 sm:mt-0">
            <select
              value={filters.bloodGroup}
              onChange={(e) => {
                setFilters({ ...filters, bloodGroup: e.target.value as BloodGroup });
              }}
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            >
              <option value="">All Blood Groups</option>
              {bloodGroups.map((group) => (
                <option key={group} value={group}>
                  {group}
                </option>
              ))}
            </select>
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">
              →
            </span>
          </div>

          <div className="relative mt-2 sm:mt-0">
            <input
              value={filters.district}
              onChange={(e) => {
                setFilters({ ...filters, district: e.target.value });
              }}
              placeholder="District"
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">
              →
            </span>
          </div>

          <div className="relative mt-2 sm:mt-0">
            <input
              value={filters.upazila}
              onChange={(e) => {
                setFilters({ ...filters, upazila: e.target.value });
              }}
              placeholder="Upazila"
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">
              →
            </span>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={() => applyFilters({ bloodGroup: "", district: "", upazila: "", status: "" })} className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
          >
            Clear All
          </button>
          <button
            onClick={() => applyFilters(filters)} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Apply Filters
          </button>
        </div>

        <div className="mt-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-4">
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Showing{" "}
              {list?.meta.total === 0
                ? "0"
                : Math.min(
                    (list?.meta.page - 1) * list?.meta.limit + 1,
                    list?.meta.total,
                  )}{" - "}{" "}
              {Math.min(list?.meta.page * list?.meta.limit, list?.meta.total)}{" "}{
                  "of"
                } {" "}{listItemsText}{list?.meta.total === 1 ? "" : "s"}
            </p>
            <p className="text-sm text-zinc-600 dark:text-zinc-300">
              Page {list?.meta.page} of {list?.meta.totalPages}
            </p>
          </div>

          <div className="flex gap-2">
            {list?.meta.page > 1 ? (
              <button
                onClick={() => {
                  setPage(list?.meta.page - 1);
                  applyFilters({ ...filters, page: list?.meta.page - 1 } as AdminDonationRequestFilters);
                }}
                disabled={isLoadingList}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
              >
                Previous
              </button>
            ) : null}
            {list?.meta.page < list?.meta.totalPages ? (
              <button
                onClick={() => {
                  setPage(list?.meta.page + 1);
                  applyFilters({ ...filters, page: list?.meta.page + 1 } as AdminDonationRequestFilters);
                }}
                disabled={isLoadingList}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
              >
                Next
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list?.items.map((req) => {
            const canModify = isAdmin || isVolunteer ? req.status === "pending" : false;
            const isBusy = statusUpdateId === req._id;
            return (
              <article
                key={req._id}
                className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 truncate text-base font-bold text-zinc-900 dark:text-white">
                    {req.recipientName}
                  </h2>
                  <StatusBadge status={req.status} />
                </div>

                <div className="mt-3 space-y-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Requester:
                    </span>{" "}
                    {req.requesterName} ({req.requesterEmail})
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Recipient:
                    </span>{" "}
                    {req.recipientName}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Blood Group:
                    </span>{" "}
                    <span className="inline-flex rounded-md bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
                      {req.bloodGroup}
                    </span>
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Location:
                    </span>{" "}
                    {req.upazila}, {req.district}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Hospital:
                    </span>{" "}
                    {req.hospitalName}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Full Address:
                    </span>{" "}
                    {req.fullAddress}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Date & Time:
                    </span>{" "}
                    {formatDate(req.donationDate)} at{" "}
                    {formatTime(req.donationTime)}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Message:
                    </span>{" "}
                    {req.requestMessage.trim() || "No message provided."}
                  </p>
                </div>

                <div className="mt-auto pt-5">
                  {statusUpdateId === req._id ? (
                    <div className="rounded-lg bg-red-50 px-3 py-3 dark:bg-red-950">
                      <p className="text-sm font-medium text-red-700 dark:text-red-300">
                        Updating status...
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {canModify && (
                        <button
                          type="button"
                          onClick={() => handleStatusUpdate(req._id, "inprogress")}
                          disabled={isBusy}
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-700 transition:hover:border-red-600:hover:text-red-600 dark:border-zinc-700 dark:text-zinc-200"
                        >
                          In Progress
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleStatusUpdate(req._id, "done")}
                        disabled={isBusy}
                        className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-700 transition:hover:border-red-600:hover:text-red-600 dark:border-zinc-700 dark:text-zinc-200"
                        >
                          Done
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusUpdate(req._id, "canceled")}
                          disabled={isBusy}
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-700 transition:hover:border-red-600:hover:text-red-600 dark:border-zinc-700 dark:text-zinc-200"
                        >
                          Canceled
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
        </div>
      </div>
    </main>
  );
}