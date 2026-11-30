/** Consumer app release hosted outside git and the Vercel bundle. */
export const ANDROID_APK_VERSION = "1.0.0";
export const ANDROID_APK_TAG = `android-v${ANDROID_APK_VERSION}`;
export const ANDROID_APK_FILENAME = `trazim-${ANDROID_APK_VERSION}.apk`;

const REPO = "djonovic/trazim";

/** Used when the GitHub releases API is unavailable. */
export const ANDROID_APK_FALLBACK_URL = `https://github.com/${REPO}/releases/download/${ANDROID_APK_TAG}/${ANDROID_APK_FILENAME}`;

type ReleaseAsset = { name?: string; browser_download_url?: string };
type Release = {
  tag_name?: string;
  draft?: boolean;
  prerelease?: boolean;
  assets?: ReleaseAsset[];
};

/**
 * Download URL of the newest published `android-v*` release asset.
 * The route at /preuzmi/android redirects here.
 */
export async function latestAndroidApkUrl(): Promise<string> {
  try {
    const response = await fetch(
      `https://api.github.com/repos/${REPO}/releases?per_page=20`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "trazim.me",
        },
        next: { revalidate: 3600 },
      },
    );
    if (!response.ok) return ANDROID_APK_FALLBACK_URL;
    const releases = (await response.json()) as Release[];
    for (const release of releases) {
      if (release.draft || release.prerelease) continue;
      if (!release.tag_name?.startsWith("android-v")) continue;
      const asset = release.assets?.find((item) => item.name?.endsWith(".apk"));
      if (asset?.browser_download_url) return asset.browser_download_url;
    }
  } catch {
    // Fall through to the known release.
  }
  return ANDROID_APK_FALLBACK_URL;
}
