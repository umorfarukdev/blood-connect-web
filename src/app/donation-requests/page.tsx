"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSession } from "@/app/lib/auth-client";
import {
  getPublicDonationRequests,
  updateDonationRequest,
  type BloodGroup,
  type DonationRequest,
  type DonationRequestStatus,
  type PublicDonationRequestFilters,
} from "@/app/lib/api-client";
import { DistrictSelect, UpazilaSelect } from "@/components/shared/location-selects";

// Blood groups shown in the filter dropdown (same list as the other forms)
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

// Shared Tailwind classes so every input looks the same (same as Create page)
const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-200";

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

export default function DonationRequestsPage() {
  const { data: session, isPending: sessionPending } = useSession();
  const currentUser = session?.user;

  // Draft filter values (what the user is typing/selecting)
  const [draftBloodGroup, setDraftBloodGroup] = useState<BloodGroup | "">("");
  const [draftDistrict, setDraftDistrict] = useState("");
  const [draftUpazila, setDraftUpazila] = useState("");

  // Applied filters (what the list is actually showing)
  const [appliedFilters, setAppliedFilters] = useState<PublicDonationRequestFilters>({});

  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selected, setSelected] = useState<DonationRequest | null>(null);

  // Confirm-donation state (donor agrees to donate a pending request)
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmError, setConfirmError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const hasActiveFilters = Boolean(
    appliedFilters.bloodGroup || appliedFilters.district || appliedFilters.upazila,
  );

  // Load pending requests whenever the applied filters change (initially: no filters)
  useEffect(() => {
    let cancelled = false;
    getPublicDonationRequests(appliedFilters)
      .then((data) => {
        if (!cancelled) {
          setRequests(data);
          setLoadError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(errorMessage(err, "Failed to load donation requests. Please try again."));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [appliedFilters]);

  /** Search button: apply the draft filter values and reload the list. */
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoadingList(true);
    setAppliedFilters({
      bloodGroup: draftBloodGroup || undefined,
      district: draftDistrict.trim() || undefined,
      upazila: draftUpazila.trim() || undefined,
    });
  }

  /** Reset button: clear every filter and show all pending requests again. */
  function handleReset() {
    setDraftBloodGroup("");
    setDraftDistrict("");
    setDraftUpazila("");
    setIsLoadingList(true);
    setAppliedFilters({});
  }

  /** Error state button: reload with the same applied filters. */
  function handleRetry() {
    setIsLoadingList(true);
    setLoadError("");
    setAppliedFilters((prev) => ({ ...prev }));
  }

  const isBlocked = currentUser?.status?.toLowerCase() === "blocked";
  const isOwnRequest = Boolean(
    currentUser && selected && selected.requesterId === currentUser.id,
  );

  /**
   * Confirm donation: logged-in donors claim a pending request. The backend
   * saves the donor name/email and moves the request to "inprogress".
   */
  async function handleConfirm(request: DonationRequest) {
    if (!currentUser || isBlocked) return;
    setConfirmError("");
    setSuccessMessage("");
    setConfirmingId(request._id);
    try {
      await updateDonationRequest(request._id, {
        status: "inprogress",
        donorName: currentUser.name,
        donorEmail: currentUser.email,
      });
      setRequests((prev) => prev.filter((r) => r._id !== request._id));
      setSelected(null);
      setSuccessMessage(
        `Thank you, ${currentUser.name}! You are confirmed as the donor for ${request.recipientName}'s request.`,
      );
    } catch (err) {
      setConfirmError(
        errorMessage(err, "Could not confirm your donation. Please try again."),
      );
    } finally {
      setConfirmingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
              Donation Requests
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {isLoadingList
                ? "Loading donation requests..."
                : `${requests.length} pending donation request${requests.length === 1 ? "" : "s"} need${requests.length === 1 ? "s" : ""} donors.`}
            </p>
          </div>
          <Link
            href="/dashboard/donation-requests/create"
            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
          >
            Create New Request
          </Link>
        </div>

        {/* Confirm-donation success banner */}
        {successMessage && (
          <div
            role="status"
            className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300"
          >
            <p>{successMessage}</p>
            <button
              type="button"
              onClick={() => setSuccessMessage("")}
              aria-label="Dismiss message"
              className="rounded-lg px-2 py-1 text-sm font-semibold transition hover:bg-green-100 dark:hover:bg-green-900"
            >
              ✕
            </button>
          </div>
        )}

        {/* Filters */}
        <form
          onSubmit={handleSearch}
          className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="filterBloodGroup" className={labelClass}>
                Blood Group
              </label>
              <select
                id="filterBloodGroup"
                value={draftBloodGroup}
                disabled={isLoadingList}
                onChange={(event) =>
                  setDraftBloodGroup(event.target.value as BloodGroup | "")
                }
                className={inputClass}
              >
                <option value="">All blood groups</option>
                {bloodGroups.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filterDistrict" className={labelClass}>
                District
              </label>
              <DistrictSelect
                id="filterDistrict"
                value={draftDistrict}
                onChange={(value) => {
                  setDraftDistrict(value);
                  // The upazila list belongs to the district, so reset it.
                  setDraftUpazila("");
                }}
                placeholder="All districts"
                className={inputClass}
                disabled={isLoadingList}
              />
            </div>

            <div>
              <label htmlFor="filterUpazila" className={labelClass}>
                Upazila
              </label>
              <UpazilaSelect
                id="filterUpazila"
                district={draftDistrict}
                value={draftUpazila}
                onChange={setDraftUpazila}
                placeholder="All upazilas"
                className={inputClass}
                disabled={isLoadingList}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isLoadingList}
              className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingList ? "Searching..." : "Search"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={isLoadingList}
              className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200"
            >
              Reset Filters
            </button>
            <p className="text-xs text-zinc-400">
              Choose a district first — the upazila list follows the selected
              district.
            </p>
          </div>
        </form>

        {hasActiveFilters && !isLoadingList && (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            Showing pending requests
            {appliedFilters.bloodGroup ? ` for blood group ${appliedFilters.bloodGroup}` : ""}
            {appliedFilters.district ? ` in district ${appliedFilters.district}` : ""}
            {appliedFilters.upazila ? `, upazila ${appliedFilters.upazila}` : ""}.
          </p>
        )}

        {/* Loading skeleton */}
        {isLoadingList ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-44 animate-pulse rounded-2xl bg-white dark:bg-zinc-900"
              />
            ))}
          </div>
        ) : loadError ? (
          /* Error state */
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {loadError}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        ) : requests.length === 0 ? (
          /* Empty state */
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center sm:p-12 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-lg font-semibold text-zinc-900 dark:text-white">
              {hasActiveFilters
                ? "No requests match your filters"
                : "No pending donation requests"}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              {hasActiveFilters
                ? "Try a different blood group, district, or upazila — or reset the filters to see every pending request."
                : "There are no pending donation requests right now. New requests will appear here as people create them."}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleReset}
                className="mt-5 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
              >
                Reset Filters
              </button>
            ) : (
              <Link
                href="/dashboard/donation-requests/create"
                className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
              >
                Create Donation Request
              </Link>
            )}
          </div>
        ) : (
          /* Request cards */
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {requests.map((request) => (
              <article
                key={request._id}
                className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 truncate text-base font-bold text-zinc-900 dark:text-white">
                    {request.recipientName}
                  </h2>
                  <StatusBadge status={request.status} />
                </div>

                <div className="mt-3 space-y-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Blood Group:
                    </span>{" "}
                    <span className="inline-flex rounded-md bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
                      {request.bloodGroup}
                    </span>
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Hospital:
                    </span>{" "}
                    {request.hospitalName}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Location:
                    </span>{" "}
                    {request.upazila}, {request.district}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Date &amp; Time:
                    </span>{" "}
                    {formatDate(request.donationDate)} at{" "}
                    {formatTime(request.donationTime)}
                  </p>
                </div>

                <div className="mt-auto pt-5">
                  <button
                    type="button"
                    onClick={() => setSelected(request)}
                    className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-200"
                  >
                    View Details
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Details modal */}
      {selected && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Donation request details"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                Request Details
              </h2>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="rounded-lg px-2 py-1 text-sm font-semibold text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:hover:bg-zinc-800"
              >
                Close
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-base font-semibold text-zinc-900 dark:text-white">
                {selected.recipientName}
              </p>
              <StatusBadge status={selected.status} />
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <DetailRow label="Blood Group" value={selected.bloodGroup} />
              <DetailRow label="Hospital" value={selected.hospitalName} />
              <DetailRow label="District" value={selected.district} />
              <DetailRow label="Upazila" value={selected.upazila} />
              <DetailRow label="Full Address" value={selected.fullAddress} />
              <DetailRow
                label="Donation Date & Time"
                value={`${formatDate(selected.donationDate)} at ${formatTime(selected.donationTime)}`}
              />
              <DetailRow
                label="Request Message"
                value={selected.requestMessage.trim() || "No message provided."}
              />
              <DetailRow label="Requested By" value={selected.requesterName ?? "A BloodConnect member"} />
              <DetailRow
                label="Requested On"
                value={formatDateTime(selected.createdAt)}
              />
            </dl>

            {confirmError && (
              <p
                role="alert"
                className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
              >
                {confirmError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              {sessionPending ? (
                <button
                  type="button"
                  disabled
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white opacity-60"
                >
                  Checking session...
                </button>
              ) : currentUser ? (
                <button
                  type="button"
                  onClick={() => void handleConfirm(selected)}
                  disabled={isBlocked || isOwnRequest || confirmingId === selected._id}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {confirmingId === selected._id
                    ? "Confirming..."
                    : "Confirm Donation"}
                </button>
              ) : (
                <Link
                  href="/login"
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
                >
                  Log in to Confirm Donation
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setConfirmError("");
                }}
                className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 dark:border-zinc-700 dark:text-zinc-200"
              >
                Close
              </button>
            </div>
            {isBlocked && (
              <p className="mt-3 text-sm text-amber-700 dark:text-amber-400">
                Your account is blocked, so you cannot confirm a donation right
                now.
              </p>
            )}
            {isOwnRequest && (
              <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
                This is your own request, so you cannot confirm it as a donor.
              </p>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-2 sm:grid-cols-[160px_1fr]">
      <dt className="font-medium text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="text-zinc-800 dark:text-zinc-100">{value}</dd>
    </div>
  );
}
