"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  getPublicDonors,
  type BloodGroup,
  type Donor,
  type PublicDonorFilters,
} from "@/app/lib/api-client";
import { DistrictSelect, UpazilaSelect } from "@/components/shared/location-selects";

// Blood groups shown in the filter dropdown (same list as the other forms)
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

// Shared Tailwind classes so every input looks the same (same as other pages)
const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-200";

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback;
}

export default function FindDonorsPage() {
  // Draft filter values (what the user is typing/selecting)
  const [draftBloodGroup, setDraftBloodGroup] = useState<BloodGroup | "">("");
  const [draftDistrict, setDraftDistrict] = useState("");
  const [draftUpazila, setDraftUpazila] = useState("");

  // Applied filters (what the list is actually showing)
  const [appliedFilters, setAppliedFilters] = useState<PublicDonorFilters>({});

  const [donors, setDonors] = useState<Donor[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [loadError, setLoadError] = useState("");

  const hasActiveFilters = Boolean(
    appliedFilters.bloodGroup || appliedFilters.district || appliedFilters.upazila,
  );

  // Load matching donors only after the user clicks Search.
  useEffect(() => {
    if (!hasSearched) return;
    let cancelled = false;
    getPublicDonors(appliedFilters)
      .then((data) => {
        if (!cancelled) {
          setDonors(data);
          setLoadError("");
          setIsLoadingList(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoadError(errorMessage(err, "Failed to load donors. Please try again."));
          setDonors([]);
          setIsLoadingList(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appliedFilters, hasSearched]);

  /** Search button: apply the draft filter values and load matching donors. */
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setHasSearched(true);
    setIsLoadingList(true);
    setLoadError("");
    setAppliedFilters({
      bloodGroup: draftBloodGroup || undefined,
      district: draftDistrict.trim() || undefined,
      upazila: draftUpazila.trim() || undefined,
    });
  }

  /** Reset button: clear filters and return to the initial form-only state. */
  function handleReset() {
    setDraftBloodGroup("");
    setDraftDistrict("");
    setDraftUpazila("");
    setAppliedFilters({});
    setDonors([]);
    setLoadError("");
    setHasSearched(false);
    setIsLoadingList(false);
  }

  /** Error state button: reload with the same applied filters. */
  function handleRetry() {
    setIsLoadingList(true);
    setLoadError("");
    setAppliedFilters((prev) => ({ ...prev }));
  }

  return (
    <main className="min-h-screen bg-red-50/60 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
            Find Donors
          </h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            {!hasSearched
              ? "Select blood group, district, and upazila, then click Search."
              : isLoadingList
                ? "Searching donors..."
                : `${donors.length} matching donor${donors.length === 1 ? "" : "s"} found.`}
          </p>
        </div>

        {/* Filters */}
        <form
          onSubmit={handleSearch}
          className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="filterBloodGroup" className={labelClass}>
                Blood Group
              </label>
              <select
                id="filterBloodGroup"
                value={draftBloodGroup}
                disabled={isLoadingList}
                onChange={(event) =>
                  setDraftBloodGroup(event.target.value as BloodGroup | "")
                }
                className={inputClass}
              >
                <option value="">All blood groups</option>
                {bloodGroups.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="filterDistrict" className={labelClass}>
                District
              </label>
              <DistrictSelect
                id="filterDistrict"
                value={draftDistrict}
                onChange={(value) => {
                  setDraftDistrict(value);
                  // The upazila list belongs to the district, so reset it.
                  setDraftUpazila("");
                }}
                placeholder="All districts"
                className={inputClass}
                disabled={isLoadingList}
              />
            </div>

            <div>
              <label htmlFor="filterUpazila" className={labelClass}>
                Upazila
              </label>
              <UpazilaSelect
                id="filterUpazila"
                district={draftDistrict}
                value={draftUpazila}
                onChange={setDraftUpazila}
                placeholder="All upazilas"
                className={inputClass}
                disabled={isLoadingList}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={isLoadingList}
              className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingList ? "Searching..." : "Search"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              disabled={isLoadingList}
              className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-200"
            >
              Reset Filters
            </button>
            <p className="text-xs text-zinc-400">
              Choose a district first — the upazila list follows the selected
              district.
            </p>
          </div>
        </form>

        {hasSearched && hasActiveFilters && !isLoadingList && (
          <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
            Showing active donors
            {appliedFilters.bloodGroup ? ` with blood group ${appliedFilters.bloodGroup}` : ""}
            {appliedFilters.district ? ` in district ${appliedFilters.district}` : ""}
            {appliedFilters.upazila ? `, upazila ${appliedFilters.upazila}` : ""}.
          </p>
        )}

        {!hasSearched ? (
          <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
            <p className="text-lg font-semibold text-zinc-900 dark:text-white">Search for donors</p>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              Choose a blood group, district, and upazila, then click Search to see matching active donors.
            </p>
          </div>
        ) : isLoadingList ? (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="h-36 animate-pulse rounded-2xl bg-white dark:bg-zinc-900"
              />
            ))}
          </div>
        ) : loadError ? (
          /* Error state */
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <p role="alert" className="text-sm font-medium text-red-600 dark:text-red-400">
              {loadError}
            </p>
            <button
              type="button"
              onClick={handleRetry}
              className="mt-4 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
            >
              Try Again
            </button>
          </div>
        ) : donors.length === 0 ? (
          /* Empty state */
          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-8 text-center sm:p-12 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-lg font-semibold text-zinc-900 dark:text-white">
              No matching donors found
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
              {hasActiveFilters
                ? "No active donors match the selected blood group, district, and upazila. Try changing your filters."
                : "No active donors are available right now. Try again later or search with specific filters."}
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="mt-5 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700"
            >
              Reset Form
            </button>
          </div>
        ) : (
          /* Donor cards — only public fields: name, blood group, district, upazila */
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {donors.map((donor) => (
              <article
                key={donor.id}
                className="flex flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="min-w-0 truncate text-base font-bold text-zinc-900 dark:text-white">
                    {donor.name}
                  </h2>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800 dark:bg-green-950 dark:text-green-300">
                    Active
                  </span>
                </div>

                <div className="mt-3 space-y-1.5 text-sm text-zinc-600 dark:text-zinc-300">
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Blood Group:
                    </span>{" "}
                    <span className="inline-flex rounded-md bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700 dark:bg-red-950 dark:text-red-300">
                      {donor.bloodGroup}
                    </span>
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      District:
                    </span>{" "}
                    {donor.district}
                  </p>
                  <p>
                    <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                      Upazila:
                    </span>{" "}
                    {donor.upazila}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
