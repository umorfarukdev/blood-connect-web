import Link from "next/link";
import type { DonationRequest, DonationRequestStatus } from "@/app/lib/api-client";

const statusLabels: Record<DonationRequestStatus, string> = {
  pending: "Pending",
  inprogress: "In Progress",
  done: "Done",
  canceled: "Canceled",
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
function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-US", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}
function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-2 sm:grid-cols-[160px_1fr]">
      <dt className="font-medium text-zinc-500">{label}</dt>
      <dd className="text-zinc-800">{value}</dd>
    </div>
  );
}

export default function HomeRequestDetailsModal({ request, onClose }: { request: DonationRequest; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Donation request details" className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-red-600">Donation request</p>
            <h2 className="mt-1 text-lg font-bold text-zinc-900">Request Details</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close details" className="rounded-lg px-2 py-1 text-sm font-semibold text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800">Close</button>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-base font-semibold text-zinc-900">{request.recipientName}</p>
          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-100">{statusLabels[request.status]}</span>
        </div>

        <dl className="mt-4 space-y-3 text-sm">
          <DetailRow label="Blood Group" value={request.bloodGroup} />
          <DetailRow label="Hospital" value={request.hospitalName} />
          <DetailRow label="District" value={request.district} />
          <DetailRow label="Upazila" value={request.upazila} />
          <DetailRow label="Full Address" value={request.fullAddress} />
          <DetailRow label="Donation Date & Time" value={`${formatDate(request.donationDate)} at ${formatTime(request.donationTime)}`} />
          <DetailRow label="Request Message" value={request.requestMessage.trim() || "No message provided."} />
          <DetailRow label="Requested By" value={request.requesterName ?? "A BloodConnect member"} />
          <DetailRow label="Requested On" value={formatDateTime(request.createdAt)} />
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/donation-requests" className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700">See all requests</Link>
          <button type="button" onClick={onClose} className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400">Close</button>
        </div>
      </div>
    </div>
  );
}
