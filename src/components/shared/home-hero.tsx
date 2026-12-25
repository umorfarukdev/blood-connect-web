import Link from "next/link";

function BloodDropIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
    </svg>
  );
}

function HeroIllustration() {
  return (
    <svg viewBox="0 0 520 520" className="h-auto w-full max-w-[520px]" role="img" aria-label="Illustration of a blood drop, heart, and caring hands representing blood donation">
      <defs>
        <linearGradient id="dropGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#f87171" />
          <stop offset="100%" stopColor="#dc2626" />
        </linearGradient>
        <linearGradient id="heartGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="100%" stopColor="#e11d48" />
        </linearGradient>
      </defs>
      <circle cx="260" cy="270" r="210" fill="#fff1f2" />
      <circle cx="260" cy="270" r="165" fill="#ffe4e6" />
      <circle cx="260" cy="270" r="120" fill="#fecdd3" fillOpacity="0.55" />
      <g fill="none" stroke="#fda4af" strokeWidth="3" strokeLinecap="round">
        <line x1="92" y1="150" x2="118" y2="150" />
        <line x1="105" y1="137" x2="105" y2="163" />
        <line x1="408" y1="120" x2="430" y2="120" />
        <line x1="419" y1="109" x2="419" y2="131" />
        <line x1="420" y1="390" x2="442" y2="390" />
        <line x1="431" y1="379" x2="431" y2="401" />
      </g>
      <path d="M262 118c0 0-92 98-92 166a92 92 0 0 0 184 0c0-68-92-166-92-166Z" fill="url(#dropGrad)" />
      <path d="M228 196c-18 30-30 58-34 86" fill="none" stroke="#fecaca" strokeWidth="10" strokeLinecap="round" />
      <ellipse cx="232" cy="214" rx="14" ry="26" fill="#ffffff" fillOpacity="0.28" />
      <g transform="translate(318 255)">
        <path d="M40 78 12 52C-2 39-6 18 8 4c14-14 36-10 48 6 12-16 34-20 48-6 14 14 10 35-4 48L72 78a22 22 0 0 1-32 0Z" fill="url(#heartGrad)" />
        <path d="M18 48h18l8-12 14 30 14-40 10 22h18" fill="none" stroke="#fff1f2" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g fill="none" stroke="#be123c" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M118 392c22 24 58 42 100 48" />
        <path d="M150 360c8 14 10 30 6 48l-24 10c-18-16-30-36-34-58Z" fill="#fecdd3" />
        <path d="M150 360 118 392" />
        <path d="M402 392c-22 24-58 42-100 48" />
        <path d="M370 360c-8 14-10 30-6 48l24 10c18-16 30-36 34-58Z" fill="#fecdd3" />
        <path d="M370 360 402 392" />
      </g>
      <g>
        <circle cx="430" cy="236" r="34" fill="#ffffff" stroke="#fecdd3" strokeWidth="3" />
        <path d="M430 252c0 0-16-17-16-28a16 16 0 0 1 32 0c0 11-16 28-16 28Z" fill="#ef4444" />
      </g>
    </svg>
  );
}

type HomeHeroProps = {
  isLoggedIn: boolean;
};

export default function HomeHero({ isLoggedIn }: HomeHeroProps) {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-red-50 via-white to-white">
      <div className="absolute -left-24 -top-24 h-72 w-72 rounded-full bg-red-100/70 blur-3xl" aria-hidden="true" />
      <div className="absolute -right-16 top-20 h-72 w-72 rounded-full bg-rose-100/70 blur-3xl" aria-hidden="true" />
      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
        <div className="animate-fade-up">
          <p className="inline-flex items-center gap-2 rounded-full border border-red-100 bg-white px-4 py-1.5 text-sm font-medium text-red-700 shadow-sm">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-600 text-white">
              <BloodDropIcon className="h-3.5 w-3.5" />
            </span>
            Every drop can save a life
          </p>
          <h1 className="mt-6 max-w-xl text-4xl font-bold leading-tight tracking-tight text-zinc-900 sm:text-5xl lg:text-6xl">
            Donate blood. <span className="text-red-600">Bring hope</span> to someone&apos;s tomorrow.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-zinc-600 sm:text-lg">
            BloodConnect brings donors and people in need together in one trusted place. Find a matching donor, post an urgent request, and help your community when it matters most.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href={isLoggedIn ? "/dashboard" : "/register"}
              className="inline-flex items-center justify-center rounded-xl bg-red-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-md"
            >
              {isLoggedIn ? "Go to Dashboard" : "Join as a Donor"}
            </Link>
            <Link
              href="/find-donors"
              className="inline-flex items-center justify-center rounded-xl border border-zinc-300 bg-white px-6 py-3.5 text-sm font-semibold text-zinc-800 transition hover:-translate-y-0.5 hover:border-red-300 hover:text-red-600 hover:shadow-sm"
            >
              Search Donors
            </Link>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-zinc-500">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-green-500" aria-hidden="true" />
              Real donor listings
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden="true" />
              Urgent requests
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden="true" />
              Community support
            </span>
          </div>
        </div>

        <div className="animate-fade-up-delay relative mx-auto w-full max-w-[520px] lg:max-w-none">
          <div className="animate-float-soft">
            <HeroIllustration />
          </div>
        </div>
      </div>
    </section>
  );
}
