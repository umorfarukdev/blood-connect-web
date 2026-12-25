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
function BloodDropIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
    </svg>
  );
}

type Props = {
  requests: DonationRequest[];
  isLoading: boolean;
  error: string;
  onRetry: () => void;
  onViewDetails: (request: DonationRequest) => void;
};

export default function HomeFeaturedRequestsSection({ requests, isLoading, error, onRetry, onViewDetails }: Props) {
  return (
    <section className="bg-red-50/40 py-16 sm:py-20" aria-labelledby="featured-requests-heading">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-red-600">Urgent needs</p>
            <h2 id="featured-requests-heading" className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">People who need your help</h2>
            <p className="mt-3 text-base leading-7 text-zinc-600">These are real pending donation requests from the platform. If you can help, open a request to see the details.</p>
          </div>
          <Link href="/donation-requests" className="inline-flex items-center justify-center self-start rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600">View all requests</Link>
        </div>

        {isLoading ? (
          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((i) => <div key={i} className="h-56 animate-pulse rounded-2xl border border-zinc-200 bg-white" />)}
          </div>
        ) : error ? (
          <div className="mt-10 rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
            <p role="alert" className="text-sm font-medium text-red-600">{error}</p>
            <button type="button" onClick={onRetry} className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700">Try again</button>
          </div>
        ) : requests.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600"><BloodDropIcon className="h-7 w-7" /></div>
            <h3 className="mt-4 text-lg font-semibold text-zinc-900">No pending requests right now</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">When someone creates a pending blood request, it will appear here. You can also create a request if you need help.</p>
            <Link href="/dashboard/create-donation-request" className="mt-5 inline-flex rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700">Create a Request</Link>
          </div>
        ) : (
          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {requests.map((request) => (
              <article key={request._id} className="group flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Recipient</p>
                    <h3 className="mt-1 truncate text-lg font-semibold text-zinc-900">{request.recipientName}</h3>
                  </div>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-700 ring-1 ring-red-100">{request.bloodGroup}</span>
                </div>
                <div className="mt-4 space-y-2.5 text-sm text-zinc-600">
                  <p className="flex items-start gap-2"><span className="mt-0.5 text-red-500"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg></span><span><span className="font-medium text-zinc-800">Location:</span> {request.upazila}, {request.district}</span></p>
                  <p className="flex items-start gap-2"><span className="mt-0.5 text-red-500"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg></span><span><span className="font-medium text-zinc-800">Date:</span> {formatDate(request.donationDate)}</span></p>
                  <p className="flex items-start gap-2"><span className="mt-0.5 text-red-500"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></span><span><span className="font-medium text-zinc-800">Time:</span> {formatTime(request.donationTime)}</span></p>
                </div>
                <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                  <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-100">{statusLabels[request.status]}</span>
                  <button type="button" onClick={() => onViewDetails(request)} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700">View Details</button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
