import { NextResponse } from "next/server";
import { latestAndroidApkUrl } from "@/lib/android-release";

// Look up the newest release on each request so a new APK does not need a
// site deploy. The file stays on GitHub, not in git or the Vercel bundle.
export const dynamic = "force-dynamic";

// The asset is uploaded as application/vnd.android.package-archive.
export async function GET() {
  return NextResponse.redirect(await latestAndroidApkUrl(), 307);
}

export async function HEAD() {
  return GET();
}
