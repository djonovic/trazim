import { setRequestLocale } from "next-intl/server";
import { NewBusinessForm } from "@/components/admin/new-business-form";
import type { Locale } from "@/i18n/routing";
import { tr } from "@/lib/i18n-fields";
import { requireAdmin } from "@/lib/auth/session";
import { getTaxonomy } from "@/lib/queries/taxonomy";

export const metadata = { title: "Novi biznis" };

export default async function NewBusinessAdmin({
  params,
}: PageProps<"/[locale]/admin/novi">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireAdmin(locale as Locale);
  const { services, cities } = await getTaxonomy();
  const byName = (a: { name: string }, b: { name: string }) =>
    a.name.localeCompare(b.name, "sr");
  const serviceOptions = services
    .map((s) => ({ id: s.id, name: tr(s, "name", "sr-Latn-ME") }))
    .sort(byName);
  const cityOptions = [...cities]
    .sort(
      (a, b) =>
        Number(a.parent_city_id != null) - Number(b.parent_city_id != null) ||
        tr(a, "name", "sr-Latn-ME").localeCompare(
          tr(b, "name", "sr-Latn-ME"),
          "sr",
        ),
    )
    .map((c) => ({ id: c.id, name: tr(c, "name", "sr-Latn-ME") }));

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <header className="space-y-1">
        <h1 className="text-3xl font-extrabold tracking-tight">Novi biznis</h1>
        <p className="text-muted-foreground">
          Otvara odobren profil i nalog sa korisničkim imenom. Lozinka se
          pokazuje jednom, u SMS-u ispod.
        </p>
      </header>
      <NewBusinessForm services={serviceOptions} cities={cityOptions} />
    </div>
  );
}
