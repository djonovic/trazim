"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Inbox pages don't hold a realtime channel. Coming back to the tab reloads. */
export function RefreshOnFocus() {
  const router = useRouter();
  useEffect(() => {
    const onChange = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, [router]);
  return null;
}
