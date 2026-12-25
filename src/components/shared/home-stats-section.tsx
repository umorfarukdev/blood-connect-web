import type { ReactNode } from "react";
import type { PublicStats } from "@/app/lib/api-client";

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

export default function HomeStatsSection({ stats, isLoading }: { stats: PublicStats | null; isLoading: boolean }) {
  return (
    <section className="border-y border-zinc-100 bg-white" aria-label="Impact statistics">
      <div className="mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Active donors available" value={isLoading ? null : stats?.activeDonors ?? null} icon={<UsersIcon />} note="From real donor profiles" />
          <StatCard label="Pending requests now" value={isLoading ? null : stats?.pendingRequests ?? null} icon={<HeartPulseIcon />} note="Live from the platform" />
          <StatCard label="Blood groups supported" value={8} icon={<BloodDropIcon className="h-6 w-6" />} note="A+, A−, B+, B−, AB+, AB−, O+, O−" />
          <StatCard label="Ready when you need it" valueText="24/7" icon={<ClockIcon />} note="Create or search anytime" />
        </div>
        {!isLoading && stats === null && (
          <p className="mt-4 text-center text-xs text-zinc-500">Live counts are unavailable right now. The platform is still ready to use.</p>
        )}
      </div>
    </section>
  );
}
