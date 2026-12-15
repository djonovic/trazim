import type { ReactNode } from "react";
import { Faq, type FaqItem } from "@/components/common/faq";
import { Section } from "@/components/common/section";
import type { Locale } from "@/i18n/routing";
import { formatEur } from "@/lib/format";
import type { GuidePrice } from "@/lib/seo/service-guides";

/** Intro, approximate prices and FAQ, rendered under the business list. */
export function ServiceSeo({
  aboutTitle,
  intro,
  pricesTitle,
  pricesDisclaimer,
  pricesFallback,
  prices,
  locale,
  jobLabel,
  rangeLabel,
  faqTitle,
  faq,
  children,
}: {
  aboutTitle: string;
  intro: string;
  pricesTitle: string;
  pricesDisclaimer: string;
  pricesFallback: string;
  prices: GuidePrice[] | null;
  locale: Locale;
  jobLabel: string;
  rangeLabel: string;
  faqTitle: string;
  faq: FaqItem[];
  children?: ReactNode;
}) {
  return (
    <>
      <Section id="o-usluzi" title={aboutTitle}>
        <p className="max-w-prose leading-relaxed text-muted-foreground">
          {intro}
        </p>
      </Section>
      <Section id="okvirne-cijene" title={pricesTitle}>
        {prices && prices.length > 0 ? (
          <div className="max-w-3xl space-y-3">
            <div className="overflow-x-auto rounded-2xl border bg-white">
              <table className="w-full text-left text-[15px]">
                <thead className="bg-muted/60 text-sm text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      {jobLabel}
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-3 text-right font-semibold"
                    >
                      {rangeLabel}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {prices.map((row) => (
                    <tr key={row.label}>
                      <td className="px-4 py-3">{row.label}</td>
                      <td className="px-4 py-3 text-right">
                        <span className="whitespace-nowrap">
                          {formatEur(row.min, locale)}–
                          {formatEur(row.max, locale)}
                        </span>
                        <span className="text-muted-foreground">
                          {" "}
                          · {row.unit}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {pricesDisclaimer}
            </p>
          </div>
        ) : (
          <p className="max-w-prose leading-relaxed text-muted-foreground">
            {pricesFallback}
          </p>
        )}
      </Section>
      {faq.length > 0 && (
        <Section id="cesta-pitanja" title={faqTitle}>
          <Faq items={faq} />
        </Section>
      )}
      {children}
    </>
  );
}
