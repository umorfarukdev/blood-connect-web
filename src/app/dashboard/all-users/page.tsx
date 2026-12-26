"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient, useSession } from "@/app/lib/auth-client";
import { authorizedFetch } from "@/app/lib/api-client";

// Official Better Auth Admin Plugin (authClient.admin.*) — no custom
// user-management endpoint and no duplicate user model. The plugin enforces
// admin-only access on the SERVER for every call below; the client-side
// role check in this page is only a UX guard (hide the page from
// non-admins), never the real security boundary.
const PAGE_SIZE = 10;

// Every role that exists in this project. The per-row role dropdown always
// offers all three; "donor" is the public registration default.
const roleOptions = ["donor", "volunteer", "admin"] as const;
type ManagedRole = (typeof roleOptions)[number];
type RoleFilter = ManagedRole | "";
type BannedFilter = "true" | "false" | "";
type SearchField = "email" | "name";

// Sensitive actions waiting for the admin's confirmation in the dialog.
type PendingAction =
  | { kind: "block"; user: AdminUserRow }
  | { kind: "unblock"; user: AdminUserRow }
  | { kind: "role"; user: AdminUserRow; newRole: ManagedRole };

// Shared Tailwind classes so every input looks the same (same as other pages)
const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-200";

// Only the fields this page displays are read from each user. Password hashes,
// session tokens and other account secrets are never requested or shown.
interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role?: string | null;
  banned?: boolean | null;
  banReason?: string | null;
  bloodGroup?: string | null;
  district?: string | null;
  upazila?: string | null;
  status?: string | null;
}

interface AppliedFilters {
  searchValue: string;
  searchField: SearchField;
  role: RoleFilter;
  banned: BannedFilter;
  page: number;
}

const initialFilters: AppliedFilters = {
  searchValue: "",
  searchField: "email",
  role: "",
  banned: "",
  page: 1,
};

/**
 * The Admin Plugin client types listUsers users as UserWithRole (name, email,
 * role, banned fields), which does not include this project's custom profile
 * fields — even though the API returns them at runtime. Read those fields
 * with a checked narrowing instead of an unchecked cast.
 */
function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

function readOptionalString(
  source: Record<string, unknown>,
  key: string,
): string | null {
  const value = source[key];
  return typeof value === "string" ? value : null;
}

// Show "Not provided" when an optional profile field is empty
function showValue(value: string | null | undefined): string {
  return value?.trim() ? value : "Not provided";
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function UserAvatar({ name, image }: { name: string; image?: string | null }) {
  const initial = (name.trim().charAt(0) || "U").toUpperCase();
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-red-100 text-sm font-semibold text-red-700 dark:bg-red-950 dark:text-red-200">
      {image?.trim() ? (
        <Image
          src={image}
          alt={`${name}'s avatar`}
          width={36}
          height={36}
          unoptimized
          className="h-full w-full object-cover"
        />
      ) : (
        initial
      )}
    </div>
  );
}

/**
 * The user's current role as shown in the dropdown. A missing or legacy
 * value (e.g. users created before roles existed) falls back to "donor",
 * the registration default.
 */
function normalizedRole(user: AdminUserRow): ManagedRole {
  const current = user.role?.trim().toLowerCase().split(",")[0];
  return current === "admin" || current === "volunteer" ? current : "donor";
}

/** Confirming is required before promoting to admin or demoting an admin. */
function needsRoleConfirmation(current: ManagedRole, next: ManagedRole): boolean {
  return next === "admin" || current === "admin";
}

/** Turn an Admin Plugin error into a safe, friendly message (never raw stacks). */
function actionErrorMessage(
  error: { status?: number; message?: string; code?: string } | null | undefined,
  fallback: string,
): string {
  if (error?.code === "YOU_CANNOT_BAN_YOURSELF") {
    return "You cannot block your own account.";
  }
  if (error?.code === "YOU_CANNOT_CHANGE_YOUR_OWN_ROLE") {
    return "You cannot change your own role.";
  }
  if (error?.code === "LAST_ACTIVE_ADMIN") {
    return (
      error.message ??
      "Cannot block or demote the last active administrator. Promote another user to admin first."
    );
  }
  if (error?.status === 403) {
    return "You do not have permission to do that. Only administrators can manage users.";
  }
  if (error?.status === 401) {
    return "Your session has expired. Please sign in again.";
  }
  return error?.message || fallback;
}

/**
 * Account status shown to admins: the Admin Plugin `banned` flag wins,
 * then the project's own active/blocked `status` field, otherwise Active.
 */
function accountStatus(user: AdminUserRow): { label: string; className: string } {
  if (user.banned === true) {
    return {
      label: "Blocked",
      className: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
    };
  }
  if (user.status?.trim().toLowerCase() === "blocked") {
    return {
      label: "Blocked",
      className: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
    };
  }
  return {
    label: "Active",
    className: "bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300",
  };
}

export default function AdminUsersPage() {
  const router = useRouter();

  // Reuse the existing Better Auth session — no new auth system
  const { data: session, isPending } = useSession();
  const currentUser = session?.user;

  // UX guard only: the Admin Plugin re-checks the admin role on the server
  // for every listUsers call, so a tampered client still gets 403.
  const currentRoles = String(currentUser?.role ?? "")
    .split(",")
    .map((role) => role.trim().toLowerCase());
  const isAdmin = currentRoles.includes("admin");

  // Draft filter values (what the admin is typing/selecting)
  const [draftSearch, setDraftSearch] = useState("");
  const [draftSearchField, setDraftSearchField] = useState<SearchField>("email");
  const [draftRole, setDraftRole] = useState<RoleFilter>("");
  const [draftBanned, setDraftBanned] = useState<BannedFilter>("");

  // Applied filters (what the list is actually showing)
  const [applied, setApplied] = useState<AppliedFilters>(initialFilters);

  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Admin actions: re-fetch the current page after a change, track the row
  // being acted on, show success/error feedback, and hold the confirmation
  // dialog (with its optional ban reason) in state.
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "success" | "error"; message: string } | null>(
    null,
  );
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [banReasonInput, setBanReasonInput] = useState("");

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasActiveFilters = Boolean(
    applied.searchValue || applied.role || applied.banned !== "",
  );

  // Guests go to Login (same pattern as the Donor Dashboard)
  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  // Load users through the official Admin Plugin endpoint whenever the
  // applied filters or page change. Non-admins never trigger this call.
  useEffect(() => {
    if (!isAdmin) {
      return;
    }
    let cancelled = false;

    (async () => {
      try {
        const { data, error } = await authClient.admin.listUsers({
          query: {
            limit: PAGE_SIZE,
            offset: (applied.page - 1) * PAGE_SIZE,
            ...(applied.searchValue.trim()
              ? {
                  searchValue: applied.searchValue.trim(),
                  searchField: applied.searchField,
                  searchOperator: "contains" as const,
                }
              : {}),
            // The official listUsers API accepts ONE filterField per request.
            // Role filtering takes precedence when both filters are chosen;
            // search above still applies on top of either filter.
            ...(applied.role
              ? {
                  filterField: "role",
                  filterValue: applied.role,
                  filterOperator: "eq" as const,
                }
              : applied.banned !== ""
                ? {
                    filterField: "banned",
                    filterValue: applied.banned === "true",
                    filterOperator: "eq" as const,
                  }
                : {}),
          },
        });

        if (cancelled) return;

        if (error) {
          setUsers([]);
          setTotal(0);
          setLoadError(
            error.status === 403
              ? "Access denied. Only administrators can view the user list."
              : error.message || "Failed to load users. Please try again.",
          );
          return;
        }

        const rows: AdminUserRow[] = (data?.users ?? []).map((user) => {
          const extra = asRecord(user);
          return {
            id: user.id,
            name: user.name,
            email: user.email,
            image: readOptionalString(extra, "image") ?? (typeof user.image === "string" ? user.image : null),
            role: user.role,
            banned: user.banned,
            banReason: user.banReason,
            bloodGroup: readOptionalString(extra, "bloodGroup"),
            district: readOptionalString(extra, "district"),
            upazila: readOptionalString(extra, "upazila"),
            status: readOptionalString(extra, "status"),
          };
        });
        setUsers(rows);
        setTotal(data?.total ?? 0);
        setLoadError("");
      } catch {
        if (!cancelled) {
          setUsers([]);
          setTotal(0);
          setLoadError(
            "Could not reach the server. Please make sure the web app is running, then try again.",
          );
        }
      } finally {
        if (!cancelled) setIsLoadingList(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [applied, isAdmin, refreshKey]);

  // Close the confirmation dialog with the Escape key (unless an action runs)
  useEffect(() => {
    if (!pendingAction) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busyUserId) setPendingAction(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [pendingAction, busyUserId]);

  /** Search button: apply the draft values, back to page 1. */
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoadingList(true);
    setApplied({
      searchValue: draftSearch.trim(),
      searchField: draftSearchField,
      role: draftRole,
      banned: draftBanned,
      page: 1,
    });
  }

  /** Reset button: clear every filter and show all users from page 1. */
  function handleReset() {
    setDraftSearch("");
    setDraftSearchField("email");
    setDraftRole("");
    setDraftBanned("");
    setIsLoadingList(true);
    setApplied(initialFilters);
  }

  /** Error state button: reload with the same applied filters. */
  function handleRetry() {
    setIsLoadingList(true);
    setLoadError("");
    setApplied((prev) => ({ ...prev }));
  }

  /** Pagination: keep the same filters, move to the given page. */
  function handlePageChange(nextPage: number) {
    setIsLoadingList(true);
    setApplied((prev) => ({ ...prev, page: nextPage }));
  }

  // --- Admin actions (official Better Auth Admin Plugin APIs) ---
  // Admin-only enforcement happens on the server for every call; these
  // handlers only drive the UI (optimistic role change, dialogs, feedback).

  /** Change a role now, or open the confirmation dialog when required. */
  function requestRoleChange(user: AdminUserRow, newRole: ManagedRole) {
    if (busyUserId || newRole === normalizedRole(user)) return;
    setFeedback(null);
    if (needsRoleConfirmation(normalizedRole(user), newRole)) {
      setPendingAction({ kind: "role", user, newRole });
      return;
    }
    void executeRoleChange(user, newRole);
  }

  /** setRole with an optimistic update; restores the previous role on error. */
  async function executeRoleChange(user: AdminUserRow, newRole: ManagedRole) {
    const previousUsers = users;
    setUsers((current) =>
      current.map((row) => (row.id === user.id ? { ...row, role: newRole } : row)),
    );
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      const { error } = await authClient.admin.setRole({ userId: user.id, role: newRole });
      if (error) {
        setUsers(previousUsers);
        setFeedback({
          kind: "error",
          message: actionErrorMessage(
            error,
            `Failed to change ${user.name}'s role. The previous role was restored.`,
          ),
        });
        return;
      }
      setFeedback({ kind: "success", message: `${user.name}'s role is now ${capitalize(newRole)}.` });
      setRefreshKey((key) => key + 1);
    } catch {
      setUsers(previousUsers);
      setFeedback({
        kind: "error",
        message:
          "Could not reach the server. The previous role was restored — please try again.",
      });
    } finally {
      setBusyUserId(null);
    }
  }

  /** Block via app API (keeps login allowed; read-only enforced by backend). */
  async function executeBlock(user: AdminUserRow, reason: string) {
    void reason; // app-level block uses DB status; no Better Auth ban (login must remain allowed)
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      const res = await authorizedFetch(`/users/${encodeURIComponent(user.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "blocked" }),
      });
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        setFeedback({ kind: "error", message: body?.message || `Failed to block ${user.name}. Please try again.` });
        return;
      }
      setUsers((current) =>
        current.map((row) =>
          row.id === user.id ? { ...row, banned: false, status: "blocked", banReason: null } : row,
        ),
      );
      setFeedback({ kind: "success", message: `${user.name} has been blocked.` });
      setRefreshKey((key) => key + 1);
    } catch {
      setFeedback({ kind: "error", message: "Could not reach the server. Please make sure the web app is running, then try again." });
    } finally {
      setBusyUserId(null);
    }
  }

  /** Unblock via app API (restores normal role-based permissions). */
  async function executeUnblock(user: AdminUserRow) {
    setBusyUserId(user.id);
    setFeedback(null);
    try {
      const res = await authorizedFetch(`/users/${encodeURIComponent(user.id)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "active" }),
      });
      const body = (await res.json().catch(() => null)) as { message?: string } | null;
      if (!res.ok) {
        setFeedback({ kind: "error", message: body?.message || `Failed to unblock ${user.name}. Please try again.` });
        return;
      }
      setUsers((current) =>
        current.map((row) =>
          row.id === user.id ? { ...row, banned: false, status: "active", banReason: null } : row,
        ),
      );
      setFeedback({ kind: "success", message: `${user.name} has been unblocked.` });
      setRefreshKey((key) => key + 1);
    } catch {
      setFeedback({ kind: "error", message: "Could not reach the server. Please make sure the web app is running, then try again." });
    } finally {
      setBusyUserId(null);
    }
  }

  function openBlockDialog(user: AdminUserRow) {
    if (busyUserId) return;
    setFeedback(null);
    setBanReasonInput("");
    setPendingAction({ kind: "block", user });
  }

  function openUnblockDialog(user: AdminUserRow) {
    if (busyUserId) return;
    setFeedback(null);
    setPendingAction({ kind: "unblock", user });
  }

  /** Confirm button in the dialog: run the pending official API call. */
  function confirmPendingAction() {
    if (!pendingAction || busyUserId) return;
    const action = pendingAction;
    setPendingAction(null);
    if (action.kind === "block") {
      void executeBlock(action.user, banReasonInput);
    } else if (action.kind === "unblock") {
      void executeUnblock(action.user);
    } else {
      void executeRoleChange(action.user, action.newRole);
    }
  }

  // --- Per-row controls reused by the desktop table and the mobile cards ---

  const controlSelectClass =
    "w-full min-w-32 rounded-lg border border-zinc-300 bg-white px-2.5 py-2 text-sm text-zinc-900 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";

  function renderRoleSelect(user: AdminUserRow) {
    const isSelf = user.id === currentUser?.id;
    return (
      <>
        <select
          aria-label={`Role for ${user.name}`}
          value={normalizedRole(user)}
          disabled={isSelf || busyUserId !== null}
          title={isSelf ? "You cannot change your own role" : undefined}
          onChange={(event) => requestRoleChange(user, event.target.value as ManagedRole)}
          className={controlSelectClass}
        >
          {roleOptions.map((role) => (
            <option key={role} value={role}>
              {capitalize(role)}
            </option>
          ))}
        </select>
        {isSelf && <p className="mt-1 text-xs text-zinc-400">Your account</p>}
      </>
    );
  }

  function renderBlockToggle(user: AdminUserRow) {
    const isSelf = user.id === currentUser?.id;
    const isBlocked = user.banned === true || user.status?.trim().toLowerCase() === "blocked";
    const isWorking = busyUserId === user.id;
    return (
      <button
        type="button"
        disabled={isSelf || busyUserId !== null}
        title={isSelf ? "You cannot block your own account" : undefined}
        onClick={() => (isBlocked ? openUnblockDialog(user) : openBlockDialog(user))}
        className={
          isBlocked
            ? "w-full rounded-lg border border-green-600 px-4 py-2 text-sm font-semibold whitespace-nowrap text-green-700 transition hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-60 md:w-auto dark:text-green-300 dark:hover:bg-green-950"
            : "w-full rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60 md:w-auto"
        }
      >
        {isWorking ? "Working..." : isBlocked ? "Unblock" : "Block"}
      </button>
    );
  }

  // While the session is loading (or redirecting a guest), show a placeholder
  if (isPending || !currentUser) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
        <span className="h-12 w-12 animate-pulse rounded-full bg-red-100" aria-hidden="true" />
        <p className="text-sm text-zinc-500">Loading...</p>
      </main>
    );
  }

  // Logged in but not an admin: show Access Denied instead of the user list.
  // (The server would reject listUsers anyway — this is only the friendly UI.)
  if (!isAdmin) {
    return (
      <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
            <h1 className="text-xl font-bold text-zinc-900 dark:text-white">Access Denied</h1>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              This page is only for administrators. If you believe you should have
              access, please contact an administrator.
            </p>
            <Link
              href="/dashboard"
              className="mt-5 inline-block rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950 mt-16">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
            User Management
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {isLoadingList
              ? "Loading users..."
              : `${total} registered user${total === 1 ? "" : "s"} in total.`}{" "}
            <Link href="/dashboard" className="font-semibold text-red-600 hover:underline">
              ← Back to Dashboard
            </Link>
          </p>
        </div>

        {/* Success / error feedback for role and block/unblock actions */}
        {feedback && (
          <p
            role={feedback.kind === "error" ? "alert" : "status"}
            className={
              feedback.kind === "error"
                ? "mt-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
                : "mt-4 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300"
            }
          >
            {feedback.message}
          </p>
        )}

        {/* Filters */}
        <form
          onSubmit={handleSearch}
          className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label htmlFor="searchValue" className={labelClass}>
                Search
              </label>
              <input
                id="searchValue"
                type="text"
                value={draftSearch}
                disabled={isLoadingList}
                onChange={(event) => setDraftSearch(event.target.value)}
                placeholder={
                  draftSearchField === "name" ? "Search by name..." : "Search by email..."
                }
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="searchField" className={labelClass}>
                Search By
              </label>
              <select
                id="searchField"
                value={draftSearchField}
                disabled={isLoadingList}
                onChange={(event) => setDraftSearchField(event.target.value as SearchField)}
                className={inputClass}
              >
                <option value="email">Email</option>
                <option value="name">Name</option>
              </select>
            </div>

            <div>
              <label htmlFor="roleFilter" className={labelClass}>
                Role
              </label>
              <select
                id="roleFilter"
                value={draftRole}
                disabled={isLoadingList}
                onChange={(event) => setDraftRole(event.target.value as RoleFilter)}
                className={inputClass}
              >
                <option value="">All roles</option>
                {roleOptions.map((role) => (
                  <option key={role} value={role}>
                    {capitalize(role)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bannedFilter" className={labelClass}>
                Blocked Status
              </label>
              <select
                id="bannedFilter"
                value={draftBanned}
                disabled={isLoadingList}
                onChange={(event) => setDraftBanned(event.target.value as BannedFilter)}
                className={inputClass}
              >
                <option value="">All users</option>
                <option value="false">Not blocked</option>
                <option value="true">Blocked</option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isLoadingList}
              className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingList ? "Searching..." : "Search"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={isLoadingList}
              className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200"
            >
              Reset Filters
            </button>
          </div>
        </form>

        {!isLoadingList && !loadError && (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            Page {applied.page} of {totalPages}
            {hasActiveFilters ? " · filtered results" : ""}
          </p>
        )}

        {/* Loading skeleton */}
        {isLoadingList ? (
          <div className="mt-6 space-y-3" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-16 animate-pulse rounded-2xl bg-white dark:bg-zinc-900"
              />
            ))}
          </div>
        ) : loadError ? (
          /* Error state */
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {loadError}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        ) : users.length === 0 ? (
          /* Empty state */
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center sm:p-12 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-lg font-semibold text-zinc-900 dark:text-white">
              {hasActiveFilters ? "No users match your filters" : "No users found"}
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              {hasActiveFilters
                ? "Try a different search, role, or blocked status — or reset the filters to see every user."
                : "There are no registered users to show yet."}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleReset}
                className="mt-5 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="mt-6 hidden overflow-x-auto rounded-2xl border border-zinc-200 bg-white shadow-sm md:block dark:border-zinc-800 dark:bg-zinc-900">
              <table className="min-w-[980px] w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 bg-zinc-50 text-zinc-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                    <th scope="col" className="px-5 py-3.5 font-semibold">Name</th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">Email</th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">Role</th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">Blood Group</th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">District</th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">Upazila</th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">Account Status</th>
                    <th scope="col" className="px-5 py-3.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {users.map((user) => {
                    const status = accountStatus(user);
                    return (
                      <tr key={user.id}>
                        <td className="px-5 py-3.5 font-medium text-zinc-900 dark:text-zinc-50">
                          <div className="flex items-center gap-3">
                            <UserAvatar name={user.name} image={user.image} />
                            <span className="max-w-[10rem] truncate">{user.name}</span>
                          </div>
                        </td>
                        <td className="max-w-56 break-all px-5 py-3.5 text-zinc-600 dark:text-zinc-300">
                          {user.email}
                        </td>
                        <td className="px-5 py-3.5">{renderRoleSelect(user)}</td>
                        <td className="px-5 py-3.5 text-zinc-600 dark:text-zinc-300">
                          {showValue(user.bloodGroup)}
                        </td>
                        <td className="px-5 py-3.5 text-zinc-600 dark:text-zinc-300">
                          {showValue(user.district)}
                        </td>
                        <td className="px-5 py-3.5 text-zinc-600 dark:text-zinc-300">
                          {showValue(user.upazila)}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}
                          >
                            {status.label}
                          </span>
                          {user.banned === true && user.banReason?.trim() && (
                            <p className="mt-1 max-w-48 text-xs text-zinc-400">
                              Reason: {user.banReason}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5">{renderBlockToggle(user)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="mt-6 space-y-4 md:hidden">
              {users.map((user) => {
                const status = accountStatus(user);
                return (
                  <article
                    key={user.id}
                    className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <UserAvatar name={user.name} image={user.image} />
                        <h2 className="min-w-0 truncate text-base font-bold text-zinc-900 dark:text-white">
                          {user.name}
                        </h2>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}
                      >
                        {status.label}
                      </span>
                    </div>
                    <dl className="mt-3 space-y-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                      <div className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold text-zinc-800 dark:text-zinc-100">Email:</dt>
                        <dd className="min-w-0 break-all">{user.email}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold text-zinc-800 dark:text-zinc-100">Role:</dt>
                        <dd className="mt-1.5 max-w-48">{renderRoleSelect(user)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold text-zinc-800 dark:text-zinc-100">Blood Group:</dt>
                        <dd>{showValue(user.bloodGroup)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold text-zinc-800 dark:text-zinc-100">District:</dt>
                        <dd>{showValue(user.district)}</dd>
                      </div>
                      <div className="flex flex-wrap gap-x-2">
                        <dt className="font-semibold text-zinc-800 dark:text-zinc-100">Upazila:</dt>
                        <dd>{showValue(user.upazila)}</dd>
                      </div>
                      {user.banned === true && user.banReason?.trim() && (
                        <div className="flex flex-wrap gap-x-2">
                          <dt className="font-semibold text-zinc-800 dark:text-zinc-100">Block Reason:</dt>
                          <dd>{user.banReason}</dd>
                        </div>
                      )}
                    </dl>
                    <div className="mt-4">{renderBlockToggle(user)}</div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {/* Pagination (limit/offset/total come from the Admin Plugin) */}
        {!isLoadingList && !loadError && total > 0 && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Showing {(applied.page - 1) * PAGE_SIZE + (users.length > 0 ? 1 : 0)}–
              {(applied.page - 1) * PAGE_SIZE + users.length} of {total} users
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(applied.page - 1)}
                disabled={applied.page <= 1}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                Previous
              </button>
              <span className="text-sm text-zinc-500 dark:text-zinc-400">
                Page {applied.page} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => handlePageChange(applied.page + 1)}
                disabled={applied.page >= totalPages}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* Confirmation dialog for sensitive actions (same modal pattern as other pages) */}
        {pendingAction && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
            onClick={() => {
              if (!busyUserId) setPendingAction(null);
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="user-action-dialog-title"
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-zinc-900"
              onClick={(event) => event.stopPropagation()}
            >
              <h2
                id="user-action-dialog-title"
                className="text-lg font-bold text-zinc-900 dark:text-white"
              >
                {pendingAction.kind === "block"
                  ? "Block user"
                  : pendingAction.kind === "unblock"
                    ? "Unblock user"
                    : "Change user role"}
              </h2>

              {pendingAction.kind === "block" && (
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
                  Block <strong>{pendingAction.user.name}</strong> ({pendingAction.user.email})?
                  They will not be able to sign in, and their current sessions will end.
                </p>
              )}
              {pendingAction.kind === "unblock" && (
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
                  Unblock <strong>{pendingAction.user.name}</strong> ({pendingAction.user.email})?
                  They will be able to sign in again.
                </p>
              )}
              {pendingAction.kind === "role" && (
                <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
                  Change <strong>{pendingAction.user.name}</strong>&apos;s role from{" "}
                  {capitalize(normalizedRole(pendingAction.user))} to{" "}
                  <strong>{capitalize(pendingAction.newRole)}</strong>?
                  {pendingAction.newRole === "admin" &&
                    " Administrators can manage all users, so only confirm if this is intended."}
                  {normalizedRole(pendingAction.user) === "admin" &&
                    pendingAction.newRole !== "admin" &&
                    " This user will lose administrator access."}
                </p>
              )}

              {pendingAction.kind === "block" && (
                <div className="mt-4">
                  <label htmlFor="banReason" className={labelClass}>
                    Block reason <span className="text-zinc-400">(optional)</span>
                  </label>
                  <textarea
                    id="banReason"
                    value={banReasonInput}
                    disabled={busyUserId !== null}
                    onChange={(event) => setBanReasonInput(event.target.value)}
                    placeholder="Why is this user being blocked?"
                    rows={3}
                    autoFocus
                    className={inputClass}
                  />
                </div>
              )}

              <div className="mt-6 flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={busyUserId !== null}
                  onClick={() => setPendingAction(null)}
                  className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyUserId !== null}
                  onClick={confirmPendingAction}
                  className={
                    pendingAction.kind === "unblock"
                      ? "rounded-lg bg-green-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                      : "rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
                  }
                >
                  {busyUserId
                    ? "Working..."
                    : pendingAction.kind === "block"
                      ? "Block user"
                      : pendingAction.kind === "unblock"
                        ? "Unblock user"
                        : "Change role"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
