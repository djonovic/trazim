"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { updateEmailPref } from "@/app/actions/account";
import { cn } from "@/lib/utils";

export function EmailPrefToggle({
  field,
  initial,
  label,
  hint,
}: {
  field: "email_new_inquiries" | "email_inquiry_replies" | "email_messages";
  initial: boolean;
  label: string;
  hint: string;
}) {
  const t = useTranslations("EmailPrefs");
  const [on, setOn] = useState(initial);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !on;
    setOn(next);
    setError(false);
    startTransition(async () => {
      const res = await updateEmailPref(field, next);
      if (!res.ok) {
        setOn(!next);
        setError(true);
      }
    });
  }

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-1">
        <p className="font-medium">{label}</p>
        <p className="text-sm text-muted-foreground">{hint}</p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t("error")}
          </p>
        )}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label={label}
        disabled={pending}
        onClick={toggle}
        className="flex shrink-0 flex-col items-center gap-1 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
      >
        <span
          className={cn(
            "relative h-7 w-12 rounded-full transition-colors",
            on ? "bg-primary" : "bg-border",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 size-6 rounded-full bg-white shadow transition-transform",
              on ? "translate-x-5" : "translate-x-0.5",
            )}
          />
        </span>
        <span className="text-xs font-medium text-muted-foreground">
          {on ? t("on") : t("off")}
        </span>
      </button>
    </div>
  );
}
