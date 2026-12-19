"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";

function showValue(value: string | null | undefined): string {
  return value?.trim() ? value : "Not provided";
}

export default function ProfilePage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user;

  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  if (isPending || !user) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
        <span className="flex h-12 w-12 animate-pulse items-center justify-center rounded-full bg-red-100 text-red-600" />
        <p className="text-sm text-zinc-500">Loading your profile...</p>
      </main>
    );
  }

  const userInitial = (user.name?.trim().charAt(0) || "U").toUpperCase();

  return (
    <main className="min-h-screen bg-red-50/60">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-red-600 text-xl font-bold text-white">
              {user.image ? (
                <Image
                  src={user.image}
                  alt={`${user.name}'s profile picture`}
                  width={64}
                  height={64}
                  unoptimized
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{userInitial}</span>
              )}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-xl font-bold text-zinc-900">{user.name}</h1>
              <p className="mt-1 text-sm text-zinc-500">{showValue(user.email)}</p>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-zinc-100">
            <ProfileRow label="Name" value={showValue(user.name)} />
            <ProfileRow label="Email" value={showValue(user.email)} />
            <ProfileRow label="Blood Group" value={showValue(user.bloodGroup)} />
            <ProfileRow label="District" value={showValue(user.district)} />
            <ProfileRow label="Upazila" value={showValue(user.upazila)} />
            <ProfileRow label="Role" value={showValue(user.role)} />
            <ProfileRow label="Status" value={showValue(user.status)} />
          </dl>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/dashboard"
              className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-red-600 hover:text-red-600"
            >
              Back to Dashboard
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}

function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-sm text-zinc-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-zinc-900">{value}</dd>
    </div>
  );
}
