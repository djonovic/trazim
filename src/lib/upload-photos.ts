"use client";

import { REVIEW_PHOTO_MAX_BYTES, REVIEW_PHOTO_MAX_EDGE } from "@trazim/shared";
import { createClient } from "@/lib/supabase/client";

const BUSINESS_MAX_BYTES = 10 * 1024 * 1024;

const REVIEW_TYPES = /^image\/(jpeg|png|webp|heic|heif)$/i;
const REVIEW_EXT = /\.(jpe?g|png|webp|heic|heif)$/i;

/** JPG, PNG, WEBP, or HEIC (including a file whose browser left the type empty). */
export function isReviewImage(file: File) {
  return REVIEW_TYPES.test(file.type) || REVIEW_EXT.test(file.name);
}

function isHeic(file: Blob, name = "") {
  const type = file.type.toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    /\.heic$/i.test(name) ||
    /\.heif$/i.test(name)
  );
}

/** Safari decodes HEIC itself. Other browsers go through heic2any. */
async function decodable(file: File): Promise<Blob | null> {
  if (!isHeic(file, file.name)) return file;
  try {
    const bitmap = await createImageBitmap(file);
    bitmap.close();
    return file;
  } catch {
    try {
      const loaded = await import("heic2any");
      const convert = loaded.default;
      const out = await convert({
        blob: file,
        toType: "image/jpeg",
        quality: 0.9,
      });
      return Array.isArray(out) ? (out[0] ?? null) : out;
    } catch {
      return null;
    }
  }
}

/** Downscales the long edge to 1600px and re-encodes as WebP under maxBytes. */
async function toWebp(file: File, maxBytes: number) {
  const source = await decodable(file);
  if (!source) return null;
  try {
    const bitmap = await createImageBitmap(source);
    const scale = Math.min(
      1,
      REVIEW_PHOTO_MAX_EDGE / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      return null;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    let quality = 0.85;
    while (quality >= 0.45) {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality),
      );
      if (blob && blob.size <= maxBytes) return { blob, width, height };
      quality = Math.round((quality - 0.15) * 100) / 100;
    }
    return null;
  } catch {
    // Formats the browser still can't decode.
    return null;
  }
}

/**
 * Uploads into {bucket}/{folderId}/ and returns the storage paths:
 * business-photos/{businessId} (owner only, for addPhotos()) or
 * review-photos/{reviewId} (review author only, for addReviewPhotos()).
 * Files that can't be decoded (e.g. HEIC outside Safari, when conversion
 * fails) or fail to upload are skipped, so callers compare the result's
 * length with files.length to report them.
 */
export async function uploadPhotos(
  folderId: string,
  files: File[],
  onProgress?: (done: number, total: number) => void,
  bucket: "business-photos" | "review-photos" = "business-photos",
) {
  const supabase = createClient();
  const maxBytes =
    bucket === "review-photos" ? REVIEW_PHOTO_MAX_BYTES : BUSINESS_MAX_BYTES;
  const uploaded: {
    path: string;
    width: number | null;
    height: number | null;
  }[] = [];
  let done = 0;
  for (const file of files) {
    const image = await toWebp(file, maxBytes);
    if (image) {
      const path = `${folderId}/${crypto.randomUUID()}.webp`;
      const { error } = await supabase.storage
        .from(bucket)
        .upload(path, image.blob, {
          contentType: "image/webp",
          cacheControl: "31536000",
        });
      if (!error)
        uploaded.push({ path, width: image.width, height: image.height });
    }
    onProgress?.(++done, files.length);
  }
  return uploaded;
}

/**
 * Removes files uploaded by uploadPhotos() when saving their rows failed, so
 * they don't sit unused in storage. Best effort: a failure here is ignored.
 */
export async function discardUploads(
  uploaded: { path: string }[],
  bucket: "business-photos" | "review-photos" = "business-photos",
) {
  if (!uploaded.length) return;
  await createClient()
    .storage.from(bucket)
    .remove(uploaded.map((u) => u.path))
    .catch(() => null);
}
