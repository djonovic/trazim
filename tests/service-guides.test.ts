// Hand-written SEO guides: every popular service, three locales, no copied
// competitor names. Run: node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON tests/service-guides.test.ts

import assert from "node:assert/strict";
import { POPULAR_SERVICE_SLUGS } from "../src/lib/popular.ts";
import {
  buildGuideCopy,
  FALLBACK,
  guideWhere,
  SERVICE_GUIDES,
} from "../src/lib/seo/service-guides.ts";

const locales = ["sr-Latn-ME", "en", "ru"] as const;

for (const slug of POPULAR_SERVICE_SLUGS) {
  const guide = SERVICE_GUIDES[slug];
  assert.ok(guide, `missing guide for ${slug}`);
  for (const locale of locales) {
    const copy = guide[locale];
    assert.ok(copy.intro.includes("{where}"), `${slug} ${locale} intro`);
    const sentences = copy.intro.split(/(?<=[.!?])\s+/).filter(Boolean);
    assert.ok(
      sentences.length >= 2 && sentences.length <= 3,
      `${slug} ${locale} intro has ${sentences.length} sentences`,
    );
    assert.ok(
      copy.faq.length >= 4 && copy.faq.length <= 5,
      `${slug} ${locale} faq ${copy.faq.length}`,
    );
    assert.ok(copy.prices.length >= 4, `${slug} ${locale} prices`);
    for (const row of copy.prices) {
      assert.ok(row.min > 0 && row.max >= row.min, `${slug} ${row.label}`);
      assert.ok(row.label.length > 0 && row.unit.length > 0);
    }
    for (const item of copy.faq) {
      assert.ok(item.q.endsWith("?"), item.q);
      assert.ok(item.a.length > 40, item.q);
    }
    const blob = JSON.stringify(copy);
    assert.equal(/kosnica/i.test(blob), false, slug);
    assert.equal(blob.includes("{service}"), false, `${slug} leftover token`);
  }
}

const meBlob = JSON.stringify(
  Object.values(SERVICE_GUIDES).map((guide) => guide["sr-Latn-ME"]),
);
for (const word of ["gde", "dete", "mleko", "lepo", "tko"]) {
  assert.equal(
    new RegExp(`\\b${word}\\b`, "i").test(meBlob),
    false,
    `ekavian or non-ME word: ${word}`,
  );
}

const podgorica = buildGuideCopy({
  locale: "sr-Latn-ME",
  slug: "vodoinstalater",
  serviceName: "Vodoinstalater",
  where: "u Podgorici",
  dbDescription: "Tekst iz baze koji ne smije da se prikaže.",
  dbFaq: [
    { q: "Pitanje iz baze?", a: "Odgovor iz baze koji je dovoljno dug." },
  ],
});
assert.match(podgorica.intro, /pouzdanog vodoinstalatera u Podgorici/);
assert.equal(podgorica.intro.includes("Tekst iz baze"), false);
assert.equal(
  podgorica.faq.some((item) => item.q.startsWith("Pitanje iz baze")),
  false,
);
assert.ok(podgorica.prices && podgorica.prices.length >= 4);

const fallback = buildGuideCopy({
  locale: "sr-Latn-ME",
  slug: "staklorezac",
  serviceName: "Staklorezac",
  where: "u Baru",
  dbDescription: "Siječe staklo po mjeri.",
  dbFaq: [
    { q: "Dolazi li na ugradnju?", a: "Neki dolaze da izmjere i ugrade." },
  ],
});
assert.match(fallback.intro, /^Staklorezac u Baru/);
assert.match(fallback.intro, /Siječe staklo po mjeri/);
assert.equal(fallback.prices, null);
assert.equal(fallback.faq[0]?.q, "Dolazi li na ugradnju?");

const empty = buildGuideCopy({
  locale: "en",
  slug: "unknown-service",
  serviceName: "Glazier",
  where: "in Bar",
  dbDescription: null,
  dbFaq: [],
});
assert.match(empty.intro, /Glazier/);
assert.match(empty.intro, /in Bar/);
assert.equal(empty.faq.length, FALLBACK.en.faq.length);
assert.equal(
  empty.faq.some((item) => item.q.includes("{") || item.a.includes("{")),
  false,
);

assert.equal(guideWhere("sr-Latn-ME", null), "u Crnoj Gori");
assert.equal(guideWhere("en", "Budva"), "in Budva");
assert.equal(guideWhere("ru", "Будва"), "в г. Будва");
assert.equal(guideWhere("sr-Latn-ME", "na Cetinju"), "na Cetinju");

console.log(
  `service guides ok (${POPULAR_SERVICE_SLUGS.length} services, ${locales.length} locales)`,
);
