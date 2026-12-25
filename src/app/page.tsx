"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import {
  getPublicDonationRequests,
  getPublicStats,
  type DonationRequest,
  type DonationRequestStatus,
  type PublicStats,
} from "@/app/lib/api-client";
import { useSession } from "@/app/lib/auth-client";

const statusLabels: Record<DonationRequestStatus, string> = {
  pending: "Pending",
  inprogress: "In Progress",
  done: "Done",
  canceled: "Canceled",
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

function BloodDropIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
    </svg>
  );
}

function HeartPulseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      <path d="M3.22 12H9.5l.7-1 2.1 4.5 2.1-7 1.1 3.5h5.29" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.15 12.81 19.79 19.79 0 0 1 1.08 4.16 2 2 0 0 1 3.06 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function HeroIllustration() {
  return (
    <svg viewBox="0 0 520 520" className="h-auto w-full max-w-[520px]" role="img" aria-label="Illustration of a blood drop, heart, and caring hands representing blood donation">
      <defs>
        <linearGradient id="dropGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="100%" stopColor="#dc2626" />
        </linearGradient>
        <linearGradient id="softRed" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff1f2" />
          <stop offset="100%" stopColor="#ffe4e6" />
        </linearGradient>
      </defs>
      <circle cx="260" cy="260" r="230" fill="url(#softRed)" />
      <circle cx="260" cy="260" r="180" fill="#fff" fillOpacity="0.7" />
      <circle cx="110" cy="140" r="18" fill="#fecaca" />
      <circle cx="430" cy="170" r="14" fill="#fecaca" />
      <circle cx="410" cy="390" r="22" fill="#fee2e2" />
      <circle cx="120" cy="390" r="12" fill="#fee2e2" />
      {/* Heart */}
      <path d="M260 390c-8 0-90-58-126-118-24-40-18-94 18-128 30-28 78-34 108-6 30-28 78-22 108 6 36 34 42 88 18 128-36 60-118 118-126 118Z" fill="#fee2e2" stroke="#fecaca" strokeWidth="3" />
      {/* Blood drop */}
      <path d="M260 120c-10 38-34 66-58 92-28 30-42 58-42 90 0 56 45 98 100 98s100-42 100-98c0-32-14-60-42-90-24-26-48-54-58-92Z" fill="url(#dropGrad)" />
      <path d="M228 250c-10 14-16 28-16 44 0 30 20 52 48 58" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="10" strokeLinecap="round" />
      <circle cx="292" cy="210" r="10" fill="#fff" fillOpacity="0.35" />
      {/* Cross / medical accent */}
      <g transform="translate(350 300)">
        <circle cx="28" cy="28" r="34" fill="#fff" stroke="#fecaca" strokeWidth="3" />
        <rect x="24" y="14" width="8" height="28" rx="4" fill="#dc2626" />
        <rect x="14" y="24" width="28" height="8" rx="4" fill="#dc2626" />
      </g>
      {/* Small pulse line */}
      <path d="M120 300h34l14-22 24 52 24-74 16 44h44" fill="none" stroke="#ef4444" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      {/* Hands/support shapes */}
      <path d="M150 430c24-20 54-30 84-30h52c30 0 60 10 84 30" fill="none" stroke="#fca5a5" strokeWidth="8" strokeLinecap="round" />
      <path d="M170 445c18-14 40-22 64-22h52c24 0 46 8 64 22" fill="none" stroke="#fecaca" strokeWidth="6" strokeLinecap="round" />
      <text x="260" y="286" textAnchor="middle" fontSize="34" fontWeight="700" fill="#fff" fontFamily="Arial, sans-serif">B+</text>
      <text x="260" y="314" textAnchor="middle" fontSize="13" fill="#fee2e2" fontFamily="Arial, sans-serif">GIVE LIFE</text>
    </svg>
  );
}

export default function Home() {
  // Logged-in users should never be sent back to the auth pages: the hero
  // "Join as a Donor" button goes to their dashboard instead of /register.
  const { data: session } = useSession();

  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [requestsError, setRequestsError] = useState("");
  const [selected, setSelected] = useState<DonationRequest | null>(null);

  const [stats, setStats] = useState<PublicStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  // Contact form state
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactMessage, setContactMessage] = useState("");
  const [contactError, setContactError] = useState("");
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getPublicDonationRequests()
      .then((data) => {
        if (!cancelled) {
          // Show the most recent pending requests on the homepage.
          setRequests(data.slice(0, 6));
          setRequestsError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRequestsError(
            err instanceof Error ? err.message : "Could not load donation requests right now.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRequests(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getPublicStats()
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingStats(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setContactError("");
    setContactSent(false);

    const name = contactName.trim();
    const email = contactEmail.trim();
    const message = contactMessage.trim();

    if (!name || !email || !message) {
      setContactError("Please fill in your name, email, and message.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setContactError("Please enter a valid email address.");
      return;
    }

    // Real action: open the user's mail client with the composed message.
    const subject = encodeURIComponent(`BloodConnect contact from ${name}`);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
    window.location.href = `mailto:support@bloodconnect.com?subject=${subject}&body=${body}`;
    setContactSent(true);
    setContactName("");
    setContactEmail("");
    setContactMessage("");
  }

  return (
    <main className="bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-red-50 via-white to-white">
        <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-red-100/70 blur-3xl" aria-hidden="true" />
        <div className="absolute -right-16 top-20 h-72 w-72 rounded-full bg-rose-100/70 blur-3xl" aria-hidden="true" />
        <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div className="animate-fade-up">
            <p className="inline-flex items-center gap-2 rounded-full border border-red-100 bg-white px-4 py-1.5 text-sm font-medium text-red-700 shadow-sm">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white">
                <BloodDropIcon className="h-3.5 w-3.5" />
              </span>
              Every drop can save a life
            </p>
            <h1 className="mt-6 max-w-xl text-4xl font-bold leading-tight tracking-tight text-zinc-900 sm:text-5xl lg:text-6xl">
              Donate blood.{" "}
              <span className="text-red-600">Bring hope</span> to someone&apos;s
              tomorrow.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-zinc-600 sm:text-lg">
              BloodConnect brings donors and people in need together in one
              trusted place. Find a matching donor, post an urgent request, and
              help your community when it matters most.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href={session ? "/dashboard" : "/register"}
                className="inline-flex items-center justify-center rounded-xl bg-red-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-md"
              >
                {session ? "Go to Dashboard" : "Join as a Donor"}
              </Link>
              <Link
                href="/find-donors"
                className="inline-flex items-center justify-center rounded-xl border border-zinc-300 bg-white px-6 py-3.5 text-sm font-semibold text-zinc-800 transition hover:-translate-y-0.5 hover:border-red-300 hover:text-red-600 hover:shadow-sm"
              >
                Search Donors
              </Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-zinc-500">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-green-500" aria-hidden="true" />
                Real donor listings
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />
                Urgent requests
              </span>
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
                Community support
              </span>
            </div>
          </div>

          <div className="animate-fade-up-delay relative mx-auto w-full max-w-[520px] lg:max-w-none">
            <div className="animate-float-soft">
              <HeroIllustration />
            </div>
          </div>
        </div>
      </section>

      {/* Impact / statistics (real data only) */}
      <section className="border-y border-zinc-100 bg-white" aria-label="Impact statistics">
        <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Active donors available"
              value={isLoadingStats ? null : stats?.activeDonors ?? null}
              icon={<UsersIcon />}
              note="From real donor profiles"
            />
            <StatCard
              label="Pending requests now"
              value={isLoadingStats ? null : stats?.pendingRequests ?? null}
              icon={<HeartPulseIcon />}
              note="Live from the platform"
            />
            <StatCard
              label="Blood groups supported"
              value={8}
              icon={<BloodDropIcon className="h-6 w-6" />}
              note="A+, A−, B+, B−, AB+, AB−, O+, O−"
            />
            <StatCard
              label="Ready when you need it"
              valueText="24/7"
              icon={<ClockIcon />}
              note="Create or search anytime"
            />
          </div>
          {!isLoadingStats && stats === null && (
            <p className="mt-4 text-center text-xs text-zinc-500">
              Live counts are unavailable right now. The platform is still ready to use.
            </p>
          )}
        </div>
      </section>

      {/* Featured pending donation requests */}
      <section className="bg-red-50/40 py-16 sm:py-20" aria-labelledby="featured-requests-heading">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold uppercase tracking-wider text-red-600">Urgent needs</p>
              <h2 id="featured-requests-heading" className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
                People who need your help
              </h2>
              <p className="mt-3 text-base leading-7 text-zinc-600">
                These are real pending donation requests from the platform. If you
                can help, open a request to see the details.
              </p>
            </div>
            <Link
              href="/donation-requests"
              className="inline-flex items-center justify-center self-start rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600"
            >
              View all requests
            </Link>
          </div>

          {isLoadingRequests ? (
            <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-56 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
              ))}
            </div>
          ) : requestsError ? (
            <div className="mt-10 rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
              <p role="alert" className="text-sm font-medium text-red-600">{requestsError}</p>
              <button
                type="button"
                onClick={() => {
                  setIsLoadingRequests(true);
                  setRequestsError("");
                  getPublicDonationRequests()
                    .then((data) => setRequests(data.slice(0, 6)))
                    .catch((err: unknown) =>
                      setRequestsError(err instanceof Error ? err.message : "Could not load donation requests right now."),
                    )
                    .finally(() => setIsLoadingRequests(false));
                }}
                className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Try again
              </button>
            </div>
          ) : requests.length === 0 ? (
            <div className="mt-10 rounded-2xl border border-zinc-200 bg-white p-10 text-center shadow-sm">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
                <BloodDropIcon className="h-7 w-7" />
              </div>
              <h3 className="mt-4 text-lg font-semibold text-zinc-900">No pending requests right now</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-500">
                When someone creates a pending blood request, it will appear here.
                You can also create a request if you need help.
              </p>
              <Link
                href="/dashboard/donation-requests/create"
                className="mt-5 inline-flex rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Create a Request
              </Link>
            </div>
          ) : (
            <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
              {requests.map((request) => (
                <article
                  key={request._id}
                  className="group flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">Recipient</p>
                      <h3 className="mt-1 truncate text-lg font-semibold text-zinc-900">{request.recipientName}</h3>
                    </div>
                    <span className="inline-flex shrink-0 items-center rounded-full bg-red-50 px-3 py-1 text-sm font-bold text-red-700 ring-1 ring-red-100">
                      {request.bloodGroup}
                    </span>
                  </div>

                  <div className="mt-4 space-y-2.5 text-sm text-zinc-600">
                    <p className="flex items-start gap-2">
                      <span className="mt-0.5 text-red-500">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
                      </span>
                      <span><span className="font-medium text-zinc-800">Location:</span> {request.upazila}, {request.district}</span>
                    </p>
                    <p className="flex items-start gap-2">
                      <span className="mt-0.5 text-red-500">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 2v4"/><path d="M16 2v4"/><rect width="18" height="18" x="3" y="4" rx="2"/><path d="M3 10h18"/></svg>
                      </span>
                      <span><span className="font-medium text-zinc-800">Date:</span> {formatDate(request.donationDate)}</span>
                    </p>
                    <p className="flex items-start gap-2">
                      <span className="mt-0.5 text-red-500">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                      </span>
                      <span><span className="font-medium text-zinc-800">Time:</span> {formatTime(request.donationTime)}</span>
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4">
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-100">
                      {statusLabels[request.status]}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelected(request)}
                      className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
                    >
                      View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-white py-16 sm:py-20" aria-labelledby="how-it-works-heading">
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-red-600">How it works</p>
            <h2 id="how-it-works-heading" className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
              Saving a life is simple
            </h2>
            <p className="mt-3 text-base leading-7 text-zinc-600">
              BloodConnect makes it easy to ask for help or step up as a donor in just a few steps.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <StepCard
              number="01"
              title="Create or find a request"
              description="Post a blood donation request with the needed blood group and location, or browse pending requests near you."
              icon={<BloodDropIcon className="h-6 w-6" />}
            />
            <StepCard
              number="02"
              title="Connect with a donor"
              description="Search active donors by blood group and area, then reach out using the request details to coordinate safely."
              icon={<UsersIcon />}
            />
            <StepCard
              number="03"
              title="Donate and save a life"
              description="Meet at the right place and time, complete the donation, and give someone a real chance at recovery."
              icon={<HeartPulseIcon />}
            />
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="bg-zinc-50 py-16 sm:py-20" aria-labelledby="contact-heading">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-red-600">Contact us</p>
            <h2 id="contact-heading" className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
              We&apos;re here to help
            </h2>
            <p className="mt-4 max-w-lg text-base leading-7 text-zinc-600">
              Have a question, need support, or want to help the BloodConnect
              mission? Reach out and we&apos;ll get back to you as soon as we can.
            </p>

            <div className="mt-8 space-y-5">
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                  <PhoneIcon />
                </span>
                <div>
                  <p className="text-sm font-medium text-zinc-500">Phone</p>
                  <a href="tel:+8801700000000" className="text-base font-semibold text-zinc-900 hover:text-red-600">
                    +880 1700-000000
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                  <MailIcon />
                </span>
                <div>
                  <p className="text-sm font-medium text-zinc-500">Email</p>
                  <a href="mailto:support@bloodconnect.com" className="text-base font-semibold text-zinc-900 hover:text-red-600">
                    support@bloodconnect.com
                  </a>
                </div>
              </div>
              <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                  <ShieldIcon />
                </span>
                <div>
                  <p className="text-sm font-medium text-zinc-500">Our promise</p>
                  <p className="text-base font-semibold text-zinc-900">Safe, community-first connections</p>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
            <h3 className="text-lg font-semibold text-zinc-900">Send a message</h3>
            <p className="mt-1 text-sm text-zinc-500">
              Fill out the form and we&apos;ll open your email app with the message ready to send.
            </p>

            <form onSubmit={handleContactSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="contactName" className="block text-sm font-medium text-zinc-700">
                  Your name
                </label>
                <input
                  id="contactName"
                  name="name"
                  type="text"
                  autoComplete="name"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Enter your name"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200"
                />
              </div>
              <div>
                <label htmlFor="contactEmail" className="block text-sm font-medium text-zinc-700">
                  Email address
                </label>
                <input
                  id="contactEmail"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200"
                />
              </div>
              <div>
                <label htmlFor="contactMessage" className="block text-sm font-medium text-zinc-700">
                  Message
                </label>
                <textarea
                  id="contactMessage"
                  name="message"
                  rows={5}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="mt-1 w-full resize-y rounded-lg border border-zinc-300 px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200"
                />
              </div>

              {contactError && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {contactError}
                </p>
              )}
              {contactSent && (
                <p className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
                  Your email app should open with the message. If it didn&apos;t, you can email us directly at support@bloodconnect.com.
                </p>
              )}

              <button
                type="submit"
                className="inline-flex w-full items-center justify-center rounded-lg bg-red-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 sm:w-auto"
              >
                Send Message
              </button>
            </form>
          </div>
        </div>
      </section>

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
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-red-600">Donation request</p>
                <h2 className="mt-1 text-lg font-bold text-zinc-900">Request Details</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                aria-label="Close details"
                className="rounded-lg px-2 py-1 text-sm font-semibold text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800"
              >
                Close
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-base font-semibold text-zinc-900">{selected.recipientName}</p>
              <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-amber-100">
                {statusLabels[selected.status]}
              </span>
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <DetailRow label="Blood Group" value={selected.bloodGroup} />
              <DetailRow label="Hospital" value={selected.hospitalName} />
              <DetailRow label="District" value={selected.district} />
              <DetailRow label="Upazila" value={selected.upazila} />
              <DetailRow label="Full Address" value={selected.fullAddress} />
              <DetailRow label="Donation Date & Time" value={`${formatDate(selected.donationDate)} at ${formatTime(selected.donationTime)}`} />
              <DetailRow label="Request Message" value={selected.requestMessage.trim() || "No message provided."} />
              <DetailRow label="Requested By" value={selected.requesterName ?? "A BloodConnect member"} />
              <DetailRow label="Requested On" value={formatDateTime(selected.createdAt)} />
            </dl>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/donation-requests"
                className="inline-flex items-center justify-center rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                See all requests
              </Link>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function StatCard({
  label,
  value,
  valueText,
  icon,
  note,
}: {
  label: string;
  value?: number | null;
  valueText?: string;
  icon: ReactNode;
  note: string;
}) {
  const display = valueText ?? (typeof value === "number" ? String(value) : "—");
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-center justify-between gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
          {icon}
        </span>
      </div>
      <p className="mt-4 text-3xl font-bold tracking-tight text-zinc-900">{display}</p>
      <p className="mt-1 text-sm font-medium text-zinc-700">{label}</p>
      <p className="mt-2 text-xs leading-5 text-zinc-500">{note}</p>
    </div>
  );
}

function StepCard({
  number,
  title,
  description,
  icon,
}: {
  number: string;
  title: string;
  description: string;
  icon: ReactNode;
}) {
  return (
    <div className="relative rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md">
      <div className="flex items-center justify-between gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
          {icon}
        </span>
        <span className="text-4xl font-bold text-red-100">{number}</span>
      </div>
      <h3 className="mt-5 text-xl font-semibold text-zinc-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-zinc-600">{description}</p>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[130px_1fr] gap-2 sm:grid-cols-[160px_1fr]">
      <dt className="font-medium text-zinc-500">{label}</dt>
      <dd className="text-zinc-800">{value}</dd>
    </div>
  );
}
