import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  transpilePackages: ["@trazim/shared"],
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co" }],
    formats: ["image/avif", "image/webp"],
    // Card thumbs are 112px; 320 covers that slot at a high device pixel ratio
    // without jumping to the next default width.
    imageSizes: [48, 64, 96, 128, 256, 320, 384],
  },
};

export default withNextIntl(nextConfig);
