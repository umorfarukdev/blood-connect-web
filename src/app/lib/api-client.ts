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
  // Pre-JWT: identity comes from the Better Auth session on the client.
  // After JWT is added, the API must take this from the verified token instead.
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

interface ApiResponseBody {
  success?: boolean;
  message?: string;
  errors?: Record<string, string>;
}

/** Error thrown by the API client, carrying server field errors when present. */
export class ApiError extends Error {
  fieldErrors?: Record<string, string>;

  constructor(message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.name = "ApiError";
    this.fieldErrors = fieldErrors;
  }
}

/** Creates a donation request through POST /api/v1/donation-requests. */
export async function createDonationRequest(
  payload: CreateDonationRequestPayload,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/donation-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new ApiError(
      "Could not reach the server. Please make sure the API is running, then try again.",
    );
  }

  const body = (await response.json().catch(() => null)) as ApiResponseBody | null;

  if (!response.ok) {
    throw new ApiError(
      body?.message ?? "Failed to create the donation request. Please try again.",
      body?.errors,
    );
  }
}
