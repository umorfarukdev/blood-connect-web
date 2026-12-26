"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import {
  ApiError,
  getDonationRequestById,
  updateDonationRequest,
  type BloodGroup,
  type DonationRequest,
} from "@/app/lib/api-client";
import { canonicalDistrict, canonicalUpazila } from "@/app/lib/bangladesh-geocode";
import { DistrictSelect, UpazilaSelect } from "@/components/shared/location-selects";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
const inputClass = "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none focus:border-red-500 focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60";
const labelClass = "block text-sm font-medium text-zinc-700";

function todayString(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function EditDonationRequestPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const { data: session, isPending } = useSession();
  const user = session?.user;

  const [request, setRequest] = useState<DonationRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [recipientName, setRecipientName] = useState("");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "">("");
  const [district, setDistrict] = useState("");
  const [upazila, setUpazila] = useState("");
  const [hospitalName, setHospitalName] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [donationDate, setDonationDate] = useState("");
  const [donationTime, setDonationTime] = useState("");
  const [requestMessage, setRequestMessage] = useState("");

  // Role detection (same pattern as the other dashboard pages)
  const role =
    user?.role
      ?.split(",")
      .map((r) => r.trim().toLowerCase())
      .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isAdmin = role === "admin";
  const isBlocked = user?.status?.toLowerCase() === "blocked";

  useEffect(() => {
    if (!isPending && !session) router.replace("/login");
  }, [isPending, session, router]);

  useEffect(() => {
    if (!user?.id || !params?.id) return;
    let cancelled = false;
    getDonationRequestById(params.id)
      .then((data) => {
        if (cancelled) return;
        // Owners edit their own requests; admins may edit any request.
        if (!isAdmin && data.requesterId !== user.id) {
          setLoadError("You can only edit your own donation request.");
          return;
        }
        setRequest(data);
        setRecipientName(data.recipientName);
        setBloodGroup(data.bloodGroup);
        // Normalize saved values to the dataset's spelling so both dropdowns
        // show the stored district/upazila instead of a blank selection.
        setDistrict(canonicalDistrict(data.district));
        setUpazila(canonicalUpazila(data.district, data.upazila));
        setHospitalName(data.hospitalName);
        setFullAddress(data.fullAddress);
        setDonationDate(data.donationDate);
        setDonationTime(data.donationTime);
        setRequestMessage(data.requestMessage || "");
      })
      .catch((err: unknown) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : "Failed to load request.");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [user?.id, params?.id, isAdmin]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!request || !user) return;
    setError("");
    setSuccess("");

    if (isBlocked) {
      setError("Your account is blocked. You can view information, but actions are currently restricted.");
      return;
    }

    if (!recipientName.trim() || !bloodGroup || !district.trim() || !upazila.trim() || !hospitalName.trim() || !fullAddress.trim() || !donationDate || !donationTime) {
      setError("Please fill in all required fields.");
      return;
    }
    if (donationDate < todayString()) {
      setError("Donation date cannot be in the past.");
      return;
    }

    setSaving(true);
    try {
      await updateDonationRequest(
        request._id,
        {
          recipientName: recipientName.trim(),
          bloodGroup: bloodGroup as BloodGroup,
          district: canonicalDistrict(district),
          upazila: canonicalUpazila(district, upazila),
          hospitalName: hospitalName.trim(),
          fullAddress: fullAddress.trim(),
          donationDate,
          donationTime,
          requestMessage: requestMessage.trim(),
        },
        request.requesterId === user.id ? user.id : undefined,
        role || undefined,
      );
      setSuccess("Donation request updated successfully.");
      setTimeout(
        () =>
          router.push(
            request.requesterId === user.id
              ? "/dashboard/my-donation-requests"
              : "/dashboard/all-blood-donation-request",
          ),
        700,
      );
    } catch (err) {
      if (err instanceof ApiError) setError(err.message);
      else setError(err instanceof Error ? err.message : "Failed to update request.");
    } finally {
      setSaving(false);
    }
  }

  if (isPending || !user || loading) {
    return <main className="flex min-h-[60vh] items-center justify-center px-4"><p className="text-sm text-zinc-500">Loading...</p></main>;
  }

  const isLocked = request?.status === "done" || request?.status === "canceled";
  const backHref =
    request && request.requesterId !== user.id
      ? "/dashboard/all-blood-donation-request"
      : "/dashboard/my-donation-requests";

  return (
    <main className="min-h-screen bg-red-50/60">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Edit Donation Request</h1>
            <p className="mt-1 text-sm text-zinc-500">Update your donation request details.</p>
          </div>
          <Link href={backHref} className="inline-flex w-fit items-center rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:border-red-600 hover:text-red-600">Back</Link>
        </div>

        {loadError ? (
          <div className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-700">{loadError}</div>
        ) : (
          <form onSubmit={handleSubmit} className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm space-y-4">
            {isBlocked && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">Your account is blocked. You can view information, but actions are currently restricted.</p>}
            {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            {success && <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700">{success}</p>}
            {isLocked && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">This request is {request?.status} and cannot be edited.</p>}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="recipientName" className={labelClass}>Recipient Name</label>
                <input id="recipientName" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} disabled={saving || isLocked || isBlocked} className={inputClass} />
              </div>
              <div>
                <label htmlFor="bloodGroup" className={labelClass}>Blood Group</label>
                <select id="bloodGroup" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup | "")} disabled={saving || isLocked || isBlocked} className={inputClass}>
                  <option value="">Select blood group</option>
                  {bloodGroups.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="district" className={labelClass}>District</label>
                <DistrictSelect
                  id="district"
                  value={district}
                  onChange={(value) => {
                    setDistrict(value);
                    // A new district invalidates the previous upazila choice.
                    setUpazila("");
                  }}
                  placeholder="Select district"
                  className={inputClass}
                  disabled={saving || isLocked || isBlocked}
                />
              </div>
              <div>
                <label htmlFor="upazila" className={labelClass}>Upazila</label>
                <UpazilaSelect
                  id="upazila"
                  district={district}
                  value={upazila}
                  onChange={setUpazila}
                  placeholder="Select upazila"
                  className={inputClass}
                  disabled={saving || isLocked || isBlocked}
                />
              </div>
            </div>
            <div>
              <label htmlFor="hospitalName" className={labelClass}>Hospital Name</label>
              <input id="hospitalName" value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} disabled={saving || isLocked || isBlocked} className={inputClass} />
            </div>
            <div>
              <label htmlFor="fullAddress" className={labelClass}>Full Address</label>
              <textarea id="fullAddress" rows={3} value={fullAddress} onChange={(e) => setFullAddress(e.target.value)} disabled={saving || isLocked || isBlocked} className={inputClass} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="donationDate" className={labelClass}>Donation Date</label>
                <input id="donationDate" type="date" min={todayString()} value={donationDate} onChange={(e) => setDonationDate(e.target.value)} disabled={saving || isLocked || isBlocked} className={inputClass} />
              </div>
              <div>
                <label htmlFor="donationTime" className={labelClass}>Donation Time</label>
                <input id="donationTime" type="time" value={donationTime} onChange={(e) => setDonationTime(e.target.value)} disabled={saving || isLocked || isBlocked} className={inputClass} />
              </div>
            </div>
            <div>
              <label htmlFor="requestMessage" className={labelClass}>Request Message <span className="text-zinc-400">(optional)</span></label>
              <textarea id="requestMessage" rows={4} value={requestMessage} onChange={(e) => setRequestMessage(e.target.value)} disabled={saving || isLocked || isBlocked} className={inputClass} />
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="submit" disabled={saving || isLocked || isBlocked} className="rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60">
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <Link href={backHref} className="rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-700 hover:border-zinc-400">Cancel</Link>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}
