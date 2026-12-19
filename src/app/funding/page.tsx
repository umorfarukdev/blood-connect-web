import Link from "next/link";

export const metadata = {
  title: "Funding | BloodConnect",
  description: "Support BloodConnect and help keep lifesaving blood connections available.",
};

export default function FundingPage() {
  return (
    <main className="min-h-screen bg-red-50/40">
      <div className="mx-auto w-full max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-zinc-200 bg-white p-8 shadow-sm sm:p-12">
          <p className="inline-flex rounded-full bg-red-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-red-700">
            Funding
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
            Support the BloodConnect mission
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
            BloodConnect is built to connect donors with people who need blood
            quickly and safely. Online funding support is being prepared and
            will be handled securely through the server when it is enabled.
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-5">
              <h2 className="text-base font-semibold text-zinc-900">What funding helps with</h2>
              <ul className="mt-3 space-y-2 text-sm leading-6 text-zinc-600">
                <li>• Keeping the platform available for urgent requests.</li>
                <li>• Reaching more donors in local communities.</li>
                <li>• Improving coordination between donors and recipients.</li>
              </ul>
            </div>
            <div className="rounded-2xl border border-red-100 bg-red-50/60 p-5">
              <h2 className="text-base font-semibold text-zinc-900">Want to help now?</h2>
              <p className="mt-3 text-sm leading-6 text-zinc-600">
                The fastest way to make an impact today is to register as a donor
                or help someone find a matching donor.
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700"
                >
                  Join as a Donor
                </Link>
                <Link
                  href="/find-donors"
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600"
                >
                  Search Donors
                </Link>
              </div>
            </div>
          </div>

          <p className="mt-8 text-sm text-zinc-500">
            For partnership or support inquiries, contact{" "}
            <a href="mailto:support@bloodconnect.com" className="font-medium text-red-600 hover:underline">
              support@bloodconnect.com
            </a>
            .
          </p>
        </div>
      </div>
    </main>
  );
}
