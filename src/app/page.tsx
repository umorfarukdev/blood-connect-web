"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import {
  getPublicDonationRequests,
  getPublicStats,
  type DonationRequest,
  type PublicStats,
} from "@/app/lib/api-client";
import HomeHero from "@/components/shared/home-hero";
import HomeStatsSection from "@/components/shared/home-stats-section";
import HomeFeaturedRequestsSection from "@/components/shared/home-featured-requests";
import HomeHowItWorksSection from "@/components/shared/home-how-it-works";
import HomeContactSection from "@/components/shared/home-contact-section";
import HomeRequestDetailsModal from "@/components/shared/home-request-details-modal";

export default function Home() {
  const router = useRouter();
  // Logged-in users should never be sent back to the auth pages: the hero
  // "Join as a Donor" button goes to their dashboard instead of /register.
  const { data: session } = useSession();

  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(true);
  const [requestsError, setRequestsError] = useState("");
  const [selected, setSelected] = useState<DonationRequest | null>(null);

  const [stats, setStats] = useState<PublicStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(true);

  useEffect(() => {
    let cancelled = false;
    getPublicDonationRequests()
      .then((data) => {
        if (!cancelled) setRequests(data.slice(0, 6));
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setRequestsError(err instanceof Error ? err.message : "Could not load donation requests right now.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingRequests(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getPublicStats()
      .then((data) => {
        if (!cancelled) setStats(data);
      })
      .catch(() => {
        if (!cancelled) setStats(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingStats(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function handleRetryRequests() {
    setIsLoadingRequests(true);
    setRequestsError("");
    getPublicDonationRequests()
      .then((data) => setRequests(data.slice(0, 6)))
      .catch((err: unknown) =>
        setRequestsError(err instanceof Error ? err.message : "Could not load donation requests right now."),
      )
      .finally(() => setIsLoadingRequests(false));
  }

  function handleViewDetails(request: DonationRequest) {
    if (!session?.user) {
      router.push("/login");
      return;
    }
    setSelected(request);
  }

  return (
    <main className="bg-white">
      <HomeHero isLoggedIn={!!session?.user} />
      <HomeStatsSection stats={stats} isLoading={isLoadingStats} />
      <HomeFeaturedRequestsSection
        requests={requests}
        isLoading={isLoadingRequests}
        error={requestsError}
        onRetry={handleRetryRequests}
        onViewDetails={handleViewDetails}
      />
      <HomeHowItWorksSection />
      <HomeContactSection />

      {selected && session?.user && <HomeRequestDetailsModal request={selected} onClose={() => setSelected(null)} />}
    </main>
  );
}
