import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Platform } from "react-native";
import type { Database } from "@trazim/shared";
import { appConfig } from "@/config";

const { supabaseUrl, supabaseAnonKey } = appConfig();

const memory = new Map<string, string>();

const storage = {
  getItem: (key: string) => {
    if (Platform.OS === "web" && typeof window === "undefined") {
      return memory.get(key) ?? null;
    }
    return AsyncStorage.getItem(key);
  },
  setItem: (key: string, value: string) => {
    if (Platform.OS === "web" && typeof window === "undefined") {
      memory.set(key, value);
      return;
    }
    return AsyncStorage.setItem(key, value);
  },
  removeItem: (key: string) => {
    if (Platform.OS === "web" && typeof window === "undefined") {
      memory.delete(key);
      return;
    }
    return AsyncStorage.removeItem(key);
  },
};

export const isConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient<Database> | null = isConfigured
  ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        // Google returns a code. Magic-link mail still appends token_hash.
        flowType: "pkce",
      },
    })
  : null;

export function db() {
  if (!supabase) throw new Error("config");
  return supabase;
}

export function photoBase() {
  return appConfig().supabaseUrl;
}
