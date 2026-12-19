"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import {
  ApiError,
  getMyDonationRequests,
  updateDonationRequest,
  type BloodGroup,
  type DonationRequest,
  type DonationRequestStatus,
} from "@/app/lib/api-client";

// Blood groups shown in the edit dropdown (same list as the other forms)
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

// Shared Tailwind classes so every input looks the same (same as Create page)
const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-200";
const fieldErrorClass = "mt-1 text-sm text-red-600 dark:text-red-400";

type FieldErrors = Record<string, string>;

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

/** Today's date as YYYY-MM-DD in local time, for the edit date minimum. */
function todayString(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export default function MyDonationRequestsPage() {
  const router = useRouter();

  // Reuse the existing Better Auth session — no new auth system
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const userId = user?.id ?? "";
  const isBlocked = user?.status?.toLowerCase() === "blocked";

  // Only logged-in users can see this page: send guests to the Login page
  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selected, setSelected] = useState<DonationRequest | null>(null);
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Edit form state
  const [editing, setEditing] = useState<DonationRequest | null>(null);
  const [editRecipientName, setEditRecipientName] = useState("");
  const [editBloodGroup, setEditBloodGroup] = useState<BloodGroup | "">("");
  const [editDistrict, setEditDistrict] = useState("");
  const [editUpazila, setEditUpazila] = useState("");
  const [editHospitalName, setEditHospitalName] = useState("");
  const [editFullAddress, setEditFullAddress] = useState("");
  const [editDonationDate, setEditDonationDate] = useState("");
  const [editDonationTime, setEditDonationTime] = useState("");
  const [editRequestMessage, setEditRequestMessage] = useState("");
  const [editErrors, setEditErrors] = useState<FieldErrors>({});
  const [editError, setEditError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Load the signed-in user's requests once the session is ready
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getMyDonationRequests(userId)
      .then((data) => {
        if (!cancelled) {
          setRequests(data);
          setLoadError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            errorMessage(err, "Failed to load your requests. Please try again."),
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
      const data = await getMyDonationRequests(userId);
      setRequests(data);
    } catch (err) {
      setLoadError(errorMessage(err, "Failed to load your requests. Please try again."));
    } finally {
      setIsLoadingList(false);
    }
  }

  /** Replace one request in the list (and in the details modal) after an update. */
  function replaceRequest(updated: DonationRequest) {
    setRequests((prev) =>
      prev.map((item) => (item._id === updated._id ? updated : item)),
    );
    setSelected((prev) => (prev?._id === updated._id ? updated : prev));
  }

  async function handleCancel(request: DonationRequest) {
    setError("");
    setSuccess("");
    setBusyId(request._id);
    try {
      const updated = await updateDonationRequest(request._id, {
        status: "canceled",
      });
      replaceRequest(updated);
      setCancelConfirmId(null);
      setSuccess("Donation request canceled successfully.");
    } catch (err) {
      setError(errorMessage(err, "Failed to cancel the request. Please try again."));
    } finally {
      setBusyId(null);
    }
  }

  function openEdit(request: DonationRequest) {
    setEditing(request);
    setEditRecipientName(request.recipientName);
    setEditBloodGroup(request.bloodGroup);
    setEditDistrict(request.district);
    setEditUpazila(request.upazila);
    setEditHospitalName(request.hospitalName);
    setEditFullAddress(request.fullAddress);
    setEditDonationDate(request.donationDate);
    setEditDonationTime(request.donationTime);
    setEditRequestMessage(request.requestMessage);
    setEditErrors({});
    setEditError("");
    setError("");
    setSuccess("");
  }

  function clearEditError(field: string) {
    setEditErrors((prev) => (prev[field] ? { ...prev, [field]: "" } : prev));
  }

  /** Client-side validation for the edit form. The server validates again. */
  function validateEdit(): FieldErrors {
    const errors: FieldErrors = {};

    if (!editRecipientName.trim()) {
      errors.recipientName = "Recipient name is required.";
    } else if (editRecipientName.trim().length > 100) {
      errors.recipientName = "Recipient name must be at most 100 characters.";
    }

    if (!editBloodGroup) {
      errors.bloodGroup = "Please select a blood group.";
    }

    if (!editDistrict.trim()) {
      errors.district = "District is required.";
    } else if (editDistrict.trim().length > 100) {
      errors.district = "District must be at most 100 characters.";
    }

    if (!editUpazila.trim()) {
      errors.upazila = "Upazila is required.";
    } else if (editUpazila.trim().length > 100) {
      errors.upazila = "Upazila must be at most 100 characters.";
    }

    if (!editHospitalName.trim()) {
      errors.hospitalName = "Hospital name is required.";
    } else if (editHospitalName.trim().length > 200) {
      errors.hospitalName = "Hospital name must be at most 200 characters.";
    }

    if (!editFullAddress.trim()) {
      errors.fullAddress = "Full address is required.";
    } else if (editFullAddress.trim().length > 500) {
      errors.fullAddress = "Full address must be at most 500 characters.";
    }

    if (!editDonationDate) {
      errors.donationDate = "Donation date is required.";
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(editDonationDate)) {
      errors.donationDate = "Please enter a valid date.";
    } else {
      const parsed = new Date(`${editDonationDate}T00:00:00.000Z`);
      if (
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== editDonationDate
      ) {
        errors.donationDate = "Please enter a real calendar date.";
      } else if (editDonationDate < todayString()) {
        errors.donationDate = "Donation date cannot be in the past.";
      }
    }

    if (!editDonationTime) {
      errors.donationTime = "Donation time is required.";
    } else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(editDonationTime)) {
      errors.donationTime = "Please enter a valid time.";
    }

    if (editRequestMessage.trim().length > 2000) {
      errors.requestMessage = "Request message must be at most 2000 characters.";
    }

    return errors;
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    setEditError("");

    const errors = validateEdit();
    setEditErrors(errors);
    if (Object.keys(errors).length > 0) {
      setEditError("Please fix the highlighted fields and try again.");
      return;
    }

    setIsSaving(true);
    try {
      const updated = await updateDonationRequest(editing._id, {
        recipientName: editRecipientName.trim(),
        bloodGroup: editBloodGroup as BloodGroup,
        district: editDistrict.trim(),
        upazila: editUpazila.trim(),
        hospitalName: editHospitalName.trim(),
        fullAddress: editFullAddress.trim(),
        donationDate: editDonationDate,
        donationTime: editDonationTime,
        requestMessage: editRequestMessage.trim(),
      });
      replaceRequest(updated);
      setEditing(null);
      setSuccess("Donation request updated successfully.");
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors) {
        setEditErrors(err.fieldErrors);
        setEditError("Please fix the highlighted fields and try again.");
      } else {
        setEditError(errorMessage(err, "Failed to update the request. Please try again."));
      }
    } finally {
      setIsSaving(false);
    }
  }

  // While the session is loading (or redirecting a guest), show a loading state
  if (isPending || !user) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
        <span className="h-12 w-12 animate-pulse rounded-full bg-red-100" aria-hidden="true" />
        <p className="text-sm text-zinc-500">Loading...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
              My Donation Requests
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {isLoadingList
                ? "Loading your requests..."
                : `You have created ${requests.length} donation request${requests.length === 1 ? "" : "s"}.`}
            </p>
          </div>
          <Link
            href="/donation-requests/create"
            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
          >
            Create New Request
          </Link>
        </div>

        {isBlocked && (
          <p
            role="alert"
            className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700"
          >
            Your account is blocked. You can view your requests, but you cannot
            edit or cancel them. Please contact the administrator for help.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-6 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
          >
            {error}
          </p>
        )}
        {success && (
          <p className="mt-6 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
            {success}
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
              No donation requests yet
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              You have not created any donation requests. When you need blood
              for a patient, create your first request here.
            </p>
            <Link
              href="/donation-requests/create"
              className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
            >
              Create Donation Request
            </Link>
          </div>
        ) : (
          /* Request cards */
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {requests.map((request) => {
              const canModify = request.status === "pending" && !isBlocked;
              const isBusy = busyId === request._id;
              return (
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
                    {cancelConfirmId === request._id ? (
                      <div className="rounded-lg bg-red-50 px-3 py-3 dark:bg-red-950">
                        <p className="text-sm font-medium text-red-700 dark:text-red-300">
                          Cancel this donation request?
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => handleCancel(request)}
                            disabled={isBusy}
                            className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {isBusy ? "Canceling..." : "Yes, Cancel"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setCancelConfirmId(null)}
                            disabled={isBusy}
                            className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200"
                          >
                            Keep Request
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setSelected(request)}
                          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-200"
                        >
                          View Details
                        </button>
                        {canModify && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(request)}
                              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600 dark:border-zinc-700 dark:text-zinc-200"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setError("");
                                setSuccess("");
                                setCancelConfirmId(request._id);
                              }}
                              className="rounded-lg border border-red-200 px-3 py-1.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950"
                            >
                              Cancel Request
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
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
              <DetailRow
                label="Requested On"
                value={formatDateTime(selected.createdAt)}
              />
            </dl>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editing && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit donation request"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900"
          >
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
              Edit Donation Request
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Only pending requests can be edited.
            </p>

            <form onSubmit={handleSaveEdit} className="mt-5 space-y-4" noValidate>
              {editError && (
                <p
                  role="alert"
                  className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
                >
                  {editError}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="editRecipientName" className={labelClass}>
                    Recipient Name
                  </label>
                  <input
                    id="editRecipientName"
                    type="text"
                    value={editRecipientName}
                    disabled={isSaving}
                    onChange={(event) => {
                      setEditRecipientName(event.target.value);
                      clearEditError("recipientName");
                    }}
                    className={inputClass}
                  />
                  {editErrors.recipientName && (
                    <p className={fieldErrorClass}>{editErrors.recipientName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="editBloodGroup" className={labelClass}>
                    Blood Group
                  </label>
                  <select
                    id="editBloodGroup"
                    value={editBloodGroup}
                    disabled={isSaving}
                    onChange={(event) => {
                      setEditBloodGroup(event.target.value as BloodGroup | "");
                      clearEditError("bloodGroup");
                    }}
                    className={inputClass}
                  >
                    <option value="">Select blood group</option>
                    {bloodGroups.map((group) => (
                      <option key={group} value={group}>
                        {group}
                      </option>
                    ))}
                  </select>
                  {editErrors.bloodGroup && (
                    <p className={fieldErrorClass}>{editErrors.bloodGroup}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="editDistrict" className={labelClass}>
                    District
                  </label>
                  <input
                    id="editDistrict"
                    type="text"
                    value={editDistrict}
                    disabled={isSaving}
                    onChange={(event) => {
                      setEditDistrict(event.target.value);
                      clearEditError("district");
                    }}
                    className={inputClass}
                  />
                  {editErrors.district && (
                    <p className={fieldErrorClass}>{editErrors.district}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="editUpazila" className={labelClass}>
                    Upazila
                  </label>
                  <input
                    id="editUpazila"
                    type="text"
                    value={editUpazila}
                    disabled={isSaving}
                    onChange={(event) => {
                      setEditUpazila(event.target.value);
                      clearEditError("upazila");
                    }}
                    className={inputClass}
                  />
                  {editErrors.upazila && (
                    <p className={fieldErrorClass}>{editErrors.upazila}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="editHospitalName" className={labelClass}>
                  Hospital Name
                </label>
                <input
                  id="editHospitalName"
                  type="text"
                  value={editHospitalName}
                  disabled={isSaving}
                  onChange={(event) => {
                    setEditHospitalName(event.target.value);
                    clearEditError("hospitalName");
                  }}
                  className={inputClass}
                />
                {editErrors.hospitalName && (
                  <p className={fieldErrorClass}>{editErrors.hospitalName}</p>
                )}
              </div>

              <div>
                <label htmlFor="editFullAddress" className={labelClass}>
                  Full Address
                </label>
                <textarea
                  id="editFullAddress"
                  rows={3}
                  value={editFullAddress}
                  disabled={isSaving}
                  onChange={(event) => {
                    setEditFullAddress(event.target.value);
                    clearEditError("fullAddress");
                  }}
                  className={inputClass}
                />
                {editErrors.fullAddress && (
                  <p className={fieldErrorClass}>{editErrors.fullAddress}</p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="editDonationDate" className={labelClass}>
                    Donation Date
                  </label>
                  <input
                    id="editDonationDate"
                    type="date"
                    min={todayString()}
                    value={editDonationDate}
                    disabled={isSaving}
                    onChange={(event) => {
                      setEditDonationDate(event.target.value);
                      clearEditError("donationDate");
                    }}
                    className={inputClass}
                  />
                  {editErrors.donationDate && (
                    <p className={fieldErrorClass}>{editErrors.donationDate}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="editDonationTime" className={labelClass}>
                    Donation Time
                  </label>
                  <input
                    id="editDonationTime"
                    type="time"
                    value={editDonationTime}
                    disabled={isSaving}
                    onChange={(event) => {
                      setEditDonationTime(event.target.value);
                      clearEditError("donationTime");
                    }}
                    className={inputClass}
                  />
                  {editErrors.donationTime && (
                    <p className={fieldErrorClass}>{editErrors.donationTime}</p>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="editRequestMessage" className={labelClass}>
                  Request Message <span className="text-zinc-400">(optional)</span>
                </label>
                <textarea
                  id="editRequestMessage"
                  rows={3}
                  value={editRequestMessage}
                  disabled={isSaving}
                  onChange={(event) => {
                    setEditRequestMessage(event.target.value);
                    clearEditError("requestMessage");
                  }}
                  className={inputClass}
                />
                {editErrors.requestMessage && (
                  <p className={fieldErrorClass}>{editErrors.requestMessage}</p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  disabled={isSaving}
                  className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200"
                >
                  Discard
                </button>
              </div>
            </form>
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
