"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import AlertMessage from "@/components/shared/alert-message";
import { toast } from "react-toastify";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { signUp } from "@/app/lib/auth-client";
import PasswordInput from "@/components/shared/password-input";
import { DistrictSelect, UpazilaSelect } from "@/components/shared/location-selects";

// Blood groups shown in the dropdown
const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

// Avatar upload limits (the server route handler checks these again)
const ALLOWED_AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_AVATAR_SIZE = 5 * 1024 * 1024; // 5 MB

// Shared Tailwind classes so every input looks the same
const inputClass =
  "mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-red-500 focus:ring-2 focus:ring-red-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";
const labelClass = "block text-sm font-medium text-zinc-700 dark:text-zinc-200";

export default function RegisterPage() {
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [district, setDistrict] = useState("");
  const [upazila, setUpazila] = useState("");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // Avatar upload state (optional — registration also works without an image)
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState("");
  const [avatarSuccess, setAvatarSuccess] = useState("");
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  // Clean up the preview URL when it changes or the page is left
  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  function handleAvatarChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setAvatarError("");
    setAvatarSuccess("");
    if (!file) return;

    if (!ALLOWED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError("Only JPEG, PNG, and WebP images are allowed.");
      setAvatarFile(null);
      setAvatarUrl(null);
      event.target.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setAvatarError("Image must be 5 MB or smaller.");
      setAvatarFile(null);
      setAvatarUrl(null);
      event.target.value = "";
      return;
    }

    setAvatarFile(file);
    setAvatarUrl(null);
    setAvatarPreview(URL.createObjectURL(file));
  }

  // Upload one file through our server Route Handler.
  // The ImageBB API key never reaches the browser.
  async function uploadAvatar(file: File): Promise<string> {
    const formData = new FormData();
    formData.append("image", file);

    const response = await fetch("/api/upload/avatar", {
      method: "POST",
      body: formData,
    });
    const data = (await response
      .json()
      .catch(() => null)) as { url?: string; error?: string } | null;

    if (!response.ok || !data?.url) {
      throw new Error(data?.error ?? "Image upload failed. Please try again.");
    }
    return data.url;
  }

  async function handleAvatarUpload() {
    if (!avatarFile) {
      setAvatarError("Please select an image first.");
      return;
    }
    setIsUploadingAvatar(true);
    setAvatarError("");
    setAvatarSuccess("");
    try {
      const uploadedUrl = await uploadAvatar(avatarFile);
      setAvatarUrl(uploadedUrl);
      // Show the actual uploaded ImageBB image in the preview circle
      setAvatarPreview(uploadedUrl);
      setAvatarSuccess("Avatar uploaded successfully.");
    } catch (uploadError) {
      setAvatarError(
        uploadError instanceof Error
          ? uploadError.message
          : "Image upload failed. Please try again.",
      );
    } finally {
      setIsUploadingAvatar(false);
    }
  }

  function handleRemoveAvatar() {
    setAvatarFile(null);
    setAvatarUrl(null);
    setAvatarPreview(null);
    setAvatarError("");
    setAvatarSuccess("");
    if (avatarInputRef.current) avatarInputRef.current.value = "";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    // --- Client-side validation (server validates again) ---
    if (!name.trim()) {
      { const msg="Please enter your name."; setError(msg); toast.error(msg); }
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      { const msg="Please enter a valid email address."; setError(msg); toast.error(msg); }
      return;
    }
    if (password.length < 8) {
      { const msg="Password must be at least 8 characters long."; setError(msg); toast.error(msg); }
      return;
    }
    if (password !== confirmPassword) {
      { const msg="Passwords do not match."; setError(msg); toast.error(msg); }
      return;
    }

    // If an avatar was selected but not uploaded yet, upload it first.
    // No image selected = registration simply continues without one.
    let imageUrl = avatarUrl;
    if (avatarFile && !imageUrl) {
      setIsUploadingAvatar(true);
      try {
        imageUrl = await uploadAvatar(avatarFile);
        setAvatarUrl(imageUrl);
        // Show the actual uploaded ImageBB image in the preview circle
        setAvatarPreview(imageUrl);
        setAvatarSuccess("Avatar uploaded successfully.");
      } catch (uploadError) {
        setAvatarError(
          uploadError instanceof Error
            ? uploadError.message
            : "Image upload failed. Please try again.",
        );
        setError(
          "Avatar upload failed. Please try again, or remove the avatar and register without an image.",
        );
        return;
      } finally {
        setIsUploadingAvatar(false);
      }
    }

    setIsLoading(true);
    try {
      // NOTE: role/status are NOT sent here. Better Auth sets the
      // defaults on the server: role = "donor", status = "active".
      const { error } = await signUp.email({
        name: name.trim(),
        email: email.trim(),
        password,
        // Uploaded avatar URL becomes the Better Auth user image
        ...(imageUrl ? { image: imageUrl } : {}),
        ...(bloodGroup ? { bloodGroup } : {}),
        ...(district.trim() ? { district: district.trim() } : {}),
        ...(upazila.trim() ? { upazila: upazila.trim() } : {}),
      });

      if (error) {
        { const msg = error.message ?? "Registration failed. Please try again."; setError(msg); toast.error(msg); }
        setIsLoading(false);
        return;
      }

      { const msg="Account created successfully. Redirecting you..."; setSuccess(msg); toast.success("Account created successfully."); }
      // Registration also signs the user in, so go to the home page.
      window.setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1000);
    } catch {
      { const msg="Something went wrong. Please try again."; setError(msg); toast.error(msg); }
      setIsLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-red-50 px-4 py-10 dark:bg-zinc-950">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-center text-sm font-semibold tracking-wide text-red-600 uppercase">
          Blood Donation Platform
        </p>
        <h1 className="mt-2 text-center text-2xl font-bold text-zinc-900 sm:text-3xl dark:text-white">
          Create an account
        </h1>
        <p className="mt-2 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Register as a donor and help save lives.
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

          <div>
            <label htmlFor="name" className={labelClass}>
              Name
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              placeholder="Your full name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="email" className={labelClass}>
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className={inputClass}
            />
          </div>

          {/* Optional profile avatar (ImageBB) */}
          <div>
            <label htmlFor="avatar" className={labelClass}>
              Profile Avatar <span className="text-zinc-400">(optional)</span>
            </label>
            <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-start">
              {avatarPreview ? (
                <Image
                  src={avatarPreview}
                  alt="Avatar preview"
                  width={96}
                  height={96}
                  unoptimized
                  className="h-24 w-24 shrink-0 rounded-full border border-zinc-200 object-cover"
                />
              ) : (
                <span className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-red-50 text-xs font-semibold text-red-600">
                  No image
                </span>
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  ref={avatarInputRef}
                  id="avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  disabled={isLoading || isUploadingAvatar}
                  className="w-full cursor-pointer text-sm text-zinc-700 file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-red-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-red-700 hover:file:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60 dark:text-zinc-300"
                />
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  JPEG, PNG, or WebP. Maximum 5 MB. Optional — you can
                  register without an image.
                </p>
                {avatarFile && !avatarUrl && (
                  <button
                    type="button"
                    onClick={handleAvatarUpload}
                    disabled={isUploadingAvatar || isLoading}
                    className="rounded-lg border border-red-600 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isUploadingAvatar ? "Uploading..." : "Upload Avatar"}
                  </button>
                )}
                {avatarFile && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={isUploadingAvatar || isLoading}
                    className="block text-sm font-medium text-zinc-500 underline transition hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    Remove image
                  </button>
                )}
              </div>
            </div>
            {avatarError && (
              <p
                role="alert"
                className="mt-3 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-950 dark:text-red-300"
              >
                {avatarError}
              </p>
            )}
            {avatarSuccess && (
              <p className="mt-3 rounded-lg bg-green-50 px-4 py-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-300">
                {avatarSuccess}
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <PasswordInput
              id="password"
              label="Password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={password}
              onChange={setPassword}
            />
            <PasswordInput
              id="confirmPassword"
              label="Confirm Password"
              autoComplete="new-password"
              placeholder="Repeat your password"
              value={confirmPassword}
              onChange={setConfirmPassword}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bloodGroup" className={labelClass}>
                Blood Group <span className="text-zinc-400">(optional)</span>
              </label>
              <select
                id="bloodGroup"
                value={bloodGroup}
                onChange={(event) => setBloodGroup(event.target.value)}
                className={inputClass}
              >
                <option value="">Select blood group</option>
                {bloodGroups.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="district" className={labelClass}>
                District <span className="text-zinc-400">(optional)</span>
              </label>
              <DistrictSelect
                id="district"
                value={district}
                onChange={(value) => {
                  setDistrict(value);
                  // A new district invalidates the previous upazila choice.
                  setUpazila("");
                }}
                placeholder="Select your district"
                className={inputClass}
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="upazila" className={labelClass}>
                Upazila <span className="text-zinc-400">(optional)</span>
              </label>
              <UpazilaSelect
                id="upazila"
                district={district}
                value={upazila}
                onChange={setUpazila}
                placeholder="Select your upazila"
                className={inputClass}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || isUploadingAvatar}
            className="w-full rounded-lg bg-red-600 px-4 py-2.5 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUploadingAvatar
              ? "Uploading avatar..."
              : isLoading
                ? "Creating account..."
                : "Create account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-red-600 hover:underline">
            Login
          </Link>
        </p>
      </div>
    </main>
  );
}
