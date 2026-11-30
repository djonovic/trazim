import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SetAlternates } from "@/components/layout/alternates";
import { PasswordForm } from "@/components/panel/password-form";
import { getPathname, Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { requireUser } from "@/lib/auth/session";
import { localePaths } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/panel/lozinka">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Panel",
  });
  return { title: t("passwordTitle"), robots: { index: false, follow: false } };
}

export default async function ChangePasswordPage({
  params,
}: PageProps<"/[locale]/panel/lozinka">) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  setRequestLocale(locale);
  await requireUser(locale, getPathname({ locale, href: "/panel/lozinka" }));
  const t = await getTranslations({ locale, namespace: "Panel" });

  return (
    <main className="mx-auto max-w-md space-y-6 px-4 py-10">
      <SetAlternates paths={localePaths("/panel/lozinka")} />
      <header className="space-y-2">
        <h1 className="text-3xl font-extrabold tracking-tight">
          {t("passwordTitle")}
        </h1>
        <Link href="/panel" className="text-sm font-semibold text-primary">
          {t("title")}
        </Link>
      </header>
      <div className="rounded-2xl border bg-white p-6">
        <PasswordForm />
      </div>
    </main>
  );
}
