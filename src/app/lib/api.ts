import { authClient } from "./auth-client";

const API_URL = process.env.NEXT_PUBLIC_API_URL!;

export async function authHeaders(
  endpoint: string,
  options: RequestInit = {}
) {
  const { data, error } = await authClient.token();

  if (error || !data?.token) {
    throw new Error("Authentication required. Please log in.");
  }

  return fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${data.token}`,
      "Content-Type": "application/json",
    },
  });
}