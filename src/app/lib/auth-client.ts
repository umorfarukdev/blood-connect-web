import { createAuthClient } from "better-auth/react"
import { inferAdditionalFields } from "better-auth/client/plugins"
import type { auth } from "./auth"

export const authClient = createAuthClient({
    /** The base URL of the server (optional if you're using the same domain) */
    baseURL: process.env.BETTER_AUTH_URL,
    plugins: [
        // Lets TypeScript know about our custom fields (bloodGroup, district, upazila)
        inferAdditionalFields<typeof auth>(),
    ],
})

export const { signIn, signUp, useSession, updateUser, signOut } = authClient