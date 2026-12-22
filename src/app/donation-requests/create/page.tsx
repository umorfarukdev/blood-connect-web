import { redirect } from "next/navigation";

// Old create-request route: the assignment requires it under the dashboard,
// next to the existing detail (/dashboard/donation-requests/[id]) and edit
// (/dashboard/donation-requests/edit/[id]) routes.
export default function OldCreateRequestRedirectPage() {
  redirect("/dashboard/donation-requests/create");
}
