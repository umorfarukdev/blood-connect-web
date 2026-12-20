import { redirect } from "next/navigation";

export default function MyRequestsRedirectPage() {
  redirect("/dashboard/my-donation-requests");
}
