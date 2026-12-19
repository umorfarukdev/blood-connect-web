import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

/**
 * Official Better Auth Admin Plugin access control for this project.
 *
 * Shared by the server (`auth.ts`) and the client (`auth-client.ts`) so
 * `setRole` only accepts these three roles and only `admin` can perform
 * admin operations — enforced by the plugin on the server for every call.
 * `donor` (the public registration default) and `volunteer` deliberately
 * have no admin permissions.
 */
const statement = {
  ...defaultStatements,
} as const;

export const ac = createAccessControl(statement);

export const adminRole = ac.newRole({
  ...adminAc.statements,
});

export const donorRole = ac.newRole({
  user: [],
  session: [],
});

export const volunteerRole = ac.newRole({
  user: [],
  session: [],
});

export const adminPluginRoles = {
  admin: adminRole,
  donor: donorRole,
  volunteer: volunteerRole,
};
