import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { ExpoConfig } from "expo/config";
import {
  brand,
  resolveSupabasePublicConfig,
} from "../../packages/shared/public-config.cjs";

function loadEnv(file: string) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (!/^[A-Z0-9_]+$/.test(key) || process.env[key]) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnv(resolve(__dirname, "../../.env"));
loadEnv(resolve(__dirname, "../../.env.local"));
loadEnv(resolve(__dirname, ".env"));

const { supabaseUrl, supabaseAnonKey } = resolveSupabasePublicConfig({
  expoUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
  expoKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  nextUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  nextKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
});
const siteUrl =
  process.env.EXPO_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://trazim.me";

const config: ExpoConfig = {
  name: "Tražim Biz",
  slug: "trazim-biz",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/images/icon.png",
  scheme: "trazimbiz",
  userInterfaceStyle: "light",
  ios: {
    bundleIdentifier: "me.trazim.biz",
    supportsTablet: true,
    icon: "./assets/images/icon.png",
  },
  android: {
    package: "me.trazim.biz",
    adaptiveIcon: {
      backgroundColor: brand.primaryDark,
      foregroundImage: "./assets/images/android-icon-foreground.png",
      monochromeImage: "./assets/images/android-icon-monochrome.png",
    },
  },
  web: {
    output: "static",
    favicon: "./assets/images/favicon.png",
  },
  plugins: [
    "expo-router",
    "expo-notifications",
    [
      "expo-splash-screen",
      {
        backgroundColor: brand.primaryDark,
        image: "./assets/images/splash-icon.png",
        imageWidth: 260,
      },
    ],
    [
      "expo-image-picker",
      {
        photosPermission:
          "Tražim Biz adds photos you choose to your business profile.",
      },
    ],
  ],
  experiments: {
    typedRoutes: false,
  },
  extra: {
    supabaseUrl,
    supabaseAnonKey,
    siteUrl,
  },
};

export default config;
