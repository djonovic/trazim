import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SetAlternates } from "@/components/layout/alternates";
import type { Locale } from "@/i18n/routing";
import { localePaths } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/plati/hvala">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Pay",
  });
  return { title: t("thanksTitle"), robots: { index: false, follow: false } };
}

export default async function PaymentThanksPage({
  params,
}: PageProps<"/[locale]/plati/hvala">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Pay",
  });

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-16 text-center">
      <SetAlternates paths={localePaths("/plati/hvala")} />
      <h1 className="text-3xl font-extrabold tracking-tight">
        {t("thanksTitle")}
      </h1>
      <p className="text-muted-foreground">{t("thanksText")}</p>
    </main>
  );
}
