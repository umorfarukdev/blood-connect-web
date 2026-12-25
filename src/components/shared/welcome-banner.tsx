import Link from "next/link";

type WelcomeBannerProps = {
  firstName: string;
  isBlocked: boolean;
  isAdmin: boolean;
  isVolunteer: boolean;
};

export default function WelcomeBanner({
  firstName,
  isBlocked,
  isAdmin,
  isVolunteer,
}: WelcomeBannerProps) {
  return (
    <section className="rounded-2xl bg-gradient-to-r from-red-700 to-red-500 p-6 text-white shadow-md sm:p-8">
      <h1 className="text-2xl font-bold sm:text-3xl">Welcome back, {firstName}!</h1>
      <p className="mt-2 max-w-2xl text-sm text-red-50 sm:text-base">
        One donation can save up to three lives. Thank you for being a hero - manage your donation requests and help when someone needs you.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {isBlocked ? (
          <button
            type="button"
            disabled
            title="Blocked accounts cannot create donation requests"
            className="inline-block cursor-not-allowed rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-red-700 opacity-60 shadow-sm"
          >
            Create Donation Request
          </button>
        ) : !isVolunteer ? (
          <Link
            href="/dashboard/create-donation-request"
            className="inline-block rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-red-700 shadow-sm transition hover:bg-red-50"
          >
            Create Donation Request
          </Link>
        ) : null}
        {isAdmin && (
          <Link
            href="/dashboard/all-users"
            className="inline-block rounded-lg border border-white px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            Manage Users
          </Link>
        )}
        {(isAdmin || isVolunteer) && (
          <Link
            href="/dashboard/all-blood-donation-request"
            className="inline-block rounded-lg border border-white/80 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
          >
            All Donation Requests
          </Link>
        )}
      </div>
    </section>
  );
}
