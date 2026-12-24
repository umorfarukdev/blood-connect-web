import { createAuthClient } from "better-auth/react"
import { adminClient, inferAdditionalFields, jwtClient } from "better-auth/client/plugins"
import type { auth } from "./auth"
import { ac, adminPluginRoles } from "./admin-access"

export const authClient = createAuthClient({
    /** The base URL of the server (optional if you're using the same domain) */
    baseURL: process.env.BETTER_AUTH_URL,
    plugins: [
        // Lets TypeScript know about our custom fields (bloodGroup, district, upazila)
        inferAdditionalFields<typeof auth>(),
        // Official Admin Plugin client: exposes authClient.admin.listUsers(),
        // banUser(), unbanUser(), setRole() etc. Calling these APIs never
        // grants access by itself — the server re-checks that the signed-in
        // user really has the "admin" role (same shared roles as the server).
        adminClient({
            ac,
            roles: adminPluginRoles,
        }),
        jwtClient()
    ],
})

export const { signIn, signUp, useSession, updateUser, signOut } = authClient