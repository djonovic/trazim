"use client";

import { Loader2, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { markConversationRead, sendMessage } from "@/app/actions/messages";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ChatMessage, ConversationSummary } from "@/lib/queries/messages";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

function stamp(locale: Locale, iso: string) {
  const tag = locale === "sr-Latn-ME" ? "sr-Latn" : locale;
  return new Intl.DateTimeFormat(tag, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function Thread({
  locale,
  conversation,
  initialMessages,
  userId,
}: {
  locale: Locale;
  conversation: ConversationSummary;
  initialMessages: ChatMessage[];
  userId: string;
}) {
  const t = useTranslations("Messages");
  const supabase = useMemo(() => createClient(), []);
  const [messages, setMessages] = useState(initialMessages);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const title =
    conversation.role === "user"
      ? conversation.business_name
      : conversation.user_name.trim() || t("someone");

  useEffect(() => {
    markConversationRead(conversation.id);
  }, [conversation.id]);

  useEffect(() => {
    const box = scroller.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [messages.length]);

  useEffect(() => {
    const channel = supabase
      .channel(`messages:${conversation.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversation.id}`,
        },
        (payload) => {
          const row = payload.new as ChatMessage;
          if (!row?.id) return;
          setMessages((current) =>
            current.some((item) => item.id === row.id)
              ? current
              : [...current, row],
          );
          if (row.sender_id !== userId) markConversationRead(conversation.id);
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversation.id, supabase, userId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const text = body.trim();
    if (!text || pending) return;
    if (text.length > 2000) {
      setError(t("tooLong"));
      return;
    }
    setPending(true);
    setError(null);
    const result = await sendMessage(conversation.id, text);
    setPending(false);
    if (!result.ok) {
      setError(
        t(
          result.error === "limit"
            ? "limit"
            : result.error === "invalid"
              ? "tooLong"
              : "sendError",
        ),
      );
      return;
    }
    setBody("");
    setMessages((current) =>
      current.some((item) => item.id === result.message.id)
        ? current
        : [...current, result.message],
    );
  }

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] flex-col overflow-hidden rounded-2xl border bg-white">
      <header className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold">{title}</h1>
          {conversation.role === "business" && (
            <p className="truncate text-xs text-muted-foreground">
              {conversation.business_name}
            </p>
          )}
        </div>
        <Link
          href={
            conversation.role === "user"
              ? {
                  pathname: "/b/[slug]",
                  params: { slug: conversation.business_slug },
                }
              : "/panel"
          }
          className="shrink-0 text-sm font-semibold text-primary"
        >
          {conversation.role === "user" ? t("viewProfile") : t("backToPanel")}
        </Link>
      </header>
      <div
        ref={scroller}
        className="flex flex-1 flex-col gap-2 overflow-y-auto px-4 py-4"
      >
        {messages.length === 0 ? (
          <p className="m-auto max-w-xs text-center text-sm text-muted-foreground">
            {t("emptyThread")}
          </p>
        ) : (
          messages.map((message) => {
            const mine = message.sender_id === userId;
            return (
              <div
                key={message.id}
                className={cn("flex", mine ? "justify-end" : "justify-start")}
              >
                <div
                  className={cn(
                    "max-w-[80%] rounded-2xl px-3.5 py-2",
                    mine
                      ? "rounded-br-md bg-primary text-primary-foreground"
                      : "rounded-bl-md bg-muted",
                  )}
                >
                  <p className="text-[15px] whitespace-pre-wrap">
                    {message.body}
                  </p>
                  <time
                    dateTime={message.created_at}
                    className={cn(
                      "mt-1 block text-[11px]",
                      mine
                        ? "text-primary-foreground/75"
                        : "text-muted-foreground",
                    )}
                  >
                    {stamp(locale, message.created_at)}
                  </time>
                </div>
              </div>
            );
          })
        )}
      </div>
      <form onSubmit={submit} className="flex items-end gap-2 border-t p-3">
        <label className="sr-only" htmlFor="message-body">
          {t("placeholder")}
        </label>
        <textarea
          id="message-body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder={t("placeholder")}
          className="max-h-32 min-h-11 flex-1 resize-none rounded-xl border bg-white px-3 py-2.5 text-[15px] outline-none focus:border-primary"
        />
        <button
          type="submit"
          disabled={pending || body.trim().length === 0}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-4 font-semibold text-primary-foreground disabled:opacity-50"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Send className="size-4" aria-hidden />
          )}
          {t("send")}
        </button>
      </form>
      {error && (
        <p role="alert" className="px-4 pb-3 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
