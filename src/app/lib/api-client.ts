// Shared client for the Express API (the separate `api/` app).
// Base URL comes from NEXT_PUBLIC_API_URL (public, non-sensitive).
// It may be set with or without the /api/v1 suffix — normalize both.
const rawBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api/v1"
).replace(/\/+$/, "");

export const API_BASE_URL = rawBaseUrl.endsWith("/api/v1")
  ? rawBaseUrl
  : `${rawBaseUrl}/api/v1`;

// Same blood groups as the registration/donation forms.
export type BloodGroup =
  | "A+"
  | "A-"
  | "B+"
  | "B-"
  | "AB+"
  | "AB-"
  | "O+"
  | "O-";

export interface CreateDonationRequestPayload {
  // Identity fields are still sent for backward compatibility, but the API
  // ignores them and derives identity from the verified Better Auth JWT.
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  recipientName: string;
  bloodGroup: BloodGroup;
  district: string;
  upazila: string;
  hospitalName: string;
  fullAddress: string;
  /** YYYY-MM-DD */
  donationDate: string;
  /** HH:mm (24-hour) */
  donationTime: string;
  requestMessage: string;
}

export type DonationRequestStatus = "pending" | "inprogress" | "done" | "canceled";

/** One donation request as returned by the API (ids and dates as strings). */
export interface DonationRequest {
  _id: string;
  /** Omitted from public (unauthenticated) responses. */
  requesterId?: string;
  /** Omitted from public (unauthenticated) responses. */
  requesterName?: string;
  /** Omitted from public (unauthenticated) responses. */
  requesterEmail?: string;
  recipientName: string;
  bloodGroup: BloodGroup;
  district: string;
  upazila: string;
  hospitalName: string;
  fullAddress: string;
  /** YYYY-MM-DD */
  donationDate: string;
  /** HH:mm (24-hour) */
  donationTime: string;
  requestMessage: string;
  status: DonationRequestStatus;
  donorName?: string;
  /** Omitted from public (unauthenticated) responses. */
  donorEmail?: string;
  createdAt: string;
  updatedAt: string;
}

/** Editable fields for PATCH. Identity fields are never sent (server strips them). */
export interface UpdateDonationRequestPayload {
  recipientName?: string;
  bloodGroup?: BloodGroup;
  district?: string;
  upazila?: string;
  hospitalName?: string;
  fullAddress?: string;
  donationDate?: string;
  donationTime?: string;
  requestMessage?: string;
  status?: DonationRequestStatus;
  donorName?: string;
  donorEmail?: string;
}

interface ApiResponseBody<T> {
  success?: boolean;
  message?: string;
  data?: T;
  errors?: Record<string, string>;
}

/** Error thrown by the API client, carrying server field errors when present. */
export class ApiError extends Error {
  status?: number;
  fieldErrors?: Record<string, string>;

  constructor(message: string, fieldErrors?: Record<string, string>, status?: number) {
    super(message);
    this.name = "ApiError";
    this.fieldErrors = fieldErrors;
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Better Auth JWT
// ---------------------------------------------------------------------------
// The Express API verifies Bearer JWTs server-side (JWKS published by the
// Better Auth `jwt()` plugin). The token is minted by Better Auth's
// GET /api/auth/token endpoint (backed by the signed-in session cookie),
// cached until near its `exp`, and attached to every API request.

const AUTH_TOKEN_ENDPOINT = `${
  (process.env.NEXT_PUBLIC_AUTH_URL ?? "").replace(/\/+$/, "") ||
  (typeof window !== "undefined" ? window.location.origin : "")
}/api/auth/token`;

let cachedToken: { value: string; expiresAt: number } | null = null;

/** Reads the `exp` claim (epoch seconds) from a JWT without decoding as latin1. */
function tokenExpiry(token: string): number | null {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as { exp?: unknown };
    return typeof payload.exp === "number" ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

/**
 * Returns a valid Better Auth JWT, or null when the user is not signed in
 * (or the auth server is unreachable). Cached until shortly before expiry.
 */
export async function getAuthToken(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt - now > 15_000) {
    return cachedToken.value;
  }
  try {
    const response = await fetch(AUTH_TOKEN_ENDPOINT, { credentials: "include" });
    if (!response.ok) {
      cachedToken = null;
      return null;
    }
    const body = (await response.json().catch(() => null)) as { token?: unknown } | null;
    const token = typeof body?.token === "string" && body.token ? body.token : null;
    if (!token) {
      cachedToken = null;
      return null;
    }
    cachedToken = {
      value: token,
      expiresAt: tokenExpiry(token) ?? now + 5 * 60_000,
    };
    return token;
  } catch {
    return cachedToken?.value ?? null;
  }
}

/** Drops the cached JWT so the next call fetches a fresh one (after a 401). */
function clearAuthToken(): void {
  cachedToken = null;
}

/**
 * fetch() for the API with `Authorization: Bearer <jwt>` attached.
 * On a 401 with a cached token, refreshes the token once and retries.
 * Exported for shared callers (e.g. funding records) so auth handling
 * stays in one place.
 */
export async function authorizedFetch(path: string, init?: RequestInit): Promise<Response> {
  const token = await getAuthToken();

  const doFetch = (accessToken: string | null): Promise<Response> =>
    fetch(`${API_BASE_URL}${path}`, {
      credentials: "include",
      ...init,
      headers: {
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        ...(init?.headers ?? {}),
      },
    });

  let response: Response;
  try {
    response = await doFetch(token);
  } catch {
    throw new ApiError(
      "Could not reach the server. Please make sure the API is running, then try again.",
    );
  }

  if (response.status === 401 && token) {
    clearAuthToken();
    const freshToken = await getAuthToken();
    if (freshToken && freshToken !== token) {
      try {
        response = await doFetch(freshToken);
      } catch {
        // Keep the original 401 response; the caller reports it below.
      }
    }
  }

  return response;
}

/** One API call: returns the response `data`, or throws an ApiError with a friendly message. */
async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authorizedFetch(path, init);

  const body = (await response.json().catch(() => null)) as ApiResponseBody<T> | null;

  if (!response.ok) {
    throw new ApiError(
      body?.message ?? "The server returned an error. Please try again.",
      body?.errors,
      response.status,
    );
  }

  if (body?.data === undefined) {
    throw new ApiError("Unexpected response from the server. Please try again.");
  }
  return body.data;
}

/** Creates a donation request through POST /api/v1/donation-requests.
 * Identity/role are verified server-side from the Better Auth session. */
export async function createDonationRequest(
  payload: CreateDonationRequestPayload,
  _role?: string,
): Promise<void> {
  void _role;
  await apiFetch<unknown>(`/donation-requests`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Gets the signed-in user's requests (server uses verified session identity).
 */
export async function getMyDonationRequests(
  _requesterId?: string,
): Promise<DonationRequest[]> {
  void _requesterId;
  const data = await apiFetch<unknown>(
    `/donation-requests/my-requests?limit=100`,
  );
  return Array.isArray(data) ? data : [];
}

export interface MyDonationRequestsResult {
  items: DonationRequest[];
  meta: AdminDonationRequestListMeta;
}

/** Gets the signed-in user's requests with pagination (real API). */
export async function getMyDonationRequestsPaged(
  _requesterId?: string,
  options: { page?: number; limit?: number } = {},
): Promise<MyDonationRequestsResult> {
  void _requesterId;
  const params = new URLSearchParams({
    page: String(options.page ?? 1),
    limit: String(options.limit ?? 10),
  });
  const response = await authorizedFetch(`/donation-requests/my-requests?${params.toString()}`);
  const body = (await response.json().catch(() => null)) as
    | { data?: DonationRequest[]; meta?: AdminDonationRequestListMeta; message?: string; errors?: Record<string, string> }
    | null;
  if (!response.ok) {
    throw new ApiError(body?.message ?? "Failed to load your requests.", body?.errors, response.status);
  }
  return {
    items: Array.isArray(body?.data) ? body.data : [],
    meta: body?.meta ?? { page: 1, limit: options.limit ?? 10, total: 0, totalPages: 0 },
  };
}

/** Gets one donation request by id. */
export async function getDonationRequestById(id: string): Promise<DonationRequest> {
  return apiFetch<DonationRequest>(`/donation-requests/${encodeURIComponent(id)}`);
}

/** Updates one request through PATCH /api/v1/donation-requests/:id. */
export async function updateDonationRequest(
  id: string,
  payload: UpdateDonationRequestPayload,
  _requesterId?: string,
  _role?: string,
): Promise<DonationRequest> {
  void _requesterId;
  void _role;
  return apiFetch<DonationRequest>(
    `/donation-requests/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    },
  );
}

/** Deletes one request through DELETE /api/v1/donation-requests/:id. */
export async function deleteDonationRequest(
  id: string,
  _requesterId?: string,
  _role?: string,
): Promise<void> {
  void _requesterId;
  void _role;
  await apiFetch<unknown>(
    `/donation-requests/${encodeURIComponent(id)}`,
    { method: "DELETE" },
  );
}

/** Optional filters for the public listing. Empty values mean "no filter". */
export interface PublicDonationRequestFilters {
  bloodGroup?: BloodGroup | "";
  district?: string;
  upazila?: string;
}

/** Optional filters for the admin listing. Empty values mean "no filter". */
export interface AdminDonationRequestFilters {
  status: "pending" | "inprogress" | "done" | "canceled" | "";
  bloodGroup: BloodGroup | "";
  district: string;
  upazila: string;
  page?: number;
  limit?: number;
}

/**
 * Gets pending requests for the public page through
 * GET /api/v1/donation-requests?status=pending&...
 * The backend already supports bloodGroup/district/upazila filters
 * (district/upazila are exact matches on the server).
 */
export async function getPublicDonationRequests(
  filters: PublicDonationRequestFilters = {},
): Promise<DonationRequest[]> {
  const params = new URLSearchParams({ status: "pending", limit: "100" });
  if (filters.bloodGroup) {
    params.set("bloodGroup", filters.bloodGroup);
  }
  const district = filters.district?.trim();
  if (district) {
    params.set("district", district);
  }
  const upazila = filters.upazila?.trim();
  if (upazila) {
    params.set("upazila", upazila);
  }

  const data = await apiFetch<unknown>(`/donation-requests?${params.toString()}`);
  return Array.isArray(data) ? data : [];
}

/** Pagination metadata returned by the admin donation-requests list API. */
export interface AdminDonationRequestListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Full result returned by the admin donation-requests list API. */
export interface AdminDonationRequestListResult {
  items: DonationRequest[];
  meta: AdminDonationRequestListMeta;
}

/**
 * Gets all donation requests with optional filters and pagination.
 * Admins and volunteers can view all requests regardless of requester; filters
 * include status, bloodGroup, district, upazila, page, limit. Uses a raw
 * fetch (same pattern as getMyDonationRequestsPaged) so the pagination meta
 * returned by the API is preserved alongside the items.
 */
export async function getAllDonationRequests(
  filters: AdminDonationRequestFilters = {
    status: "",
    bloodGroup: "",
    district: "",
    upazila: "",
    page: 1,
    limit: 10,
  },
): Promise<AdminDonationRequestListResult> {
  const params = new URLSearchParams({ limit: String(filters.limit ?? 10) });
  if (filters.status) {
    params.set("status", filters.status);
  }
  if (filters.bloodGroup) {
    params.set("bloodGroup", filters.bloodGroup);
  }
  const district = filters.district?.trim();
  if (district) {
    params.set("district", district);
  }
  const upazila = filters.upazila?.trim();
  if (upazila) {
    params.set("upazila", upazila);
  }
  const page = filters.page ?? 1;
  params.set("page", String(page));

  const response = await authorizedFetch(`/donation-requests?${params.toString()}`);
  const body = (await response.json().catch(() => null)) as
    | { data?: DonationRequest[]; meta?: AdminDonationRequestListMeta; message?: string }
    | null;
  if (!response.ok) {
    throw new ApiError(body?.message ?? "Failed to load donation requests.");
  }
  return {
    items: Array.isArray(body?.data) ? body.data : [],
    meta: body?.meta ?? {
      page,
      limit: filters.limit ?? 10,
      total: 0,
      totalPages: 0,
    },
  };
}

/** One active donor as returned by the public donor search (safe fields only). */
export interface Donor {
  id: string;
  name: string;
  bloodGroup: BloodGroup;
  district: string;
  upazila: string;
}

/** Real counts from the public API (used on the homepage stats section). */
export interface PublicStats {
  pendingRequests: number;
  activeDonors: number;
}

/**
 * Fetches real totals from existing public endpoints.
 * Returns null when the API is unreachable so the UI can show a safe fallback.
 */
export async function getPublicStats(): Promise<PublicStats | null> {
  try {
    const [reqRes, donorRes] = await Promise.all([
      fetch(`${API_BASE_URL}/donation-requests?status=pending&limit=1&page=1`),
      fetch(`${API_BASE_URL}/donors?limit=1&page=1`),
    ]);

    const reqBody = (await reqRes.json().catch(() => null)) as
      | { meta?: { total?: number } }
      | null;
    const donorBody = (await donorRes.json().catch(() => null)) as
      | { meta?: { total?: number } }
      | null;

    if (!reqRes.ok || !donorRes.ok) return null;

    return {
      pendingRequests:
        typeof reqBody?.meta?.total === "number" ? reqBody.meta.total : 0,
      activeDonors:
        typeof donorBody?.meta?.total === "number" ? donorBody.meta.total : 0,
    };
  } catch {
    return null;
  }
}

/** Platform-wide statistics for the Admin/Volunteer dashboards. */
export interface DashboardStats {
  activeDonors: number;
  totalRequests: number;
  pendingRequests: number;
  inProgressRequests: number;
  completedRequests: number;
}

/**
 * Reads one list endpoint's pagination total (`meta.total`) without fetching
 * the items themselves — the real database count behind the list.
 */
async function fetchListTotal(
  path: string,
  params: Record<string, string> = {},
): Promise<number> {
  const search = new URLSearchParams({ limit: "1", page: "1", ...params });
  const response = await authorizedFetch(`${path}?${search.toString()}`);
  const body = (await response.json().catch(() => null)) as
    | { meta?: { total?: number }; message?: string }
    | null;
  if (!response.ok) {
    throw new ApiError(body?.message ?? "Failed to load dashboard statistics.");
  }
  return typeof body?.meta?.total === "number" ? body.meta.total : 0;
}

/**
 * Real platform statistics composed entirely from existing endpoints
 * (donors list + donation-requests list with status filters). No backend
 * changes, no hardcoded numbers — every value is a live database count.
 */
export async function getDashboardStats(): Promise<DashboardStats> {
  const [activeDonors, totalRequests, pendingRequests, inProgressRequests, completedRequests] =
    await Promise.all([
      fetchListTotal("/donors"),
      fetchListTotal("/donation-requests"),
      fetchListTotal("/donation-requests", { status: "pending" }),
      fetchListTotal("/donation-requests", { status: "inprogress" }),
      fetchListTotal("/donation-requests", { status: "done" }),
    ]);
  return {
    activeDonors,
    totalRequests,
    pendingRequests,
    inProgressRequests,
    completedRequests,
  };
}

/** Optional filters for donor search. Empty values mean "no filter". */
export interface PublicDonorFilters {
  bloodGroup?: BloodGroup | "";
  district?: string;
  upazila?: string;
}
/**
 * Gets active donors through GET /api/v1/donors?bloodGroup=&district=&upazila=
 * The API returns only public fields (name, bloodGroup, district, upazila)
 * and only donors with status "active" — no email or account data.
 */
export async function getPublicDonors(
  filters: PublicDonorFilters = {},
): Promise<Donor[]> {
  const params = new URLSearchParams({ limit: "100" });
  if (filters.bloodGroup) {
    params.set("bloodGroup", filters.bloodGroup);
  }
  const district = filters.district?.trim();
  if (district) {
    params.set("district", district);
  }
  const upazila = filters.upazila?.trim();
  if (upazila) {
    params.set("upazila", upazila);
  }

  const data = await apiFetch<unknown>(`/donors?${params.toString()}`);
  return Array.isArray(data) ? data : [];
}

/**
 * Updates the authenticated user's own profile fields (server verifies session).
 * PATCH /api/v1/profile
 * Fields: name, bloodGroup, district, upazila, image (email/role/status are read-only).
 */
export async function updateProfile(
  payload: { name?: string; bloodGroup?: string; district?: string; upazila?: string; image?: string },
): Promise<void> {
  await apiFetch<unknown>("/profile", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

/** One chatbot conversation turn (same shape the backend validates). */
export interface ChatbotMessage {
  role: "user" | "assistant";
  content: string;
}

/** Signed-in role hint sent so the assistant can tailor guidance. */
export type ChatbotRole = "donor" | "volunteer" | "admin";

/** Where the answer came from — lets the UI distinguish verified FAQ vs AI. */
export type ChatbotSource = "faq" | "ai" | "fallback";

export interface ChatbotAnswer {
  answer: string;
  source: ChatbotSource;
  /** FAQ category when source is "faq". */
  category?: string;
  /** Match confidence (0–1) when source is "faq". */
  confidence?: number;
  /** Follow-up questions the user can tap to ask next. */
  suggestions?: string[];
}

/**
 * Asks the blood donation chatbot a question.
 * POST /api/v1/chatbot — FAQ knowledge base first, AI second,
 * helpful fallback when the AI is unavailable.
 */
export async function askChatbot(
  message: string,
  history: ChatbotMessage[] = [],
  role?: ChatbotRole,
): Promise<ChatbotAnswer> {
  return apiFetch<ChatbotAnswer>("/chatbot", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(
      role ? { message, history, role } : { message, history },
    ),
  });
}

export type StatsPeriod = "daily" | "weekly" | "monthly";

export interface DonationRequestStatsData {
  period: StatsPeriod;
  total: number;
  byStatus: { pending: number; inprogress: number; done: number; canceled: number };
  series: Array<{ label: string; total: number; pending: number; inprogress: number; done: number; canceled: number }>;
}

export interface PaymentStatsData {
  period: StatsPeriod;
  totalPaidAmount: number;
  totalPaidCount: number;
  series: Array<{ label: string; amount: number; count: number }>;
}

export async function getDonationRequestStats(period: StatsPeriod): Promise<DonationRequestStatsData> {
  return apiFetch<DonationRequestStatsData>(`/donation-requests/stats?period=${encodeURIComponent(period)}`);
}

export async function getPaymentStats(period: StatsPeriod): Promise<PaymentStatsData> {
  return apiFetch<PaymentStatsData>(`/payment/stats?period=${encodeURIComponent(period)}`);
}
