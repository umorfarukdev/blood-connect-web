"use client";

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getDonationRequestStats,
  getPaymentStats,
  type DonationRequestStatsData,
  type PaymentStatsData,
  type StatsPeriod,
} from "@/app/lib/api-client";

const PERIODS: { value: StatsPeriod; label: string }[] = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

const STATUS_COLORS: Record<string, string> = {
  pending: "#f59e0b",
  inprogress: "#3b82f6",
  done: "#16a34a",
  canceled: "#dc2626",
};

function formatBdt(value: number): string {
  return `৳${value.toLocaleString("en-BD")}`;
}

export function DashboardCharts() {
  const [period, setPeriod] = useState<StatsPeriod>("monthly");
  const [requestStats, setRequestStats] = useState<DonationRequestStatsData | null>(null);
  const [paymentStats, setPaymentStats] = useState<PaymentStatsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getDonationRequestStats(period), getPaymentStats(period)])
      .then(([reqData, payData]) => {
        if (cancelled) return;
        setRequestStats(reqData);
        setPaymentStats(payData);
        setError("");
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load dashboard statistics.");
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [period, reloadKey]);

  function changePeriod(next: StatsPeriod) {
    if (next === period) return;
    setPeriod(next);
    setLoading(true);
    setError("");
  }

  const statusPie = requestStats
    ? [
        { name: "Pending", value: requestStats.byStatus.pending, key: "pending" },
        { name: "In Progress", value: requestStats.byStatus.inprogress, key: "inprogress" },
        { name: "Done", value: requestStats.byStatus.done, key: "done" },
        { name: "Canceled", value: requestStats.byStatus.canceled, key: "canceled" },
      ].filter((d) => d.value > 0)
    : [];

  const hasRequestSeries = requestStats?.series.some((s) => s.total > 0) ?? false;
  const hasFundingSeries = paymentStats?.series.some((s) => s.amount > 0 || s.count > 0) ?? false;

  return (
    <section className="mt-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold text-zinc-900">Analytics</h2>
          <p className="mt-1 text-sm text-zinc-500">
            Donation request and funding trends based on real database records.
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-1 shadow-sm">
          {PERIODS.map((p) => (
            <button
              key={p.value}
              type="button"
              onClick={() => changePeriod(p.value)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                period === p.value
                  ? "bg-red-600 text-white"
                  : "text-zinc-600 hover:bg-zinc-50"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => { setLoading(true); setError(""); setReloadKey((k) => k + 1); }}
            className="mt-2 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
          >
            Try Again
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl border border-zinc-200 bg-white" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-semibold text-zinc-900">Donation Requests ({period})</h3>
              <p className="mt-1 text-xs text-zinc-500">Total requests: {requestStats?.total ?? 0}</p>
              <div className="mt-4 h-72">
                {hasRequestSeries ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={requestStats?.series ?? []} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                      <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="pending" name="Pending" fill={STATUS_COLORS.pending} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="inprogress" name="In Progress" fill={STATUS_COLORS.inprogress} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="done" name="Done" fill={STATUS_COLORS.done} radius={[4, 4, 0, 0]} />
                      <Bar dataKey="canceled" name="Canceled" fill={STATUS_COLORS.canceled} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-xl bg-zinc-50 text-sm text-zinc-500">
                    No donation request data for this period yet.
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
              <h3 className="text-base font-semibold text-zinc-900">Request Status Breakdown</h3>
              <p className="mt-1 text-xs text-zinc-500">Current totals across all donation requests.</p>
              <div className="mt-4 h-72">
                {statusPie.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={statusPie} dataKey="value" nameKey="name" outerRadius={95} label>
                        {statusPie.map((entry) => (
                          <Cell key={entry.key} fill={STATUS_COLORS[entry.key]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex h-full items-center justify-center rounded-xl bg-zinc-50 text-sm text-zinc-500">
                    No donation requests found yet.
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-zinc-900">Funding Statistics ({period})</h3>
                <p className="mt-1 text-xs text-zinc-500">
                  Verified paid payments only. Failed, canceled, and unverified payments are excluded.
                </p>
              </div>
              <p className="text-sm font-medium text-zinc-700">
                Total: {formatBdt(paymentStats?.totalPaidAmount ?? 0)} ({paymentStats?.totalPaidCount ?? 0} payments)
              </p>
            </div>
            <div className="mt-4 h-72">
              {hasFundingSeries ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={paymentStats?.series ?? []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(value) => formatBdt(Number(value ?? 0))} />
                    <Legend />
                    <Line type="monotone" dataKey="amount" name="Paid Amount (BDT)" stroke="#dc2626" strokeWidth={2} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center rounded-xl bg-zinc-50 text-sm text-zinc-500">
                  No verified funding data for this period yet.
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
