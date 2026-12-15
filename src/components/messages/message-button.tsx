"use client";

import { Loader2, MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { openConversation } from "@/app/actions/messages";
import { useAuth } from "@/components/auth/auth-provider";
import { useRouter } from "@/i18n/navigation";
import { trackContactClick } from "@/lib/analytics";
import { cn } from "@/lib/utils";

export function MessageButton({
  businessId,
  ownerId,
  slug,
  className,
}: {
  businessId: string;
  ownerId: string | null;
  slug: string;
  className?: string;
}) {
  const t = useTranslations("Profile");
  const tm = useTranslations("Messages");
  const { user, ready, openLogin } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (user && ownerId && user.id === ownerId) return null;

  function open() {
    if (!ready || pending) return;
    trackContactClick(slug, "message");
    if (!user) {
      openLogin({
        title: t("messageLoginTitle"),
        description: t("messageLoginText"),
      });
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await openConversation(businessId);
      if (!result.ok) {
        setError(result.error === "own" ? tm("ownBusiness") : tm("openError"));
        return;
      }
      router.push({ pathname: "/poruke/[id]", params: { id: result.id } });
    });
  }

  return (
    <div className={cn("space-y-1.5", className)}>
      <button
        type="button"
        onClick={open}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border bg-white px-4 text-sm font-semibold hover:border-primary/40"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden />
        ) : (
          <MessageCircle className="size-4" aria-hidden />
        )}
        {t("message")}
      </button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
