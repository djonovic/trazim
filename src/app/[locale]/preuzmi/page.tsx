import { setRequestLocale } from "next-intl/server";
import { SetAlternates } from "@/components/layout/alternates";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { localePaths, pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale as Locale;
  return pageMetadata({
    locale,
    paths: localePaths("/preuzmi"),
    title: "Preuzmi Android aplikaciju",
    description:
      "Preuzmi Tražim za Android. Instalacija traži dozvolu za nepoznate izvore.",
    // Install instructions, not a local-search page.
    noindex: true,
  });
}

export default async function PreuzmiPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = (await params).locale as Locale;
  setRequestLocale(locale);

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <SetAlternates paths={localePaths("/preuzmi")} />
      <header className="space-y-4">
        <h1 className="text-3xl font-extrabold tracking-tight text-balance sm:text-4xl">
          Preuzmi Android aplikaciju
        </h1>
        <p className="text-lg text-pretty text-muted-foreground">
          Tražim za Android. Datoteka se instalira van Play prodavnice, pa
          telefon traži dozvolu.
        </p>
      </header>
      <p className="leading-relaxed text-pretty">
        Prije instalacije u podešavanjima Androida dozvoli instalaciju iz
        nepoznatih izvora. Kada preuzmeš datoteku, otvori je i potvrdi. Ako
        preglednik blokira instalaciju, dozvoli je za taj preglednik ili za
        datoteke.
      </p>
      <Link
        href="/preuzmi/android"
        className="inline-flex h-12 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground hover:bg-primary/90"
      >
        Preuzmi Android aplikaciju
      </Link>
    </main>
  );
}
