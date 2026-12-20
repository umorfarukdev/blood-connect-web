"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/app/lib/auth-client";
import { getAllDonationRequests } from "@/app/lib/api-client";
import { useRouter } from "next/navigation";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

function StatusBadge({ status }: { status: string }) {
  const statusMap: Record<string, string> = {
    pending:
      "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
    inprogress: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
    done: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
    canceled: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${statusMap[status]}`}
    >
      {status}
    </span>
  );
}

function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatTime(time: string): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!match) return time;
  const hour24 = Number(match[1]);
  const suffix = hour24 >= 12 ? "PM" : "AM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${match[2]} ${suffix}`;
}

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export default function AdminAllDonationRequestsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user;

  // Role detection
  const role =
    user?.role
      ?.split(",")
      .map((r) => r.trim().toLowerCase())
      .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isAdmin = role === "admin";
  const isVolunteer = role === "volunteer";

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  // Filters state
  const [filters, setFilters] = useState<{
    status: string;
    bloodGroup: string,
    district: string;
    upazila: string;
  }>({
    status: "",
    bloodGroup: "",
    district: "",
    upazila: "",
  });

  // Page control
  const [page, setPage] = useState(1);

  const [list, setList] = useState<Array<{
    _id: string;
    recipientName: string;
    status: string;
    bloodGroup: string;
    upazila: string;
    district: string;
    hospitalName: string;
    fullAddress: string;
    requestDate: string;
    requestTime: string;
    requestMessage: string;
    requesterName: string;
    requesterEmail: string;
  }> | null>(null);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [success, setSuccess] = useState("");

  const [statusUpdateId, setStatusUpdateId] = useState<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;
    let cancelled = false;
    getAllDonationRequests({
      status: "",
      bloodGroup: "",
      district: "",
      upazila: "",
    })
      .then((data: any) => {
        if (!cancelled) {
          setList(data ?? []);
          setLoadError("");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(
            errorMessage(
              err,
              "Failed to load donation requests. Please try again.",
            ),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  async function handleRetry() {
    setIsLoadingList(true);
    setLoadError("");
    try {
      const data: any = await getAllDonationRequests({
        status: "",
        bloodGroup: "",
        district: "",
        upazila: "",
      });
      setList(data ?? []);
    } catch (err) {
      setLoadError(
        errorMessage(
          err,
          "Failed to load donation requests. Please try again.",
        ),
      );
    } finally {
      setIsLoadingList(false);
    }
  }

  async function applyFilters(newFilters: typeof filters) {
    setFilters(newFilters);
    setIsLoadingList(true);
    setLoadError("");
    try {
      const data: any = await getAllDonationRequests({
        ...newFilters,
        page: page,
      } as any );
      setList(data ?? []);
    } catch (err) {
      setLoadError(
        errorMessage(
          err,
          "Failed to load donation requests. Please try again.",
        ),
      );
    } finally {
      setIsLoadingList(false);
    }
  }

  if (isLoadingList) {
    return (
      <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div></div>
            <div className="relative"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() =>
                applyFilters({
                  status: "",
                  bloodGroup: "",
                  district: "",
                  upazila: "",
                })
              }
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-700"
            >
              Clear All
            </button>
            <button
              onClick={() => applyFilters(filters)}
              className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Apply Filters
            </button>
          </div>

          <div className="mt-6">
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center dark-border-zinc-800 dark:bg-zinc-900">
              <p
                role="alert"
                className="text-sm font-medium text-red-600 dark:text-red-400"
              >
                {loadError}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                className="mt-4 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition:hover:bg-red-700"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  if (!list?.length) {
    return (
      <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div></div>
            <div className="relative"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
            <div className="relative mt-2 sm:mt-0"></div>
          </div>

          <div className="mt-4 flex gap-2">
            <button
              onClick={() =>
                applyFilters({
                  status: "",
                  bloodGroup: "",
                  district: "",
                  upazila: "",
                })
              }
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-300 dark:text-zinc-400"
            >
              Clear All
            </button>
            <button
              onClick={() => applyFilters(filters)}
              className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Apply Filters
            </button>
          </div>

          <div className="mt-6">
            <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center dark-border-zinc-800 dark:bg-zinc-900">
              <p className="text-lg font-semibold text-zinc-900 dark:text-white">
                No donation requests found
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
                No donation requests match the selected filters. Try adjusting
                the blood group, district, upazila, or status filters.
              </p>
              <div className="mt-5">
                <button
                  onClick={() =>
                    applyFilters({
                      status: "",
                      bloodGroup: "",
                      district: "",
                      upazila: "",
                    })
                  }
                  className="inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition:hover:bg-red-700"
                >
                  Clear Filters
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  // Build blood group options
  const bloodGroupOptions = bloodGroups.map((group) => (
    <option key={group} value={group}>
      {group}
    </option>
  ));

  // Build request rows - using div-based items instead of article
  const requestItems = list
    ? list.map((req) => (
        <div
          key={req._id}
          className="border rounded-xl p-4 mb-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex items-start justify-between gap-3 mb-3">
            <h2 className="min-w-0 truncate text-base font-bold text-zinc-900 dark:text-white">
              {req.recipientName}
            </h2>
            <StatusBadge status={req.status} />
          </div>

          <div className="text-sm text-zinc-600 dark:text-zinc-300">
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Requester:
              </span>{" "}
              {req.requesterName} ({req.requesterEmail})
            </p>
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Recipient:
              </span>{" "}
              {req.recipientName}
            </p>
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Blood Group:
              </span>{" "}
              {req.bloodGroup}
            </p>
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Location:
              </span>{" "}
              {req.upazila}, {req.district}
            </p>
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Hospital:
              </span>{" "}
              {req.hospitalName}
            </p>
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Full Address:
              </span>{" "}
              {req.fullAddress}
            </p>
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Date & Time:
              </span>{" "}
              {formatDate(req.requestDate)} at {formatTime(req.requestTime)}
            </p>
            <p>
              <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                Message:
              </span>{" "}
              {req.requestMessage.trim() || "No message provided."}
            </p>
          </div>

          <div className="mt-3 flex gap-2">
            <span className="text-sm text-zinc-500">
              Status update not available for your role
            </span>

            <button
              type="button"
              onClick={() => {
                window.location.href = `/dashboard/donation-requests/${req._id}`;
              }}
            >
              View
            </button>
          </div>
        </div>
      ))
    : [];

  return (
    <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
              All Donation Requests
            </h1>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              View all donation requests across the system
            </p>
          </div>

          <div className="relative">
            <select
              value={filters.status}
              onChange={(e) => {
                setFilters({
                  ...filters,
                  status: e.target.value as "" | "pending" | "inprogress" | "done" | "canceled",
                });
              }}
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="inprogress">In Progress</option>
              <option value="done">Done</option>
              <option value="canceled">Canceled</option>
            </select>
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">
              →
            </span>
          </div>

          <div className="relative mt-2 sm:mt-0">
            <select
              value={filters.bloodGroup}
              onChange={(e) => {
                setFilters({ ...filters, bloodGroup: e.target.value });
              }}
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            >
              <option value="">All Blood Groups</option>
              {bloodGroupOptions}
            </select>
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">
              →
            </span>
          </div>

          <div className="relative mt-2 sm:mt-0">
            <input
              value={filters.district}
              onChange={(e) => {
                setFilters({ ...filters, district: e.target.value });
              }}
              placeholder="District"
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">
              →
            </span>
          </div>

          <div className="relative mt-2 sm:mt-0">
            <input
              value={filters.upazila}
              onChange={(e) => {
                setFilters({ ...filters, upazila: e.target.value });
              }}
              placeholder="Upazila"
              className="block w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:bg-zinc-800 dark:text-zinc-50 dark:border-zinc-700 placeholder:text-zinc-400"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 text-xs">
              →
            </span>
          </div>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={() =>
              applyFilters({
                status: "",
                bloodGroup: "",
                district: "",
                upazila: "",
              })
            }
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 transition:hover:bg-zinc-50 dark:border-zinc-300 dark:text-zinc-700 dark:text-zinc-700"
          >
            Clear All
          </button>
          <button
            onClick={() => applyFilters(filters)}
            className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition:hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Apply Filters
          </button>
        </div>

        <div className="mt-6">{requestItems}</div>
      </div>
    </main>
  );
}
