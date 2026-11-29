export const REVIEW_PHOTO_BUCKET = "review-photos" as const;
export const REVIEW_PHOTO_LIMIT = 5;
export const REVIEW_PHOTO_MAX_EDGE = 1600;
export const REVIEW_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
/** A week. Callers that cache the URL refresh it well before this. */
export const REVIEW_PHOTO_URL_TTL = 60 * 60 * 24 * 7;

export function photoUrl(
  supabaseUrl: string,
  storagePath: string,
  bucket: "business-photos" | "review-photos" = "business-photos",
) {
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${storagePath}`;
}

/**
 * Signed URLs for a private review-photos bucket. `fallback` is the public
 * object URL, used when signing fails so a photo still shows if the bucket
 * has not been made private yet.
 */
export async function signedReviewPhotoUrls(
  createSignedUrls: (
    paths: string[],
    expiresIn: number,
  ) => PromiseLike<{
    data: { path: string | null; signedUrl: string | null }[] | null;
  }>,
  paths: string[],
  fallback: (path: string) => string,
) {
  const unique = [...new Set(paths.filter(Boolean))];
  const urls = new Map<string, string>();
  if (unique.length) {
    try {
      const { data } = await createSignedUrls(unique, REVIEW_PHOTO_URL_TTL);
      for (const row of data ?? []) {
        if (row.path && row.signedUrl) urls.set(row.path, row.signedUrl);
      }
    } catch {
      // Signing is best-effort. The fallback below covers each missing path.
    }
  }
  for (const path of unique) {
    if (!urls.has(path)) urls.set(path, fallback(path));
  }
  return urls;
}
