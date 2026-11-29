import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { ConversationSummary } from "@/lib/queries/messages";

function when(locale: Locale, iso: string) {
  const tag = locale === "sr-Latn-ME" ? "sr-Latn" : locale;
  return new Intl.DateTimeFormat(tag, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export async function ConversationList({
  locale,
  rows,
  empty,
  role,
}: {
  locale: Locale;
  rows: ConversationSummary[];
  empty: string;
  role: "user" | "business";
}) {
  const t = await getTranslations({ locale, namespace: "Messages" });
  const visible = rows.filter(
    (row) => row.role === role && row.last_message_at,
  );
  if (!visible.length) {
    return <p className="text-muted-foreground">{empty}</p>;
  }
  return (
    <ul className="divide-y rounded-2xl border bg-white">
      {visible.map((row) => {
        const title =
          role === "user"
            ? row.business_name
            : row.user_name.trim() || t("someone");
        return (
          <li key={row.id}>
            <Link
              href={{ pathname: "/poruke/[id]", params: { id: row.id } }}
              className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted"
            >
              <span className="min-w-0 space-y-0.5">
                <span className="flex items-center gap-2 font-semibold">
                  {title}
                  {row.unread > 0 && (
                    <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground tabular-nums">
                      {row.unread}
                    </span>
                  )}
                </span>
                {role === "business" && (
                  <span className="block text-xs text-muted-foreground">
                    {row.business_name}
                  </span>
                )}
                <span className="block truncate text-sm text-muted-foreground">
                  {row.last_message_body}
                </span>
              </span>
              {row.last_message_at && (
                <time
                  dateTime={row.last_message_at}
                  className="shrink-0 text-xs text-muted-foreground"
                >
                  {when(locale, row.last_message_at)}
                </time>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
