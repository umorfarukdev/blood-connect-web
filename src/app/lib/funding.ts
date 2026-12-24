import { authorizedFetch } from "@/app/lib/api-client";

/** Which gateway the Give Fund checkout UI supports. */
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

/** Contribution limits enforced by the Give Fund form (BDT). */
export const MIN_FUNDING_AMOUNT = 10;
export const MAX_FUNDING_AMOUNT = 1_000_000;

/**
 * Existing server payment-init endpoint (mounted at /api/v1/payment/init).
 * The frontend calls this on Pay; the server returns a SSLCommerz gateway URL.
 */
export const FUNDING_PAYMENT_INIT_ENDPOINT = "/payment/init";

type PaymentApiRecord = {
  _id?: string;
  userName?: string;
  amount?: number;
  createdAt?: string;
  provider?: string;
};

/**
 * Loads funding records from the database (via API).
 * The endpoint requires backend JWT auth, so the request goes through
 * authorizedFetch which attaches the Bearer token and refreshes on 401.
 */
export async function fetchFundingRecords(): Promise<FundingRecord[]> {
  const response = await authorizedFetch("/payment", { cache: "no-store" });
  if (!response.ok) {
    throw new Error("Failed to load funding records");
  }

  const json = (await response.json()) as { data?: PaymentApiRecord[] };
  const items = Array.isArray(json.data) ? json.data : [];

  return items.map((item) => ({
    id: item._id ?? "",
    userName: item.userName ?? "Unknown",
    amount: typeof item.amount === "number" ? item.amount : 0,
    date: typeof item.createdAt === "string" ? item.createdAt.slice(0, 10) : "",
    provider: item.provider === "sslcommerz" || item.provider === "stripe" ? item.provider : undefined,
  }));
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
