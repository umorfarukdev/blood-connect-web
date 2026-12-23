// Temporary frontend funding data + helpers.
//
// TODO(FUNDING): no funding/payment backend exists yet. When it does, replace
// MOCK_FUNDING_RECORDS and fetchFundingRecords() with real API calls.
// The payment page (/funding/payment) is ready to redirect to a real
// SSLCommerz session once the backend init endpoint returns a gatewayUrl.

/** Which gateway the Give Fund checkout UI simulates. */
export type PaymentProvider = "sslcommerz" | "stripe";

/** One funding contribution as shown in the funding table. */
export interface FundingRecord {
  id: string;
  userName: string;
  /** Contribution amount in BDT. */
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  provider?: PaymentProvider;
}

/** Sample contributions shown until the funding API is available. */
export const MOCK_FUNDING_RECORDS: FundingRecord[] = [
  { id: "fund-1", userName: "Ayesha Rahman", amount: 1500, date: "2026-12-18", provider: "sslcommerz" },
  { id: "fund-2", userName: "Tanvir Hasan", amount: 500, date: "2026-12-15", provider: "stripe" },
  { id: "fund-3", userName: "Nusrat Jahan", amount: 2500, date: "2026-12-09", provider: "sslcommerz" },
  { id: "fund-4", userName: "Mehedi Hasan", amount: 1000, date: "2026-11-28", provider: "sslcommerz" },
  { id: "fund-5", userName: "Farhana Akter", amount: 750, date: "2026-11-21", provider: "stripe" },
  { id: "fund-6", userName: "Sabbir Ahmed", amount: 3000, date: "2026-11-05", provider: "sslcommerz" },
];

/** Contribution limits enforced by the Give Fund form (BDT). */
export const MIN_FUNDING_AMOUNT = 10;
export const MAX_FUNDING_AMOUNT = 1_000_000;

/** Session-scoped cache so new contributions show up on every page. */
const STORAGE_KEY = "bloodconnect.funding.records";

/**
 * FUTURE BACKEND INTEGRATION (payment session):
 * The real flow is: frontend POSTs to this endpoint -> backend creates a
 * verified SSLCommerz payment session and returns { gatewayUrl } -> frontend
 * redirects the browser to gatewayUrl. Do NOT hardcode a real SSLCommerz URL.
 */
export const FUNDING_PAYMENT_INIT_ENDPOINT = "/api/v1/payments/init";

/** Status returned to /funding after the (mock) gateway redirect. */
export type FundingReturnStatus = "success" | "failed" | "cancelled";

/** A pending contribution saved before redirecting to the (mock) gateway. */
export interface PendingFunding {
  tranId: string;
  userName: string;
  amount: number;
  provider: PaymentProvider;
  date: string;
}

const PENDING_KEY = "bloodconnect.funding.pending";

export function savePendingFunding(pending: PendingFunding): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  } catch {
    // Storage unavailable; the redirect can still proceed.
  }
}

export function loadPendingFunding(): PendingFunding | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingFunding>;
    if (
      typeof parsed.tranId === "string" &&
      typeof parsed.userName === "string" &&
      typeof parsed.amount === "number" &&
      (parsed.provider === "sslcommerz" || parsed.provider === "stripe") &&
      typeof parsed.date === "string"
    ) {
      return parsed as PendingFunding;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearPendingFunding(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // ignore
  }
}


/** Parses the gateway return params from /funding?payment=... */
export function parseFundingReturn(search: string): {
  status: FundingReturnStatus;
  tranId: string;
  amount: number | null;
  name: string;
} | null {
  const params = new URLSearchParams(search);
  const rawStatus = params.get("payment");
  if (rawStatus !== "success" && rawStatus !== "failed" && rawStatus !== "cancelled") {
    return null;
  }
  const amountRaw = params.get("amount");
  const amountNum = amountRaw ? Number(amountRaw) : NaN;
  return {
    status: rawStatus,
    tranId: params.get("tran_id") ?? "",
    amount: Number.isFinite(amountNum) ? amountNum : null,
    name: params.get("name") ?? "",
  };
}

function isFundingRecord(value: unknown): value is FundingRecord {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as {
    id?: unknown;
    userName?: unknown;
    amount?: unknown;
    date?: unknown;
    provider?: unknown;
  };
  return (
    typeof candidate.id === "string" &&
    typeof candidate.userName === "string" &&
    typeof candidate.amount === "number" &&
    typeof candidate.date === "string" &&
    (candidate.provider === undefined ||
      candidate.provider === "sslcommerz" ||
      candidate.provider === "stripe")
  );
}

/** Reads the cached records (falls back to the mock data). */
export function loadFundingRecords(): FundingRecord[] {
  if (typeof window === "undefined") return MOCK_FUNDING_RECORDS;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return MOCK_FUNDING_RECORDS;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isFundingRecord) : MOCK_FUNDING_RECORDS;
  } catch {
    return MOCK_FUNDING_RECORDS;
  }
}

/** Persists the records for the rest of this browser session. */
export function saveFundingRecords(records: FundingRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Storage unavailable (private mode/quota) — the page state still works.
  }
}

/**
 * Loads the funding records. Mocked with a short delay so the UI exercises its
 * real loading state; TODO(FUNDING): swap for the API call when the backend lands.
 */
export function fetchFundingRecords(): Promise<FundingRecord[]> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(loadFundingRecords()), 400);
  });
}

/** Sum of all contributions, in BDT. */
export function sumFunding(records: FundingRecord[]): number {
  return records.reduce((total, record) => total + record.amount, 0);
}

const amountFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** Formats an amount as taka, e.g. 9250 -> "৳9,250". */
export function formatAmount(amount: number): string {
  return `৳${amountFormatter.format(amount)}`;
}

/** Formats a YYYY-MM-DD date as e.g. "Dec 18, 2026". */
export function formatFundingDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
