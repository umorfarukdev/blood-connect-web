import { NextResponse } from "next/server";

const ALLOWED_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB

function getString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export async function POST(request: Request) {
  try {
    // Note: intentionally not session-gated — the register page uploads the
    // avatar BEFORE sign-up. The ImgBB key stays server-side either way.
    const formData = await request.formData();
    const file = formData.get("image");

    // Validate file
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image." },
        { status: 400 },
      );
    }

    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP are allowed." },
        { status: 400 },
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "Image file is empty." },
        { status: 400 },
      );
    }

    if (file.size > MAX_IMAGE_SIZE) {
      return NextResponse.json(
        { error: "Image must be 5 MB or smaller." },
        { status: 400 },
      );
    }

    // ImgBB API key is server-only — it never reaches the browser
    const apiKey = process.env.IMGBB_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ImgBB is not configured." },
        { status: 500 },
      );
    }

    // Upload to ImgBB (its API accepts the file in a form field named "image")
    const uploadData = new FormData();
    uploadData.set("image", file);

    const uploadResponse = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
      { method: "POST", body: uploadData },
    );

    const payload: unknown = await uploadResponse.json();

    let url: string | undefined;
    if (
      typeof payload === "object" &&
      payload !== null &&
      "success" in payload &&
      payload.success === true &&
      "data" in payload &&
      typeof payload.data === "object" &&
      payload.data !== null &&
      "url" in payload.data
    ) {
      url =
        getString(payload.data.url) ??
        ("display_url" in payload.data
          ? getString(payload.data.display_url)
          : undefined);
    }

    if (!uploadResponse.ok || !url) {
      return NextResponse.json(
        { error: "Image upload failed. Please try again." },
        { status: 502 },
      );
    }

    // Return the direct HTTPS image URL
    return NextResponse.json({
      success: true,
      url,
    });
  } catch (error) {
    // Message only - a raw fetch error could embed the request URL, which
    // carries the ImgBB key as a query parameter.
    console.error(
      "ImgBB avatar upload error:",
      error instanceof Error ? error.message : "unknown error",
    );

    return NextResponse.json(
      { error: "Image upload failed. Please try again." },
      { status: 502 },
    );
  }
}
