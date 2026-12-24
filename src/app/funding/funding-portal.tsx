"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import {
  fetchFundingRecords,
  formatAmount,
  formatFundingDate,
  sumFunding,
  type FundingRecord,
} from "@/app/lib/funding";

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

export default function FundingPortal() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user ?? null;

  const [records, setRecords] = useState<FundingRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Private page: guests go to login.
  useEffect(() => {
    if (!isPending && !user) {
      router.replace("/login");
    }
  }, [isPending, user, router]);

  // Load funding records from database.
  useEffect(() => {
    if (isPending || !user) return;
    let cancelled = false;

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
              href="/payment"
              className="inline-flex shrink-0 items-center justify-center rounded-full bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2"
            >
              Give Fund
            </Link>
          </div>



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
            <span className="font-semibold text-zinc-700">Note:</span> Funding records are loaded from the database.
          </p>
        </div>
      </div>
    </main>
  );
}
