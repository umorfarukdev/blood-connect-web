"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import { API_BASE_URL, getAuthToken } from "@/app/lib/api-client";
import {
  formatAmount,
  FUNDING_PAYMENT_INIT_ENDPOINT,
  MAX_FUNDING_AMOUNT,
  MIN_FUNDING_AMOUNT,
} from "@/app/lib/funding";

type PayState = "idle" | "submitting" | "error";

const ORGANIZATION_NAME = "BloodConnect";

function formatDateTime(value: Date): string {
  return value.toLocaleString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function FundingPaymentPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user ?? null;

  const [amountInput, setAmountInput] = useState("");
  const [amountError, setAmountError] = useState("");
  const [payState, setPayState] = useState<PayState>("idle");
  const [payError, setPayError] = useState("");
  const [paymentDate] = useState(() => formatDateTime(new Date()));

  useEffect(() => {
    if (!isPending && !user) {
      router.replace("/login");
    }
  }, [isPending, user, router]);

  if (isPending || !user) {
    return (
      <main className="min-h-screen bg-red-50/40">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-center px-4 py-24 sm:px-6">
          <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-5 text-sm text-zinc-600 shadow-sm">
            Checking your session...
          </div>
        </div>
      </main>
    );
  }

  const userId = typeof user.id === "string" && user.id.trim() ? user.id.trim() : "—";
  const userName = typeof user.name === "string" && user.name.trim() ? user.name.trim() : "—";
  const userEmail = typeof user.email === "string" && user.email.trim() ? user.email.trim() : "—";
  const isBlocked = typeof (user as { status?: unknown }).status === "string" && ((user as { status?: string }).status ?? "").toLowerCase() === "blocked";

  const parsedAmount = Number(amountInput.trim());
  const amountIsValid =
    amountInput.trim() !== "" &&
    Number.isFinite(parsedAmount) &&
    parsedAmount >= MIN_FUNDING_AMOUNT &&
    parsedAmount <= MAX_FUNDING_AMOUNT;
  const amountForReview = amountIsValid ? Math.round(parsedAmount * 100) / 100 : null;

  function validateAmount(): number | null {
    const trimmed = amountInput.trim();
    const amount = Number(trimmed);
    if (!trimmed) {
      setAmountError("Enter an amount to continue.");
      return null;
    }
    if (!Number.isFinite(amount)) {
      setAmountError("Amount must be a number.");
      return null;
    }
    if (amount < MIN_FUNDING_AMOUNT) {
      setAmountError(`Minimum contribution is ${formatAmount(MIN_FUNDING_AMOUNT)}.`);
      return null;
    }
    if (amount > MAX_FUNDING_AMOUNT) {
      setAmountError(`Maximum contribution is ${formatAmount(MAX_FUNDING_AMOUNT)}.`);
      return null;
    }
    setAmountError("");
    return Math.round(amount * 100) / 100;
  }

  async function handlePay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (payState === "submitting") return;
    setPayError("");

    if (isBlocked) {
      setPayError("Your account is blocked. You can view information, but actions are currently restricted.");
      return;
    }

    const amount = validateAmount();
    if (amount === null) return;

    setPayState("submitting");
    try {
      // Calls the existing server payment init endpoint.
      // The server creates the SSLCommerz session and returns a gateway URL.
      // Identity (userId/name/email) comes from the verified JWT server-side;
      // only the amount and organization label are sent from here.
      const endpoint = `${API_BASE_URL}${FUNDING_PAYMENT_INIT_ENDPOINT}`;
      const payload = {
        amount,
        organizationName: ORGANIZATION_NAME,
      };
      // The API verifies this Better Auth JWT server-side before initiating.
      const token = await getAuthToken();
      const response = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorBody = await response.json().catch(() => null) as { message?: string } | null;
        setPayState("error");
        setPayError(errorBody?.message ?? "Could not start the payment. Please try again.");
        return;
      }

      const data = (await response.json()) as {
        gatewayUrl?: string;
        url?: string;
        GatewayPageURL?: string;
        success?: boolean;
      };

      const gatewayUrl = data.gatewayUrl || data.url || data.GatewayPageURL;
      if (typeof gatewayUrl === "string" && gatewayUrl.startsWith("http")) {
        window.location.assign(gatewayUrl);
        return;
      }

      setPayState("error");
      setPayError("Payment session could not be started. Please try again later.");
    } catch {
      setPayState("error");
      setPayError("Could not reach the payment server. Please make sure the API is running, then try again.");
    }
  }

  return (
    <main className="min-h-screen bg-red-50/40 px-4 py-10 sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <div className="rounded-3xl border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-200 px-6 py-5 sm:px-8">
            <p className="inline-flex rounded-full bg-red-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-red-700">
              Funding payment
            </p>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900">
              Payment review
            </h1>
            <p className="mt-2 text-sm leading-6 text-zinc-600">
              Review your information and payment details before confirming.
            </p>
          </div>

          <form onSubmit={handlePay} className="px-6 py-6 sm:px-8">
            <div className="grid gap-6">
              <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
                <h2 className="text-sm font-semibold text-zinc-900">User Information</h2>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">User ID</dt>
                    <dd className="mt-1 break-all font-mono text-xs text-zinc-800 sm:text-sm">{userId}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Full Name</dt>
                    <dd className="mt-1 text-sm font-medium text-zinc-900">{userName}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Email Address</dt>
                    <dd className="mt-1 break-all text-sm text-zinc-800">{userEmail}</dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
                <h2 className="text-sm font-semibold text-zinc-900">Payment Information</h2>
                <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Organization Name</dt>
                    <dd className="mt-1 text-sm font-medium text-zinc-900">{ORGANIZATION_NAME}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Payment Method</dt>
                    <dd className="mt-1 text-sm text-zinc-800">SSLCommerz</dd>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="fund-amount" className="block text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Funding Amount (BDT) <span className="text-red-600">*</span>
                    </label>
                    <input
                      id="fund-amount"
                      name="amount"
                      type="number"
                      min={MIN_FUNDING_AMOUNT}
                      max={MAX_FUNDING_AMOUNT}
                      step="1"
                      inputMode="numeric"
                      value={amountInput}
                      onChange={(e) => {
                        setAmountInput(e.target.value);
                        if (amountError) setAmountError("");
                        if (payError) setPayError("");
                      }}
                      placeholder="e.g. 500"
                      className={`mt-2 w-full rounded-xl border px-4 py-3 text-sm text-zinc-900 outline-none transition focus:ring-2 focus:ring-red-200 ${
                        amountError ? "border-red-400 bg-red-50/40" : "border-zinc-300 bg-white focus:border-red-400"
                      }`}
                      aria-invalid={amountError ? "true" : "false"}
                      aria-describedby={amountError ? "fund-amount-error" : undefined}
                    />
                    {amountError ? (
                      <p id="fund-amount-error" className="mt-2 text-sm text-red-600" role="alert">
                        {amountError}
                      </p>
                    ) : (
                      <p className="mt-2 text-xs text-zinc-500">
                        Minimum {formatAmount(MIN_FUNDING_AMOUNT)}, maximum {formatAmount(MAX_FUNDING_AMOUNT)}.
                      </p>
                    )}
                  </div>

                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Transaction ID</dt>
                    <dd className="mt-1 text-sm text-zinc-700">
                      <span className="rounded-md bg-zinc-100 px-2 py-1 text-xs font-medium text-zinc-700">
                        Generated securely by server on confirm
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Payment Date</dt>
                    <dd className="mt-1 text-sm text-zinc-800">{paymentDate}</dd>
                  </div>
                </dl>
              </section>

              <section className="rounded-2xl border border-red-100 bg-red-50/50 p-5">
                <h2 className="text-sm font-semibold text-zinc-900">Review before confirm</h2>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-zinc-600">Donor</dt>
                    <dd className="font-medium text-zinc-900">{userName}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-zinc-600">Organization</dt>
                    <dd className="font-medium text-zinc-900">{ORGANIZATION_NAME}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <dt className="text-zinc-600">Funding Amount</dt>
                    <dd className="text-base font-bold text-zinc-900">
                      {amountForReview !== null ? formatAmount(amountForReview) : "—"}
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 text-xs leading-5 text-zinc-500">
                  By clicking Pay, you confirm these details and continue to SSLCommerz to complete the payment.
                </p>
              </section>
            </div>

            {isBlocked ? (
              <div className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
                Your account is blocked. You can view information, but actions are currently restricted.
              </div>
            ) : null}

            {payError ? (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="alert">
                {payError}
              </div>
            ) : null}

            <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
              <Link
                href="/funding"
                className="inline-flex items-center justify-center rounded-full border border-zinc-300 bg-white px-6 py-3 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50"
              >
                Back
              </Link>
              <button
                type="submit"
                disabled={payState === "submitting" || isBlocked}
                className="inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {payState === "submitting" ? "Please wait..." : "Pay"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
