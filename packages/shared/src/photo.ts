export function photoUrl(
  supabaseUrl: string,
  storagePath: string,
  bucket: "business-photos" | "review-photos" = "business-photos",
) {
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${storagePath}`;
}
