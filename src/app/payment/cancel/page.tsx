"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function CancelContent() {
  const searchParams = useSearchParams();
  const tranId = searchParams.get("tran_id") || searchParams.get("tranId") || "";

  return (
    <main className="min-h-screen bg-red-50/40 px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-2xl">
        <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M12 3a9 9 0 100 18 9 9 0 000-18z" />
            </svg>
          </div>

          <p className="mt-6 text-center text-xs font-semibold uppercase tracking-wide text-amber-700">
            Payment cancelled
          </p>
          <h1 className="mt-2 text-center text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
            Payment was cancelled
          </h1>
          <p className="mx-auto mt-3 max-w-md text-center text-sm leading-6 text-zinc-600">
            You cancelled the payment. No money was collected.
          </p>

          {tranId ? (
            <div className="mx-auto mt-6 max-w-md rounded-2xl border border-zinc-200 bg-zinc-50 p-4 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-zinc-600">Transaction ID</span>
                <span className="break-all font-mono text-xs text-zinc-800">{tranId}</span>
              </div>
            </div>
          ) : null}

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              href="/payment"
              className="inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Try Again
            </Link>
            <Link
              href="/funding"
              className="inline-flex items-center justify-center rounded-full border border-zinc-300 bg-white px-6 py-3 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50"
            >
              Back to Funding
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function PaymentCancelPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-red-50/40" />}>
      <CancelContent />
    </Suspense>
  );
}
