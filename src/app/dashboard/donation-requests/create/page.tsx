"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import {
  ApiError,
  createDonationRequest,
  type BloodGroup,
} from "@/app/lib/api-client";
import { canonicalDistrict, canonicalUpazila } from "@/app/lib/bangladesh-geocode";
import { DistrictSelect, UpazilaSelect } from "@/components/shared/location-selects";

// Blood groups shown in the dropdown (same list as the registration form)
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

// Shared Tailwind classes so every input looks the same (same as Register page)
const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-200";
const fieldErrorClass = "mt-1 text-sm text-red-600 dark:text-red-400";

type FieldErrors = Record<string, string>;

/** Today's date as YYYY-MM-DD in local time, for the date input minimum. */
function todayString(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export default function CreateDonationRequestPage() {
  const router = useRouter();

  // Reuse the existing Better Auth session — no new auth system
  const { data: session, isPending } = useSession();
  const user = session?.user;

  // Only logged-in users can create requests: send guests to the Login page
  useEffect(() => {
    if (!isPending && !session) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  // Role detection (same pattern as the other dashboard pages)
  const role =
    user?.role
      ?.split(",")
      .map((r) => r.trim().toLowerCase())
      .find((r) => r === "admin" || r === "volunteer" || r === "donor") || "";
  const isVolunteer = role === "volunteer";

  // Volunteers manage status only — they cannot create donation requests
  // (the backend rejects them with 403 as well).
  useEffect(() => {
    if (!isPending && user && isVolunteer) {
      router.replace("/dashboard/all-blood-donation-request");
    }
  }, [isPending, user, isVolunteer, router]);

  const [recipientName, setRecipientName] = useState("");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup | "">("");
  const [district, setDistrict] = useState("");
  const [upazila, setUpazila] = useState("");
  const [hospitalName, setHospitalName] = useState("");
  const [fullAddress, setFullAddress] = useState("");
  const [donationDate, setDonationDate] = useState("");
  const [donationTime, setDonationTime] = useState("");
  const [requestMessage, setRequestMessage] = useState("");

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [prefilledUserId, setPrefilledUserId] = useState<string | null>(null);

  // Prefill district/upazila from the user's profile once the session loads.
  // (Render-phase state adjustment — the recommended alternative to an effect.)
  // Values are normalized to the dataset's spelling so the dropdowns match.
  if (user && prefilledUserId !== user.id) {
    setPrefilledUserId(user.id);
    setDistrict((prev) => prev || canonicalDistrict(user.district || ""));
    setUpazila(
      (prev) =>
        prev || canonicalUpazila(user.district || "", user.upazila || ""),
    );
  }

  // Blocked users can view pages, but cannot create requests (same rule as Dashboard)
  const isBlocked = user?.status?.toLowerCase() === "blocked";
  const formDisabled = isSubmitting || isBlocked || isVolunteer;

  function clearFieldError(field: string) {
    setFieldErrors((prev) =>
      prev[field] ? { ...prev, [field]: "" } : prev,
    );
  }

  /** Client-side validation. The server validates again before saving. */
  function validate(): FieldErrors {
    const errors: FieldErrors = {};

    if (!recipientName.trim()) {
      errors.recipientName = "Recipient name is required.";
    } else if (recipientName.trim().length > 100) {
      errors.recipientName = "Recipient name must be at most 100 characters.";
    }

    if (!bloodGroup) {
      errors.bloodGroup = "Please select a blood group.";
    }

    if (!district.trim()) {
      errors.district = "District is required.";
    } else if (district.trim().length > 100) {
      errors.district = "District must be at most 100 characters.";
    }

    if (!upazila.trim()) {
      errors.upazila = "Upazila is required.";
    } else if (upazila.trim().length > 100) {
      errors.upazila = "Upazila must be at most 100 characters.";
    }

    if (!hospitalName.trim()) {
      errors.hospitalName = "Hospital name is required.";
    } else if (hospitalName.trim().length > 200) {
      errors.hospitalName = "Hospital name must be at most 200 characters.";
    }

    if (!fullAddress.trim()) {
      errors.fullAddress = "Full address is required.";
    } else if (fullAddress.trim().length > 500) {
      errors.fullAddress = "Full address must be at most 500 characters.";
    }

    if (!donationDate) {
      errors.donationDate = "Donation date is required.";
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(donationDate)) {
      errors.donationDate = "Please enter a valid date.";
    } else {
      const parsed = new Date(`${donationDate}T00:00:00.000Z`);
      if (
        Number.isNaN(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== donationDate
      ) {
        errors.donationDate = "Please enter a real calendar date.";
      } else if (donationDate < todayString()) {
        errors.donationDate = "Donation date cannot be in the past.";
      }
    }

    if (!donationTime) {
      errors.donationTime = "Donation time is required.";
    } else if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(donationTime)) {
      errors.donationTime = "Please enter a valid time.";
    }

    if (requestMessage.trim().length > 2000) {
      errors.requestMessage = "Request message must be at most 2000 characters.";
    }

    return errors;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!user) return;

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError("Please fix the highlighted fields and try again.");
      return;
    }

    setIsSubmitting(true);
    try {
      // Identity comes from the Better Auth session. `status` is never sent:
      // the server always creates new requests with status "pending".
      await createDonationRequest({
        requesterId: user.id,
        requesterName: user.name,
        requesterEmail: user.email,
        recipientName: recipientName.trim(),
        bloodGroup: bloodGroup as BloodGroup,
        district: canonicalDistrict(district),
        upazila: canonicalUpazila(district, upazila),
        hospitalName: hospitalName.trim(),
        fullAddress: fullAddress.trim(),
        donationDate,
        donationTime,
        requestMessage: requestMessage.trim(),
      }, role || undefined);

      setSuccess("Donation request created successfully. Redirecting...");
      window.setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 1000);
    } catch (submitError) {
      setIsSubmitting(false);
      if (submitError instanceof ApiError && submitError.fieldErrors) {
        // Show the server's per-field messages under the inputs
        setFieldErrors(submitError.fieldErrors);
        setError("Please fix the highlighted fields and try again.");
      } else {
        setError(
          submitError instanceof Error
            ? submitError.message
            : "Something went wrong. Please try again.",
        );
      }
    }
  }

  // While the session is loading (or redirecting a guest), show a loading state
  if (isPending || !user) {
    return (
      <main className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4">
        <span className="h-12 w-12 animate-pulse rounded-full bg-red-100" aria-hidden="true" />
        <p className="text-sm text-zinc-500">Loading...</p>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-start justify-center mt-10 bg-red-50 px-4 py-10 dark:bg-zinc-950">
      <div className="w-full max-w-2xl rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-center text-sm font-semibold tracking-wide text-red-600 uppercase">
          Blood Donation Platform
        </p>
        <h1 className="mt-2 text-center text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
          Create a donation request
        </h1>
        <p className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Fill in the details below. The request will be shown as pending until
          a donor accepts it.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
            >
              {error}
            </p>
          )}
          {success && (
            <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
              {success}
            </p>
          )}

          {isBlocked && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
            >
              Your account is blocked, so you cannot create donation requests.
              Please contact the administrator for help.
            </p>
          )}

          {/* Requester identity comes from the logged-in session (read-only) */}
          <p className="rounded-lg bg-zinc-50 px-4 py-3 text-sm text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            Creating request as{" "}
            <span className="font-semibold text-zinc-900 dark:text-zinc-50">
              {user.name}
            </span>{" "}
            ({user.email})
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="recipientName" className={labelClass}>
                Recipient Name
              </label>
              <input
                id="recipientName"
                type="text"
                placeholder="Patient's full name"
                value={recipientName}
                disabled={formDisabled}
                onChange={(event) => {
                  setRecipientName(event.target.value);
                  clearFieldError("recipientName");
                }}
                className={inputClass}
              />
              {fieldErrors.recipientName && (
                <p className={fieldErrorClass}>{fieldErrors.recipientName}</p>
              )}
            </div>

            <div>
              <label htmlFor="bloodGroup" className={labelClass}>
                Blood Group
              </label>
              <select
                id="bloodGroup"
                value={bloodGroup}
                disabled={formDisabled}
                onChange={(event) => {
                  setBloodGroup(event.target.value as BloodGroup | "");
                  clearFieldError("bloodGroup");
                }}
                className={inputClass}
              >
                <option value="">Select blood group</option>
                {bloodGroups.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
              {fieldErrors.bloodGroup && (
                <p className={fieldErrorClass}>{fieldErrors.bloodGroup}</p>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="district" className={labelClass}>
                District
              </label>
              <DistrictSelect
                id="district"
                value={district}
                onChange={(value) => {
                  setDistrict(value);
                  // A new district invalidates the previous upazila choice.
                  setUpazila("");
                  clearFieldError("district");
                  clearFieldError("upazila");
                }}
                placeholder="Select district"
                className={inputClass}
                disabled={formDisabled}
              />
              {fieldErrors.district && (
                <p className={fieldErrorClass}>{fieldErrors.district}</p>
              )}
            </div>

            <div>
              <label htmlFor="upazila" className={labelClass}>
                Upazila
              </label>
              <UpazilaSelect
                id="upazila"
                district={district}
                value={upazila}
                onChange={(value) => {
                  setUpazila(value);
                  clearFieldError("upazila");
                }}
                placeholder="Select upazila"
                className={inputClass}
                disabled={formDisabled}
              />
              {fieldErrors.upazila && (
                <p className={fieldErrorClass}>{fieldErrors.upazila}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="hospitalName" className={labelClass}>
              Hospital Name
            </label>
            <input
              id="hospitalName"
              type="text"
              placeholder="Hospital or clinic name"
              value={hospitalName}
              disabled={formDisabled}
              onChange={(event) => {
                setHospitalName(event.target.value);
                clearFieldError("hospitalName");
              }}
              className={inputClass}
            />
            {fieldErrors.hospitalName && (
              <p className={fieldErrorClass}>{fieldErrors.hospitalName}</p>
            )}
          </div>

          <div>
            <label htmlFor="fullAddress" className={labelClass}>
              Full Address
            </label>
            <textarea
              id="fullAddress"
              placeholder="Full address where the donation is needed"
              rows={3}
              value={fullAddress}
              disabled={formDisabled}
              onChange={(event) => {
                setFullAddress(event.target.value);
                clearFieldError("fullAddress");
              }}
              className={inputClass}
            />
            {fieldErrors.fullAddress && (
              <p className={fieldErrorClass}>{fieldErrors.fullAddress}</p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="donationDate" className={labelClass}>
                Donation Date
              </label>
              <input
                id="donationDate"
                type="date"
                min={todayString()}
                value={donationDate}
                disabled={formDisabled}
                onChange={(event) => {
                  setDonationDate(event.target.value);
                  clearFieldError("donationDate");
                }}
                className={inputClass}
              />
              {fieldErrors.donationDate && (
                <p className={fieldErrorClass}>{fieldErrors.donationDate}</p>
              )}
            </div>

            <div>
              <label htmlFor="donationTime" className={labelClass}>
                Donation Time
              </label>
              <input
                id="donationTime"
                type="time"
                value={donationTime}
                disabled={formDisabled}
                onChange={(event) => {
                  setDonationTime(event.target.value);
                  clearFieldError("donationTime");
                }}
                className={inputClass}
              />
              {fieldErrors.donationTime && (
                <p className={fieldErrorClass}>{fieldErrors.donationTime}</p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="requestMessage" className={labelClass}>
              Request Message <span className="text-zinc-400">(optional)</span>
            </label>
            <textarea
              id="requestMessage"
              placeholder="Anything a donor should know"
              rows={4}
              value={requestMessage}
              disabled={formDisabled}
              onChange={(event) => {
                setRequestMessage(event.target.value);
                clearFieldError("requestMessage");
              }}
              className={inputClass}
            />
            {fieldErrors.requestMessage && (
              <p className={fieldErrorClass}>{fieldErrors.requestMessage}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={formDisabled}
            className="w-full rounded-lg bg-red-600 px-4 py-2.5 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Creating request..." : "Create Donation Request"}
          </button>
        </form>
      </div>
    </main>
  );
}
