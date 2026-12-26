"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import { getDonationRequestById, type DonationRequest } from "@/app/lib/api-client";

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

export default function DonationRequestDetailsPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const [request, setRequest] = useState<DonationRequest | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, session, router]);

  useEffect(() => {
    if (!user?.id || !params?.id) return;
    let cancelled = false;
    const role = user.role
      ?.split(",")
      .map((r) => r.trim().toLowerCase())
      .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
    getDonationRequestById(params.id)
      .then((data) => {
        if (cancelled) return;
        // Owners see their own request; admins and volunteers may view any
        // request (they manage all requests on the All Donation Requests page).
        const canView =
          data.requesterId === user.id || role === "admin" || role === "volunteer";
        if (!canView) {
          setError("You can only view your own donation request.");
          return;
        }
        setRequest(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load request.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [user?.id, user?.role, params?.id]);

  if (isPending || !user || loading) {
    return <main className="flex min-h-[60vh] items-center justify-center px-4"><p className="text-sm text-zinc-500">Loading request details...</p></main>;
  }

  const role = user.role
    ?.split(",")
    .map((r) => r.trim().toLowerCase())
    .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isAdmin = role === "admin";
  const isOwner = request?.requesterId === user.id;
  const canEdit = isAdmin || isOwner;
  const backHref = isOwner ? "/dashboard/my-donation-requests" : "/dashboard/all-blood-donation-request";
  const backLabel = isOwner ? "Back to My Requests" : "All Donation Requests";

  return (
    <main className="min-h-screen bg-red-50/60">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold text-zinc-900">Donation Request Details</h1>
          <Link href={backHref} className="inline-flex w-fit items-center rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600">{backLabel}</Link>
        </div>

        {error ? (
          <div className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-700">{error}</div>
        ) : request ? (
          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-lg font-semibold text-zinc-900">{request.recipientName}</p>
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700 capitalize">{request.status}</span>
            </div>
            <dl className="mt-5 space-y-3 text-sm">
              <Row label="Recipient Name" value={request.recipientName} />
              <Row label="Recipient Location" value={`${request.district}, ${request.upazila}`} />
              <Row label="Hospital" value={request.hospitalName} />
              <Row label="Full Address" value={request.fullAddress} />
              <Row label="Blood Group" value={request.bloodGroup} />
              <Row label="Donation Date" value={formatDate(request.donationDate)} />
              <Row label="Donation Time" value={formatTime(request.donationTime)} />
              <Row label="Status" value={request.status} />
              <Row label="Donor Name" value={request.status === "inprogress" ? (request.donorName || "Not available") : "—"} />
              <Row label="Donor Email" value={request.status === "inprogress" ? (request.donorEmail || "Not available") : "—"} />
              <Row label="Request Message" value={request.requestMessage?.trim() || "No message provided."} />
            </dl>
            <div className="mt-6 flex flex-wrap gap-3">
              {canEdit && (
                <Link href={`/dashboard/donation-requests/edit/${request._id}`} className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">Edit Request</Link>
              )}
              <Link href={backHref} className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 hover:border-zinc-400">Back</Link>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid gap-1 sm:grid-cols-[180px_1fr] sm:gap-2">
      <dt className="font-medium text-zinc-500">{label}</dt>
      <dd className="break-words text-zinc-900">{value}</dd>
    </div>
  );
}
