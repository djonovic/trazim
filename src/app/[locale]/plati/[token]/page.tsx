import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SetAlternates } from "@/components/layout/alternates";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { localePaths } from "@/lib/seo/metadata";
import { checkoutForPaymentToken } from "@/lib/payments/payment-link";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/plati/[token]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Pay",
  });
  return { title: t("title"), robots: { index: false, follow: false } };
}

export default async function PaymentLinkPage({
  params,
  searchParams,
}: PageProps<"/[locale]/plati/[token]">) {
  const { locale: raw, token } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  const query = await searchParams;
  const t = await getTranslations({ locale, namespace: "Pay" });
  const cancelled = query.otkazano === "1";

  if (!cancelled) {
    const result = await checkoutForPaymentToken(token, locale);
    if (result.ok) redirect(result.url);
    const key =
      result.error === "payments_off" ||
      result.error === "not_active" ||
      result.error === "full" ||
      result.error === "held" ||
      result.error === "missing"
        ? result.error
        : "generic";
    return (
      <main className="mx-auto max-w-md space-y-4 px-4 py-16 text-center">
        <SetAlternates
          paths={localePaths({
            pathname: "/plati/[token]",
            params: { token },
          })}
        />
        <h1 className="text-3xl font-extrabold tracking-tight">{t("title")}</h1>
        <p className="text-muted-foreground">{t(key)}</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md space-y-4 px-4 py-16 text-center">
      <SetAlternates
        paths={localePaths({
          pathname: "/plati/[token]",
          params: { token },
        })}
      />
      <h1 className="text-3xl font-extrabold tracking-tight">
        {t("cancelledTitle")}
      </h1>
      <p className="text-muted-foreground">{t("cancelledText")}</p>
      <Link
        href={{ pathname: "/plati/[token]", params: { token } }}
        className="inline-flex h-11 items-center rounded-full bg-primary px-5 font-semibold text-primary-foreground"
      >
        {t("retry")}
      </Link>
    </main>
  );
}
