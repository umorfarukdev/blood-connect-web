"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import AlertMessage from "@/components/shared/alert-message";
import {
  deleteDonationRequest,
  getMyDonationRequests,
  updateDonationRequest,
  type DonationRequest,
  type DonationRequestStatus,
} from "@/app/lib/api-client";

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
  return parsed.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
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

const FILTERS: Array<{ label: string; value: "all" | DonationRequestStatus }> = [
  { label: "All", value: "all" },
  { label: "Pending", value: "pending" },
  { label: "Inprogress", value: "inprogress" },
  { label: "Done", value: "done" },
  { label: "Canceled", value: "canceled" },
];

const PAGE_SIZE = 10;

export default function MyDonationRequestsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user;

  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DonationRequest | null>(null);
  const [filter, setFilter] = useState<"all" | DonationRequestStatus>("all");
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, session, router]);

  useEffect(() => {
    const userId = user?.id;
    if (!userId) return;
    let cancelled = false;
    getMyDonationRequests(userId)
      .then((data) => {
        if (!cancelled) {
          setRequests(data);
          setLoadError("");
        }
      })
      .catch((err) => {
        if (!cancelled) setLoadError(errorMessage(err, "Failed to load your donation requests."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  // Role detection
  const role = user?.role
    ?.split(",")
    .map((r) => r.trim().toLowerCase())
    .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isVolunteer = role === "volunteer";

  const filtered = useMemo(() => {
    return filter === "all" ? requests : requests.filter((r) => r.status === filter);
  }, [requests, filter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  if (isPending || !user) {
    return <main className="flex min-h-[60vh] items-center justify-center px-4"><p className="text-sm text-zinc-500">Loading...</p></main>;
  }

  const userId = user.id;
  const isBlocked = user.status?.toLowerCase() === "blocked";

  async function handleStatusUpdate(request: DonationRequest, status: "done" | "canceled") {
    setActionError(""); setActionSuccess(""); setBusyId(request._id);
    try {
      const updated = await updateDonationRequest(request._id, { status }, userId, role || undefined);
      setRequests((prev) => prev.map((r) => (r._id === updated._id ? updated : r)));
      setActionSuccess(`Request marked as ${status === "done" ? "done" : "canceled"}.`);
    } catch (err) {
      setActionError(errorMessage(err, "Could not update status."));
    } finally { setBusyId(null); }
  }

  async function handleDelete() {
    if (!confirmDelete) return;
    setActionError(""); setActionSuccess(""); setBusyId(confirmDelete._id);
    try {
      await deleteDonationRequest(confirmDelete._id, userId, role || undefined);
      setRequests((prev) => prev.filter((r) => r._id !== confirmDelete._id));
      setConfirmDelete(null);
      setActionSuccess("Donation request deleted.");
    } catch (err) {
      setActionError(errorMessage(err, "Could not delete the request."));
    } finally { setBusyId(null); }
  }

  return (
    <main className="min-h-screen bg-red-50/60 mt-16">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl">My Donation Requests</h1>
            <p className="mt-1 text-sm text-zinc-500">Manage all donation requests you created.</p>
          </div>
          {!isVolunteer && <Link href="/dashboard/create-donation-request" className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Create New Request</Link>}
        </div>

        {isBlocked && <p role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-medium text-red-700">Your account is blocked. You can view your requests, but actions are disabled.</p>}
        {actionError && <p role="alert" className="mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}
        {actionSuccess && <p className="mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{actionSuccess}</p>}

        {/* Status filter */}
        <div className="mt-6 flex flex-wrap gap-2">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => { setFilter(f.value); setPage(1); }}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${filter === f.value ? "bg-red-600 text-white" : "border border-zinc-300 bg-white text-zinc-700 hover:border-red-400 hover:text-red-600"}`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
          {loading ? (
            <div className="space-y-3" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-zinc-100" />)}
            </div>
          ) : loadError ? (
            <div className="py-8 text-center">
              <p role="alert" className="text-sm font-medium text-red-600">{loadError}</p>
              <button type="button" onClick={() => { if (!user?.id) return; setLoading(true); setLoadError(""); getMyDonationRequests(user.id).then(setRequests).catch((err) => setLoadError(errorMessage(err, "Failed to load your donation requests."))).finally(() => setLoading(false)); }} className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700">Try Again</button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-lg font-semibold text-zinc-900">No donation requests found</p>
              <p className="mt-2 text-sm text-zinc-500">
                {filter === "all" ? "You haven't created any donation requests yet." : `No ${statusLabels[filter].toLowerCase()} requests found.`}
              </p>
              {filter === "all" && !isVolunteer && <Link href="/dashboard/create-donation-request" className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Create Donation Request</Link>}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-[860px] w-full divide-y divide-zinc-200 text-left text-sm">
                  <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-3 py-3 font-semibold">Recipient Name</th>
                      <th className="px-3 py-3 font-semibold">Recipient Location</th>
                      <th className="px-3 py-3 font-semibold">Donation Date</th>
                      <th className="px-3 py-3 font-semibold">Time</th>
                      <th className="px-3 py-3 font-semibold">Blood Group</th>
                      <th className="px-3 py-3 font-semibold">Status</th>
                      <th className="px-3 py-3 font-semibold">Donor Info</th>
                      <th className="px-3 py-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 bg-white">
                    {pageItems.map((request) => {
                      const isBusy = busyId === request._id;
                      const showDonorInfo = request.status === "inprogress";
                      const donorInfo = showDonorInfo ? ([request.donorName, request.donorEmail].filter(Boolean).join(" • ") || "Not available") : "—";
                      return (
                        <tr key={request._id} className="align-top">
                          <td className="px-3 py-3 font-medium text-zinc-900">{request.recipientName}</td>
                          <td className="px-3 py-3 text-zinc-600">{request.district}, {request.upazila}</td>
                          <td className="px-3 py-3 whitespace-nowrap text-zinc-600">{formatDate(request.donationDate)}</td>
                          <td className="px-3 py-3 whitespace-nowrap text-zinc-600">{formatTime(request.donationTime)}</td>
                          <td className="px-3 py-3"><span className="inline-flex rounded-md bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700">{request.bloodGroup}</span></td>
                          <td className="px-3 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusBadgeClass[request.status]}`}>{statusLabels[request.status]}</span></td>
                          <td className="px-3 py-3 text-zinc-600">{donorInfo}</td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap gap-2">
                              {request.status === "inprogress" && (
                                <>
                                  <button type="button" disabled={isBusy || isBlocked} onClick={() => handleStatusUpdate(request, "done")} className="rounded-md bg-green-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60">Done</button>
                                  <button type="button" disabled={isBusy || isBlocked} onClick={() => handleStatusUpdate(request, "canceled")} className="rounded-md bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60">Cancel</button>
                                </>
                              )}
                              {!isVolunteer && (
                                <>
                                  <Link href={`/dashboard/donation-requests/edit/${request._id}`} className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600">Edit</Link>
                                  <button type="button" disabled={isBusy || isBlocked} onClick={() => { setActionError(""); setActionSuccess(""); setConfirmDelete(request); }} className="rounded-md border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60">Delete</button>
                                </>
                              )}
                              <Link href={`/dashboard/donation-requests/${request._id}`} className="rounded-md border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600">View</Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="mt-5 flex flex-col items-center justify-between gap-3 border-t border-zinc-100 pt-4 sm:flex-row">
                <p className="text-sm text-zinc-500">
                  Showing {(safePage - 1) * PAGE_SIZE + 1}-{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} request{filtered.length === 1 ? "" : "s"}
                </p>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={safePage <= 1} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50">Previous</button>
                  <span className="text-sm text-zinc-600">Page {safePage} of {totalPages}</span>
                  <button type="button" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={safePage >= totalPages} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm font-semibold text-zinc-700 hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50">Next</button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={() => !busyId && setConfirmDelete(null)}>
          <div role="dialog" aria-modal="true" aria-label="Confirm delete" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-zinc-900">Delete donation request?</h3>
            <p className="mt-2 text-sm text-zinc-600">This will permanently delete the request for <span className="font-semibold">{confirmDelete.recipientName}</span>. This action cannot be undone.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button type="button" onClick={handleDelete} disabled={busyId === confirmDelete._id} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60">{busyId === confirmDelete._id ? "Deleting..." : "Yes, Delete"}</button>
              <button type="button" onClick={() => setConfirmDelete(null)} disabled={busyId === confirmDelete._id} className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-60">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
