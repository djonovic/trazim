import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { z } from "zod";
import { confirmUnsubscribe } from "@/app/actions/email";
import { SetAlternates } from "@/components/layout/alternates";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { parseUnsubscribeKind } from "@/lib/email/unsubscribe";
import { rememberRequestLocale } from "@/lib/email/locale";
import { localePaths } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/odjava-mejlova/[token]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Unsubscribe",
  });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function UnsubscribePage({
  params,
  searchParams,
}: PageProps<"/[locale]/odjava-mejlova/[token]">) {
  const { locale: raw, token } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  await rememberRequestLocale();
  const t = await getTranslations({ locale, namespace: "Unsubscribe" });
  const query = await searchParams;
  const kind = parseUnsubscribeKind(
    typeof query.k === "string" ? query.k : null,
  );
  const status =
    query.status === "done" || query.status === "invalid" ? query.status : null;
  const tokenOk = z.uuid().safeParse(token).success;
  const ready = tokenOk && kind != null;

  return (
    <main className="mx-auto max-w-lg space-y-6 px-4 py-16">
      <SetAlternates
        paths={localePaths({
          pathname: "/odjava-mejlova/[token]",
          params: { token },
        })}
      />
      <h1 className="text-3xl font-extrabold tracking-tight">{t("title")}</h1>
      {status === "done" ? (
        <div className="space-y-2 rounded-2xl border bg-white p-6">
          <p className="font-medium">{t("done")}</p>
          <p className="text-sm text-muted-foreground">{t("doneHint")}</p>
        </div>
      ) : status === "invalid" || !ready || !kind ? (
        <p className="rounded-2xl border bg-white p-6 text-muted-foreground">
          {t("invalid")}
        </p>
      ) : (
        <form
          action={confirmUnsubscribe}
          className="space-y-4 rounded-2xl border bg-white p-6"
        >
          <p>
            {kind === "inquiry_new"
              ? t("leadNew")
              : kind === "inquiry_reply"
                ? t("leadReply")
                : t("leadMessage")}
          </p>
          <input type="hidden" name="token" value={token} />
          <input type="hidden" name="kind" value={kind} />
          <input type="hidden" name="locale" value={locale} />
          <button
            type="submit"
            className="inline-flex h-11 items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground"
          >
            {t("confirm")}
          </button>
        </form>
      )}
      <Link href="/" className="inline-block font-semibold text-primary">
        {t("home")}
      </Link>
    </main>
  );
}
