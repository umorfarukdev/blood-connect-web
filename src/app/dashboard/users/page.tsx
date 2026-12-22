import { redirect } from "next/navigation";

// Old user-management route: the assignment requires /dashboard/all-users.
export default function OldUsersRedirectPage() {
  redirect("/dashboard/all-users");
}
