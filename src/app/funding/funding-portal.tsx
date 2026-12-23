"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import {
  clearPendingFunding,
  fetchFundingRecords,
  formatAmount,
  formatFundingDate,
  loadFundingRecords,
  loadPendingFunding,
  parseFundingReturn,
  saveFundingRecords,
  sumFunding,
  type FundingRecord,
  type FundingReturnStatus,
} from "@/app/lib/funding";

type ReturnNotice = {
  status: FundingReturnStatus;
  amount: number | null;
  name: string;
};

function StatBox({
  label,
  value,
  note,
  loading,
}: {
  label: string;
  value: string;
  note: string;
  loading?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">{label}</p>
      {loading ? (
        <div className="mt-3 h-8 w-28 animate-pulse rounded-md bg-zinc-100" />
      ) : (
        <p className="mt-2 text-2xl font-bold text-zinc-900">{value}</p>
      )}
      <p className="mt-2 text-sm leading-6 text-zinc-600">{note}</p>
    </div>
  );
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

function makeRecordId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `fund-${crypto.randomUUID()}`;
  }
  return `fund-${Date.now()}`;
}

export default function FundingPortal() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user ?? null;

  const [records, setRecords] = useState<FundingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [returnNotice, setReturnNotice] = useState<ReturnNotice | null>(null);

  // Private page: guests go to login.
  useEffect(() => {
    if (!isPending && !user) {
      router.replace("/login");
    }
  }, [isPending, user, router]);

  // Load mock records (simulated delay) once the user is known.
  useEffect(() => {
    if (isPending || !user) return;
    let cancelled = false;
    const cached = loadFundingRecords();
    if (cancelled) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from sessionStorage after auth resolves.
    setRecords(cached);

    void fetchFundingRecords()
      .then((data) => {
        if (!cancelled) {
          setRecords(data);
          setLoadError("");
        }
      })
      .catch(() => {
        if (!cancelled) setLoadError("Could not load funding records right now.");
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isPending, user]);

  // Handle return from payment gateway: /funding?payment=...
  useEffect(() => {
    if (isPending || !user) return;
    if (typeof window === "undefined") return;

    const parsed = parseFundingReturn(window.location.search);
    if (!parsed) return;

    const pending = loadPendingFunding();

    // eslint-disable-next-line react-hooks/set-state-in-effect -- apply gateway return state once after mount.
    setReturnNotice({
      status: parsed.status,
      amount: parsed.amount ?? pending?.amount ?? null,
      name: parsed.name || pending?.userName || "",
    });

    if (parsed.status === "success") {
      const currentRecords = loadFundingRecords();
      const alreadyRecorded = parsed.tranId
        ? currentRecords.some((record) => record.id === parsed.tranId)
        : false;

      if (!alreadyRecorded) {
        const amount = parsed.amount ?? pending?.amount;
        const userName = (
          parsed.name ||
          pending?.userName ||
          (typeof user.name === "string" ? user.name : "") ||
          "You"
        ).trim();
        if (typeof amount === "number" && Number.isFinite(amount) && amount > 0) {
          const newRecord: FundingRecord = {
            id: parsed.tranId || makeRecordId(),
            userName,
            amount,
            date: pending?.date || todayISO(),
            provider: pending?.provider ?? "sslcommerz",
          };
          const next = [newRecord, ...currentRecords];
          saveFundingRecords(next);
          setRecords(next);
        }
      }
      clearPendingFunding();
    } else {
      clearPendingFunding();
    }

    window.history.replaceState({}, "", window.location.pathname);
  }, [isPending, user]);

  const totalAmount = useMemo(() => sumFunding(records), [records]);
  const averageAmount = records.length > 0 ? Math.round(totalAmount / records.length) : 0;

  if (isPending || !user) {
    return (
      <main className="min-h-screen bg-red-50/40">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-center px-4 py-24 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-5 text-sm text-zinc-600 shadow-sm">
            Checking your session...
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-red-50/40">
      <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="flex flex-col gap-5 border-b border-zinc-200 pb-8 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="inline-flex rounded-full bg-red-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-red-700">
                Funding
              </p>
              <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
                Support the BloodConnect mission
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
                Your contribution helps keep BloodConnect running so donors and people in need
                can find each other faster.
              </p>
            </div>

            <Link
              href="/funding/payment"
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
            >
              Give Fund
            </Link>
          </div>

          {returnNotice ? (
            <div
              className={`mt-6 rounded-2xl border px-4 py-4 text-sm ${
                returnNotice.status === "success"
                  ? "border-green-200 bg-green-50 text-green-800"
                  : returnNotice.status === "cancelled"
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-red-200 bg-red-50 text-red-700"
              }`}
              role="status"
              aria-live="polite"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="font-semibold">
                    {returnNotice.status === "success"
                      ? "Payment successful"
                      : returnNotice.status === "cancelled"
                        ? "Payment cancelled"
                        : "Payment failed"}
                  </p>
                  <p className="mt-1 leading-6">
                    {returnNotice.status === "success"
                      ? `Your contribution${returnNotice.amount ? ` of ${formatAmount(returnNotice.amount)}` : ""} was recorded.`
                      : returnNotice.status === "cancelled"
                        ? "You cancelled the payment. No contribution was recorded."
                        : "The payment could not be completed. No contribution was recorded. Please try again."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnNotice(null)}
                  className="shrink-0 self-start rounded-md px-2 py-1 text-xs font-semibold underline underline-offset-2 hover:no-underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            <StatBox
              label="Total funding"
              value={formatAmount(totalAmount)}
              note="All recorded contributions so far."
              loading={isLoading}
            />
            <StatBox
              label="Total contributors"
              value={String(records.length)}
              note="People who have given support."
              loading={isLoading}
            />
            <StatBox
              label="Average contribution"
              value={formatAmount(averageAmount)}
              note="Average amount per contribution."
              loading={isLoading}
            />
          </div>

          <div className="mt-10">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-zinc-900">Funding records</h2>
                <p className="mt-1 text-sm text-zinc-600">
                  A list of people who supported BloodConnect and the amount they gave.
                </p>
              </div>
              <p className="text-sm text-zinc-500">
                {isLoading ? "Loading..." : `${records.length} record${records.length === 1 ? "" : "s"}`}
              </p>
            </div>

            {loadError ? (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                {loadError}
              </div>
            ) : null}

            <div className="mt-4 overflow-x-auto rounded-2xl border border-zinc-200">
              <table className="min-w-full divide-y divide-zinc-200 text-left text-sm">
                <thead className="bg-zinc-50">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold text-zinc-700 sm:px-6">
                      User name
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold text-zinc-700 sm:px-6">
                      Fund amount
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold text-zinc-700 sm:px-6">
                      Funding date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {isLoading ? (
                    Array.from({ length: 4 }).map((_, index) => (
                      <tr key={`skeleton-${index}`}>
                        <td className="px-4 py-4 sm:px-6">
                          <div className="h-4 w-36 animate-pulse rounded bg-zinc-100" />
                        </td>
                        <td className="px-4 py-4 sm:px-6">
                          <div className="h-4 w-20 animate-pulse rounded bg-zinc-100" />
                        </td>
                        <td className="px-4 py-4 sm:px-6">
                          <div className="h-4 w-24 animate-pulse rounded bg-zinc-100" />
                        </td>
                      </tr>
                    ))
                  ) : records.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-10 text-center text-sm text-zinc-500 sm:px-6">
                        No funding records yet. Be the first to support BloodConnect.
                      </td>
                    </tr>
                  ) : (
                    records.map((record) => (
                      <tr key={record.id} className="hover:bg-red-50/30">
                        <td className="px-4 py-4 font-medium text-zinc-900 sm:px-6">{record.userName}</td>
                        <td className="px-4 py-4 text-zinc-700 sm:px-6">{formatAmount(record.amount)}</td>
                        <td className="px-4 py-4 text-zinc-600 sm:px-6">{formatFundingDate(record.date)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <p className="mt-8 text-xs leading-6 text-zinc-500">
            <span className="font-semibold text-zinc-700">Note:</span> Funding records shown here are demo data for
            now. The real SSLCommerz payment gateway will be connected later.
          </p>
        </div>
      </div>
    </main>
  );
}
