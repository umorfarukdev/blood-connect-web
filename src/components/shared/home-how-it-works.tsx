import type { ReactNode } from "react";

function BloodDropIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
    </svg>
  );
}
function HeartPulseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
      <path d="M3.22 12H9.5l.7-1 2.1 4.5 2.1-7 1.1 3.5h5.29" />
    </svg>
  );
}
function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function StepCard({ number, title, description, icon }: { number: string; title: string; description: string; icon: ReactNode }) {
  return (
    <div className="relative rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-md">
      <div className="flex items-center justify-between gap-4">
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">{icon}</span>
        <span className="text-4xl font-bold text-red-100">{number}</span>
      </div>
      <h3 className="mt-5 text-xl font-semibold text-zinc-900">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-zinc-600">{description}</p>
    </div>
  );
}

export default function HomeHowItWorksSection() {
  return (
    <section className="bg-white py-16 sm:py-20" aria-labelledby="how-it-works-heading">
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold uppercase tracking-wider text-red-600">How it works</p>
          <h2 id="how-it-works-heading" className="mt-2 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">Saving a life is simple</h2>
          <p className="mt-3 text-base leading-7 text-zinc-600">BloodConnect makes it easy to ask for help or step up as a donor in just a few steps.</p>
        </div>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          <StepCard number="01" title="Create or find a request" description="Post a blood donation request with the needed blood group and location, or browse pending requests near you." icon={<BloodDropIcon className="h-6 w-6" />} />
          <StepCard number="02" title="Connect with a donor" description="Search active donors by blood group and area, then reach out using the request details to coordinate safely." icon={<UsersIcon />} />
          <StepCard number="03" title="Donate and save a life" description="Meet at the right place and time, complete the donation, and give someone a real chance at recovery." icon={<HeartPulseIcon />} />
        </div>
      </div>
    </section>
  );
}
