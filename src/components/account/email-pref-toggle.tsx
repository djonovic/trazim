"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { updateEmailPref } from "@/app/actions/account";
import { Switch } from "@/components/ui/switch";

export function EmailPrefToggle({
  field,
  initial,
  label,
  hint,
}: {
  field:
    | "email_new_inquiries"
    | "email_inquiry_replies"
    | "email_messages"
    | "push_new_inquiries"
    | "push_inquiry_replies"
    | "push_messages";
  initial: boolean;
  label: string;
  hint: string;
}) {
  const t = useTranslations("EmailPrefs");
  const id = useId();
  const hintId = `${id}-hint`;
  const [on, setOn] = useState(initial);
  const [error, setError] = useState(false);
  const [pending, startTransition] = useTransition();

  function onCheckedChange(next: boolean) {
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
      <div className="min-w-0 flex-1 space-y-1">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <p id={hintId} className="text-sm text-muted-foreground">
          {hint}
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {t("error")}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-center gap-1">
        <Switch
          id={id}
          checked={on}
          onCheckedChange={onCheckedChange}
          disabled={pending}
          aria-describedby={hintId}
        />
        <span className="text-xs font-medium text-muted-foreground">
          {on ? t("on") : t("off")}
        </span>
      </div>
    </div>
  );
}
