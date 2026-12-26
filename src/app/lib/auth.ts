import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware, getAuthoritativeSessionFromCtx } from "better-auth/api";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { admin, jwt } from "better-auth/plugins";
import { ac, adminPluginRoles } from "./admin-access";

const client = new MongoClient(process.env.MONGODB_URI as string);
const db = client.db("blood_donationDB");

// --- Last-active-admin guard (server-side, runs inside Better Auth) ---
// The Admin Plugin already rejects non-admins on every admin endpoint and
// refuses self-ban. This hook adds the two protections the plugin does not
// provide: an admin cannot change their OWN role, and the last active
// administrator can neither be blocked nor demoted. It only throws to deny;
// the official plugin endpoints still perform the actual update.

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : {};
}

/** Normalize a stored/sent role value (single string, comma list, or array). */
function parseRoles(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry) => parseRoles(entry));
  }
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((role) => role.trim().toLowerCase())
    .filter(Boolean);
}

/** True when the record is an admin who can currently sign in and act. */
function isActiveAdmin(record: Record<string, unknown>): boolean {
  if (!parseRoles(record.role).includes("admin")) return false;
  if (typeof record.status === "string" && record.status.trim().toLowerCase() === "blocked") {
    return false;
  }
  if (record.banned === true) {
    // An expired ban no longer blocks sign-in (plugin lifts it on sign-in).
    const expires = record.banExpires;
    const expiresAt =
      expires instanceof Date ? expires.getTime() : typeof expires === "string" ? Date.parse(expires) : NaN;
    if (!Number.isNaN(expiresAt) && expiresAt <= Date.now()) return true;
    return false;
  }
  return true;
}

/** Count active admins, stopping early once we know there are at least 2. */
async function hasMultipleActiveAdmins(
  internalAdapter: {
    listUsers: (
      limit?: number,
      offset?: number,
      sortBy?: { field: string; direction: "asc" | "desc" },
      where?: { field: string; value: string; operator?: "eq" }[],
    ) => Promise<unknown[]>;
  },
): Promise<boolean> {
  const pageSize = 100;
  let activeAdmins = 0;
  for (let offset = 0; ; offset += pageSize) {
    const rows = await internalAdapter.listUsers(pageSize, offset, undefined, [
      { field: "role", value: "admin", operator: "eq" },
    ]);
    for (const row of rows) {
      if (isActiveAdmin(asRecord(row))) {
        activeAdmins += 1;
        if (activeAdmins > 1) return true;
      }
    }
    if (rows.length < pageSize) return activeAdmins > 1;
  }
}

export const auth = betterAuth({
  emailAndPassword: {
    enabled: true,
  },
  // Official Better Auth Admin Plugin: adds role-supporting user management
  // (listUsers, ban, set-role, ...) plus the banned/banReason/banExpires user
  // fields and session.impersonatedBy. MongoDB is schemaless, so plugin
  // fields are stored on documents as they are written — no table migration.
  // defaultRole "donor" keeps public registration as donor (never admin);
  // the shared access control defines exactly donor/volunteer/admin, where
  // only "admin" has admin permissions — enforced server-side by the plugin
  // on every request.
  plugins: [
    admin({
      ac,
      roles: adminPluginRoles,
      defaultRole: "donor",
    }),
    jwt()
  ],
  hooks: {
    // Runs before the Admin Plugin endpoints. Permission checks stay with
    // the plugin (non-admins fall through to its 401/403); this hook only
    // adds the self-role and last-active-admin protections described above.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/admin/set-role" && ctx.path !== "/admin/ban-user") {
        return;
      }
      const body = asRecord(ctx.body);
      const targetUserId = typeof body.userId === "string" ? body.userId : "";
      if (!targetUserId) return; // plugin validation returns 400

      const session = await getAuthoritativeSessionFromCtx(ctx);
      if (!session) return; // plugin admin middleware returns 401
      const actor = asRecord(session.user);
      const actorId = typeof actor.id === "string" ? actor.id : "";
      if (!actorId || !parseRoles(actor.role).includes("admin")) {
        return; // plugin permission check returns 403
      }

      const target = await ctx.context.internalAdapter.findUserById(targetUserId);
      if (!target) return; // plugin returns 404
      const targetRecord = asRecord(target);

      if (ctx.path === "/admin/set-role") {
        if (targetUserId === actorId) {
          throw APIError.from("BAD_REQUEST", {
            code: "YOU_CANNOT_CHANGE_YOUR_OWN_ROLE",
            message: "You cannot change your own role.",
          });
        }
        const demotesAdmin =
          isActiveAdmin(targetRecord) && !parseRoles(body.role).includes("admin");
        if (
          demotesAdmin &&
          !(await hasMultipleActiveAdmins(ctx.context.internalAdapter))
        ) {
          throw APIError.from("FORBIDDEN", {
            code: "LAST_ACTIVE_ADMIN",
            message:
              "Cannot demote the last active administrator. Promote another user to admin first.",
          });
        }
        return;
      }

      // /admin/ban-user (self-ban is already rejected by the plugin itself)
      if (
        isActiveAdmin(targetRecord) &&
        !(await hasMultipleActiveAdmins(ctx.context.internalAdapter))
      ) {
        throw APIError.from("FORBIDDEN", {
          code: "LAST_ACTIVE_ADMIN",
          message:
            "Cannot block the last active administrator. Promote another user to admin first.",
        });
      }
    }),
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "donor",
        input: false,
      },
      status: {
        type: "string",
        required: false,
        defaultValue: "active",
        input: false,
      },
      bloodGroup: { type: "string", required: false },
      district: { type: "string", required: false },
      upazila: { type: "string", required: false },
    },
  },
  session: {
    // Keep session reads fresh from MongoDB so profile/role changes are visible
    // immediately (no stale cookie-cache role/profile after admin updates or
    // profile edits). Backend authorization still re-checks DB role/status.
    cookieCache: {
      enabled: false,
    },
  },
  database: mongodbAdapter(db, {
    client,
  }),
});
