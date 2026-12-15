import { siteUrl } from "@/lib/env";
import { sitemapIndex } from "../sitemaps/sitemap";

// Sitemap index. lastmod is the newest URL in that file, not the time this
// handler ran, so a rebuild does not pretend every sitemap changed.
export const revalidate = 3600;

export async function GET() {
  const sections = await sitemapIndex();
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sections
  .map((section) => {
    const loc = new URL(`/sitemaps/sitemap/${section.id}.xml`, siteUrl);
    return `  <sitemap><loc>${loc}</loc><lastmod>${section.lastmod}</lastmod></sitemap>`;
  })
  .join("\n")}
</sitemapindex>
`;
  return new Response(body, {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
}
