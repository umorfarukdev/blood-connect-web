"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "@/app/lib/auth-client";
import {
  deleteDonationRequest,
  getAllDonationRequests,
  updateDonationRequest,
  type AdminDonationRequestListMeta,
  type BloodGroup,
  type DonationRequest,
  type DonationRequestStatus,
} from "@/app/lib/api-client";
import { DistrictSelect, UpazilaSelect } from "@/components/shared/location-selects";
import { useRouter } from "next/navigation";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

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

const PAGE_SIZE = 10;

const EMPTY_FILTERS = {
  status: "" as "" | DonationRequestStatus,
  bloodGroup: "" as BloodGroup | "",
  district: "",
  upazila: "",
};

export default function AdminAllDonationRequestsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user;

  // Role detection (same pattern as the other dashboard pages)
  const role =
    user?.role
      ?.split(",")
      .map((r) => r.trim().toLowerCase())
      .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isAdmin = role === "admin";
  const isVolunteer = role === "volunteer";
  const isBlocked = user?.status?.toLowerCase() === "blocked";

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  // Donors may only view their own requests — keep them off this page.
  useEffect(() => {
    if (!isPending && session && !isAdmin && !isVolunteer) {
      router.replace("/dashboard/my-donation-requests");
    }
  }, [isPending, session, isAdmin, isVolunteer, router]);

  // Filters state
  const [filters, setFilters] = useState<{
    status: "" | DonationRequestStatus;
    bloodGroup: BloodGroup | "";
    district: string;
    upazila: string;
  }>(EMPTY_FILTERS);

  // Page control
  const [page, setPage] = useState(1);

  const [list, setList] = useState<DonationRequest[] | null>(null);
  const [meta, setMeta] = useState<AdminDonationRequestListMeta | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DonationRequest | null>(null);

  /**
   * Fetches one page of requests and stores the result. All state updates
   * happen in promise callbacks, so this is safe to call from an effect.
   */
  function fetchPage(
    filterValues: typeof filters,
    pageNum: number,
  ): Promise<void> {
    return getAllDonationRequests({
      ...filterValues,
      page: pageNum,
      limit: PAGE_SIZE,
    })
      .then((result) => {
        setList(result.items);
        setMeta(result.meta);
        setLoadError("");
      })
      .catch((err: unknown) => {
        setLoadError(
          errorMessage(err, "Failed to load donation requests. Please try again."),
        );
      });
  }

  async function loadRequests(filterValues: typeof filters, pageNum: number) {
    setIsLoadingList(true);
    setLoadError("");
    try {
      await fetchPage(filterValues, pageNum);
    } finally {
      setIsLoadingList(false);
    }
  }

  // Initial load (admin/volunteer only; donors are redirected above).
  // isLoadingList already starts as true, so no synchronous setState here.
  useEffect(() => {
    if (!user?.id || (!isAdmin && !isVolunteer)) return;
    void fetchPage(EMPTY_FILTERS, 1).then(() => setIsLoadingList(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, isAdmin, isVolunteer]);

  function applyFilters(newFilters: typeof filters) {
    setFilters(newFilters);
    setPage(1);
    void loadRequests(newFilters, 1);
  }

  /** Status filter applies immediately on selection (no Apply click needed). */
  function changeStatusFilter(newStatus: "" | DonationRequestStatus) {
    applyFilters({ ...filters, status: newStatus });
  }

  function changePage(nextPage: number) {
    setPage(nextPage);
    void loadRequests(filters, nextPage);
  }

  function handleRetry() {
    void loadRequests(filters, page);
  }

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
        undefined,
        role || undefined,
      );
      setList((prev) =>
        prev ? prev.map((r) => (r._id === updated._id ? updated : r)) : prev,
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
      await deleteDonationRequest(confirmDelete._id, undefined, role || undefined);
      setList((prev) =>
        prev ? prev.filter((r) => r._id !== confirmDelete._id) : prev,
      );
      setConfirmDelete(null);
      setActionSuccess("Donation request deleted.");
    } catch (err) {
      setActionError(errorMessage(err, "Could not delete the request."));
    } finally {
      setBusyId(null);
    }
  }

  if (isPending || !user) {
    return (
      <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Loading...</p>
        </div>
      </main>
    );
  }

  // Donors are redirected to their own requests (see effect above).
  if (!isAdmin && !isVolunteer) {
    return (
      <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Redirecting to your donation requests...
          </p>
        </div>
      </main>
    );
  }

  // Build blood group options
  const bloodGroupOptions = bloodGroups.map((group) => (
    <option key={group} value={group}>
      {group}
    </option>
  ));

  // Request cards
  const requestItems = (list ?? []).map((req) => {
    const isBusy = busyId === req._id;
    return (
      <div
        key={req._id}
        className="mb-4 rounded-xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <h2 className="min-w-0 truncate text-base font-bold text-zinc-900 dark:text-white">
            {req.recipientName}
          </h2>
          <StatusBadge status={req.status} />
        </div>

        <div className="text-sm text-zinc-600 dark:text-zinc-300">
          <p>
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">
              Requester:
            </span>{" "}
            {req.requesterName ?? "Unknown requester"}
            {req.requesterEmail ? ` (${req.requesterEmail})` : ""}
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
            {req.bloodGroup}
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
              Date &amp; Time:
            </span>{" "}
            {formatDate(req.donationDate)} at {formatTime(req.donationTime)}
          </p>
          <p>
            <span className="font-semibold text-zinc-800 dark:text-zinc-100">
              Message:
            </span>{" "}
            {req.requestMessage.trim() || "No message provided."}
          </p>
          {req.status === "inprogress" && (
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Donor:
              </span>{" "}
              {[req.donorName, req.donorEmail].filter(Boolean).join(" • ") ||
                "Not available"}
            </p>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {req.status === "inprogress" && (
            <button
              type="button"
              disabled={isBusy || isBlocked}
              onClick={() => handleStatusUpdate(req, "done")}
              className="rounded-md bg-green-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Done
            </button>
          )}
          {req.status === "inprogress" && (
            <button
              type="button"
              disabled={isBusy || isBlocked}
              onClick={() => handleStatusUpdate(req, "canceled")}
              className="rounded-md bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancel
            </button>
          )}
          {isAdmin && (
            <Link
              href={`/dashboard/donation-requests/edit/${req._id}`}
              className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-200"
            >
              Edit
            </Link>
          )}
          {isAdmin && (
            <button
              type="button"
              disabled={isBusy || isBlocked}
              onClick={() => {
                setActionError("");
                setActionSuccess("");
                setConfirmDelete(req);
              }}
              className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Delete
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              router.push(`/dashboard/donation-requests/${req._id}`)
            }
            className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-200"
          >
            View
          </button>
        </div>
      </div>
    );
  });

  return (
    <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950 mt-16">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
            All Donation Requests
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            View all donation requests across the system
          </p>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Status</span>
            <select
              value={filters.status}
              onChange={(e) => {
                changeStatusFilter(e.target.value as "" | DonationRequestStatus);
              }}
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="inprogress">In Progress</option>
              <option value="done">Done</option>
              <option value="canceled">Canceled</option>
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Blood group</span>
            <select
              value={filters.bloodGroup}
              onChange={(e) => {
                setFilters({
                  ...filters,
                  bloodGroup: e.target.value as BloodGroup | "",
                });
              }}
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            >
              <option value="">All Blood Groups</option>
              {bloodGroupOptions}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">District</span>
            <DistrictSelect
              value={filters.district}
              onChange={(value) => {
                // The upazila list belongs to the district, so reset it.
                setFilters({ ...filters, district: value, upazila: "" });
              }}
              placeholder="District"
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Upazila</span>
            <UpazilaSelect
              district={filters.district}
              value={filters.upazila}
              onChange={(value) => {
                setFilters({ ...filters, upazila: value });
              }}
              placeholder="Upazila"
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            />
          </label>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            onClick={() => applyFilters(EMPTY_FILTERS)}
            className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200"
          >
            Clear All
          </button>
          <button
            onClick={() => applyFilters(filters)}
            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Apply Filters
          </button>
        </div>

        {actionError && (
          <p
            role="alert"
            className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
          >
            {actionError}
          </p>
        )}
        {actionSuccess && (
          <p className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
            {actionSuccess}
          </p>
        )}

        <div className="mt-6">
          {isLoadingList ? (
            <div className="space-y-3" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-32 animate-pulse rounded-xl bg-white dark:bg-zinc-900"
                />
              ))}
            </div>
          ) : loadError ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <p
                role="alert"
                className="text-sm font-medium text-red-600 dark:text-red-400"
              >
                {loadError}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-4 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Try Again
              </button>
            </div>
          ) : !list?.length ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-lg font-semibold text-zinc-900 dark:text-white">
                No donation requests found
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                No donation requests match the selected filters. Try adjusting
                the blood group, district, upazila, or status filters.
              </p>
              <div className="mt-5">
                <button
                  onClick={() => applyFilters(EMPTY_FILTERS)}
                  className="inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div>{requestItems}</div>

              {meta && meta.totalPages > 1 && (
                <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-zinc-100 pt-4 sm:flex-row dark:border-zinc-800">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    Showing {(page - 1) * PAGE_SIZE + 1}-
                    {Math.min(page * PAGE_SIZE, meta.total)} of {meta.total}{" "}
                    request{meta.total === 1 ? "" : "s"}
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => changePage(page - 1)}
                      disabled={page <= 1}
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-700"
                    >
                      Previous
                    </button>
                    <span className="text-sm text-zinc-600 dark:text-zinc-400">
                      Page {page} of {meta.totalPages}
                    </span>
                    <button
                      type="button"
                      onClick={() => changePage(page + 1)}
                      disabled={page >= meta.totalPages}
                      className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-700"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {confirmDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={() => !busyId && setConfirmDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm delete"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-zinc-900 dark:text-white">
              Delete donation request?
            </h3>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
              This will permanently delete the request for{" "}
              <span className="font-semibold">{confirmDelete.recipientName}</span>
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
