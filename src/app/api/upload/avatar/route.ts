import { NextResponse } from "next/server";

// This Route Handler runs only on the server, so IMGBB_API_KEY stays
// secret here and is never sent to the browser.

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5 MB

type ImgbbResponse = {
  data?: {
    // Direct image link (ends with .jpg/.png/.webp) — this is what we show
    url?: string;
    display_url?: string;
  };
};

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid upload request." },
      { status: 400 },
    );
  }

  const file = formData.get("image");

  // --- Validate the file on the server (never trust the browser only) ---
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please select an image to upload." },
      { status: 400 },
    );
  }
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG, PNG, and WebP images are allowed." },
      { status: 400 },
    );
  }
  if (file.size === 0) {
    return NextResponse.json(
      { error: "The selected image is empty." },
      { status: 400 },
    );
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return NextResponse.json(
      { error: "Image must be 5 MB or smaller." },
      { status: 400 },
    );
  }

  const apiKey = process.env.IMGBB_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Image upload is not configured on the server." },
      { status: 500 },
    );
  }

  // --- Forward the image to ImageBB (server-side only) ---
  const imageBbForm = new FormData();
  imageBbForm.append("image", file);

  try {
    const response = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey)}`,
      { method: "POST", body: imageBbForm },
    );

    const data = (await response.json().catch(() => null)) as ImgbbResponse | null;
    // Prefer the direct image URL so the avatar image itself is shown,
    // not an ImageBB page link.
    const url = data?.data?.url || data?.data?.display_url;

    if (!response.ok || !url) {
      return NextResponse.json(
        { error: "Image upload failed. Please try again." },
        { status: 502 },
      );
    }

    // Return only the uploaded image URL — nothing else is stored in MongoDB.
    return NextResponse.json({ url });
  } catch {
    return NextResponse.json(
      { error: "Image upload failed. Please try again." },
      { status: 502 },
    );
  }
}
