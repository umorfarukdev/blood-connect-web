"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useSession } from "@/app/lib/auth-client";
import { toast } from "react-toastify";
import { updateProfile } from "@/app/lib/api-client";
import { canonicalDistrict, canonicalUpazila } from "@/app/lib/bangladesh-geocode";
import { DistrictSelect, UpazilaSelect } from "@/components/shared/location-selects";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

type ProfileUser = {
  id: string;
  name: string;
  email: string;
  image?: string | null;
  role?: string | null;
  status?: string | null;
  bloodGroup?: string | null;
  district?: string | null;
  upazila?: string | null;
};

export default function ProfilePage() {
  const { data: session, isPending } = useSession();
  const user = session?.user;

  if (isPending) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <p className="text-sm text-zinc-500">Loading your profile...</p>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold">Login Required</h2>
          <p className="mt-2 text-sm text-zinc-500">
            Please log in to view your profile.
          </p>
          <a
            href="/login"
            className="mt-4 inline-block rounded-lg bg-red-600 px-5 py-2 text-white"
          >
            Go to Login
          </a>
        </div>
      </main>
    );
  }

  return <ProfileForm key={user.id} user={user} />;
}

function ProfileForm({ user }: { user: ProfileUser }) {
  const router = useRouter();
  const { refetch } = useSession();
  const isBlocked = user.status?.toLowerCase() === "blocked";
  const [isEditing, setIsEditing] = useState(false);

  const [formData, setFormData] = useState({
    name: user.name?.trim() || "",
    email: user.email?.trim() || "",
    bloodGroup: user.bloodGroup?.trim() || "",
    district: user.district?.trim() || "",
    upazila: user.upazila?.trim() || "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
    "idle",
  );
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>(user.image?.trim() || "");
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // Continue with your existing handleChange, validate,
  // handleSave, handleCancel, and complete JSX here.

  function handleChange(field: keyof ProfileUser, value: string): void {
    setFormData((prev) => ({
      ...prev,
      [field]: value,
    }));

    setErrors((prev) => {
      const rest = { ...prev };
      delete rest[field];
      return rest;
    });

    setStatus("idle");
  }

  function validate(): boolean {
    const validationErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      validationErrors.name = "Name is required.";
    } else if (formData.name.trim().length > 100) {
      validationErrors.name = "Name must be at most 100 characters.";
    }

    if (
      !bloodGroups.includes(formData.bloodGroup as (typeof bloodGroups)[number])
    ) {
      validationErrors.bloodGroup = "Please select a valid blood group.";
    }

    if (!formData.district.trim()) {
      validationErrors.district = "District is required.";
    } else if (formData.district.trim().length > 100) {
      validationErrors.district = "District must be at most 100 characters.";
    }

    if (!formData.upazila.trim()) {
      validationErrors.upazila = "Upazila is required.";
    } else if (formData.upazila.trim().length > 100) {
      validationErrors.upazila = "Upazila must be at most 100 characters.";
    }

    setErrors(validationErrors);

    return Object.keys(validationErrors).length === 0;
  }

  async function handleImageChange(file: File | null): Promise<void> {
    setImageFile(file);
    if (!file) {
      setImagePreview(user.image?.trim() || "");
      return;
    }
    setImagePreview(URL.createObjectURL(file));
    setErrors((prev) => {
      const { image: _image, ...rest } = prev;
      void _image;
      return rest;
    });
    setStatus("idle");
  }

  async function uploadAvatar(file: File): Promise<string> {
    const form = new FormData();
    form.set("image", file);
    const res = await fetch("/api/upload/avatar", { method: "POST", body: form });
    const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
    if (!res.ok || !body?.url) {
      throw new Error(body?.error ?? "Image upload failed. Please try again.");
    }
    return body.url;
  }

  async function handleSave(): Promise<void> {
    if (isBlocked) {
      const msg = "Your account is blocked. You can view information, but actions are currently restricted.";
      setErrors({ general: msg });
      toast.error(msg);
      return;
    }
    if (!validate()) return;

    setStatus("saving");
    setErrors({});

    try {
      let imageUrl = user.image?.trim() || undefined;
      if (imageFile) {
        setIsUploadingImage(true);
        imageUrl = await uploadAvatar(imageFile);
      }

      await updateProfile({
        name: formData.name.trim(),
        bloodGroup: formData.bloodGroup,
        // Store the dataset's spelling so saved values match the dropdowns.
        district: canonicalDistrict(formData.district),
        upazila: canonicalUpazila(formData.district, formData.upazila),
        ...(imageUrl ? { image: imageUrl } : {}),
      });

      const nextFormData = {
        name: formData.name.trim(),
        email: user.email?.trim() || "",
        bloodGroup: formData.bloodGroup,
        district: canonicalDistrict(formData.district),
        upazila: canonicalUpazila(formData.district, formData.upazila),
      };
      setFormData(nextFormData);
      setImageFile(null);
      setImagePreview(imageUrl ?? user.image?.trim() ?? "");
      setStatus("success");
      setIsEditing(false);
      toast.success("Profile updated successfully.");
      // Refresh Better Auth session so updated DB-backed profile shows immediately.
      await refetch();
      router.refresh();
    } catch (error) {
      setStatus("error");
      const msg =
        error instanceof Error
          ? error.message
          : "Failed to update profile. Please try again.";
      setErrors({ general: msg });
      toast.error(msg);
    } finally {
      setIsUploadingImage(false);
    }
  }

  function handleCancel(): void {
    setFormData({
      name: user.name?.trim() || "",
      email: user.email?.trim() || "",
      bloodGroup: user.bloodGroup?.trim() || "",
      district: user.district?.trim() || "",
      upazila: user.upazila?.trim() || "",
    });

    setImageFile(null);
    setImagePreview(user.image?.trim() || "");
    setIsEditing(false);
    setErrors({});
    setStatus("idle");
  }

  const inputClass =
    "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none transition focus:border-red-500 focus:ring-2 focus:ring-red-100 disabled:cursor-not-allowed disabled:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";

  const labelClass =
    "block text-sm font-medium text-zinc-700 dark:text-zinc-200";

  const saveButtonClass =
    "inline-flex items-center justify-center rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60";

  const cancelButtonClass =
    "inline-flex items-center justify-center rounded-lg border border-zinc-300 px-5 py-2.5 text-sm font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200";

  const displayValue = (value: string) => value || "Not provided";

  return (
    <main className="min-h-screen bg-red-50/60 mt-16">
      <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Page heading */}
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-wider text-red-600">
            Account Settings
          </p>

          <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-900">
            My Profile
          </h1>

          <p className="mt-2 text-sm text-zinc-500">
            Manage your personal information and donation details.
          </p>
        </div>

        {/* Profile Header */}
        <section className="mb-8 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            {/* Avatar */}
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-red-600 text-2xl font-bold text-white ring-4 ring-red-100">
                {imagePreview ? (
                  <Image
                    src={imagePreview}
                    alt={`${user.name}'s profile picture`}
                    width={80}
                    height={80}
                    unoptimized
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>
                    {(user.name?.trim()?.charAt(0) || "U").toUpperCase()}
                  </span>
                )}
              </div>
              {isEditing && (
                <label className="cursor-pointer text-xs font-semibold text-red-700 hover:text-red-800">
                  Change photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={status === "saving" || isUploadingImage}
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      void handleImageChange(file);
                    }}
                  />
                </label>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="truncate text-xl font-bold text-zinc-900">
                {user.name || "Unnamed User"}
              </h2>

              <p className="mt-1 break-all text-sm text-zinc-500">
                {user.email}
              </p>

              <span className="mt-3 inline-flex rounded-full bg-red-50 px-3 py-1 text-xs font-semibold capitalize text-red-700">
                {user.role
                  ? user.role
                      .split(",")
                      .map((role) => role.trim())
                      .join(", ")
                  : "User"}
              </span>
            </div>

            {!isEditing && (
              <button
                type="button"
                onClick={() => {
                  if (isBlocked) return;
                  setIsEditing(true);
                  setStatus("idle");
                }}
                disabled={isBlocked}
                className="inline-flex items-center justify-center rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                Edit Profile
              </button>
            )}
          </div>
        </section>

        {isBlocked && (
          <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Your account is blocked. You can view information, but actions are currently restricted.
          </div>
        )}

        {/* Success Message */}
        {status === "success" && (
          <div className="mb-6 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            Profile updated successfully.
          </div>
        )}

        {/* General Error */}
        {errors.general && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errors.general}
          </div>
        )}

        {/* Profile Settings */}
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-zinc-900">
                Personal Information
              </h2>

              <p className="mt-1 text-sm text-zinc-500">
                {isEditing
                  ? "Update your details below."
                  : "Your registered profile information."}
              </p>
            </div>

            {!isEditing && (
              <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600">
                Read Only
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            {/* Name */}
            <div>
              <label className={labelClass}>Full Name</label>

              {isEditing ? (
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                  maxLength={100}
                  placeholder="Enter your full name"
                  className={inputClass}
                  disabled={status === "saving"}
                />
              ) : (
                <div className="mt-1 rounded-lg bg-zinc-50 px-3 py-2.5 text-sm text-zinc-800">
                  {displayValue(formData.name)}
                </div>
              )}

              {errors.name && (
                <p className="mt-1 text-sm text-red-600">{errors.name}</p>
              )}
            </div>

            {/* Email - Always Read Only */}
            <div>
              <label className={labelClass}>Email Address</label>

              <input
                type="email"
                value={formData.email}
                readOnly
                className={`${inputClass} cursor-not-allowed bg-zinc-100`}
              />

              <p className="mt-1 text-xs text-zinc-500">
                Email cannot be changed from profile settings.
              </p>
            </div>

            {/* Blood Group */}
            <div>
              <label className={labelClass}>Blood Group</label>

              {isEditing ? (
                <select
                  value={formData.bloodGroup}
                  onChange={(e) => handleChange("bloodGroup", e.target.value)}
                  className={inputClass}
                  disabled={status === "saving"}
                >
                  <option value="">Select blood group</option>

                  {bloodGroups.map((group) => (
                    <option key={group} value={group}>
                      {group}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="mt-1 rounded-lg bg-zinc-50 px-3 py-2.5 text-sm font-semibold text-red-700">
                  {displayValue(formData.bloodGroup)}
                </div>
              )}

              {errors.bloodGroup && (
                <p className="mt-1 text-sm text-red-600">{errors.bloodGroup}</p>
              )}
            </div>

            {/* District */}
            <div>
              <label className={labelClass}>District</label>

              {isEditing ? (
                <DistrictSelect
                  id="profileDistrict"
                  value={formData.district}
                  onChange={(value) => {
                    handleChange("district", value);
                    // A new district invalidates the previous upazila choice.
                    handleChange("upazila", "");
                  }}
                  placeholder="Select your district"
                  className={inputClass}
                  disabled={status === "saving"}
                />
              ) : (
                <div className="mt-1 rounded-lg bg-zinc-50 px-3 py-2.5 text-sm text-zinc-800">
                  {displayValue(canonicalDistrict(formData.district))}
                </div>
              )}

              {errors.district && (
                <p className="mt-1 text-sm text-red-600">{errors.district}</p>
              )}
            </div>

            {/* Upazila */}
            <div>
              <label className={labelClass}>Upazila</label>

              {isEditing ? (
                <UpazilaSelect
                  id="profileUpazila"
                  district={formData.district}
                  value={formData.upazila}
                  onChange={(value) => handleChange("upazila", value)}
                  placeholder="Select your upazila"
                  className={inputClass}
                  disabled={status === "saving"}
                />
              ) : (
                <div className="mt-1 rounded-lg bg-zinc-50 px-3 py-2.5 text-sm text-zinc-800">
                  {displayValue(
                    canonicalUpazila(formData.district, formData.upazila),
                  )}
                </div>
              )}

              {errors.upazila && (
                <p className="mt-1 text-sm text-red-600">{errors.upazila}</p>
              )}
            </div>
          </div>

          {/* Form Actions */}
          {isEditing && (
            <div className="mt-8 flex flex-col gap-3 border-t border-zinc-100 pt-6 sm:flex-row">
              <button
                type="button"
                onClick={handleSave}
                disabled={status === "saving"}
                className={saveButtonClass}
              >
                {status === "saving" ? (
                  <>
                    <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Saving...
                  </>
                ) : (
                  "Save Changes"
                )}
              </button>

              <button
                type="button"
                onClick={handleCancel}
                disabled={status === "saving"}
                className={cancelButtonClass}
              >
                Cancel
              </button>
            </div>
          )}
        </section>

        {/* Account Information */}
        <div className="mt-6 rounded-xl border border-zinc-200 bg-white px-5 py-4">
          <p className="text-xs text-zinc-500">
            Your email address is associated with your account and is kept
            read-only here. Keep your blood group and location information
            accurate to help with donation requests.
          </p>
        </div>
      </div>
    </main>
  );
}
