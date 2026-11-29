import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Thread } from "@/components/messages/thread";
import { SetAlternates } from "@/components/layout/alternates";
import { getPathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { requireUser } from "@/lib/auth/session";
import { listMessages, listMyConversations } from "@/lib/queries/messages";
import { localePaths } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/poruke/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Messages",
  });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function ConversationPage({
  params,
}: PageProps<"/[locale]/poruke/[id]">) {
  const { locale: raw, id } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const path = getPathname({
    locale,
    href: { pathname: "/poruke/[id]", params: { id } },
  });
  const user = await requireUser(locale, path);
  const rows = await listMyConversations();
  const conversation = rows.find((row) => row.id === id);
  if (!conversation) notFound();
  const messages = await listMessages(id);

  return (
    <main className="mx-auto max-w-2xl px-4 py-6">
      <SetAlternates
        paths={localePaths({ pathname: "/poruke/[id]", params: { id } })}
      />
      <Thread
        locale={locale}
        conversation={conversation}
        initialMessages={messages}
        userId={user.id}
      />
    </main>
  );
}
