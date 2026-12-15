import assert from "node:assert/strict";
import test from "node:test";

import sitemap from "../app/sitemap.js";
import { buildViewItemEvent } from "../lib/analytics.js";
import {
  getCategoryBySlug as getClientCategoryBySlug,
  getFormat as getClientFormat
} from "../lib/client-configurator-data.js";
import { calculateClientPricePreview } from "../lib/client-pricing-preview.js";
import {
  calculatePriceBreakdown,
  getCategoryBySlug,
  getFormat,
  getInitialValues
} from "../lib/configurator-data.js";
import { buildConfiguratorHref, parsePrefillValues } from "../lib/configurator-prefill.js";
import { buildConfiguratorViewItem, withPrefill } from "../lib/configurator-view-item.js";
import { getMeasurePagesForFamily, measurePages } from "../lib/measure-pages.js";
import { buildMerchantFeed } from "../lib/merchant-feed.js";
import { withBrandSuffix } from "../lib/page-metadata.js";
import { brand, families, familyPriceReferences, getFamilyBySlug, siteUrl } from "../lib/site-data.js";
import { buildMeasureProductJsonLd } from "../lib/structured-data.js";

function searchParamsFromHref(href) {
  return Object.fromEntries(new URL(href, siteUrl).searchParams.entries());
}

test("paginas de medida tem slug, SKU e title unicos dentro dos limites", () => {
  const slugs = measurePages.map((page) => page.slug);
  const skus = measurePages.map((page) => page.sku);
  const titles = measurePages.map((page) => page.title.toLowerCase());

  assert.equal(new Set(slugs).size, slugs.length);
  assert.equal(new Set(skus).size, skus.length);
  assert.equal(new Set(titles).size, titles.length);

  for (const page of measurePages) {
    assert.match(page.slug, /^[a-z0-9-]+$/);
    assert.ok(withBrandSuffix(page.title).length <= 60, `${page.slug}: title longo`);
    assert.ok(page.description.length >= 70 && page.description.length <= 155, `${page.slug}: description fora do limite`);
    assert.ok(page.uses, `${page.slug}: sem texto de uso`);
    assert.ok(getFamilyBySlug(page.familySlug), `${page.slug}: familia inexistente`);
  }
});

test("cada familia oferece a medida do preco de referencia e mostra apenas medidas aplicaveis", () => {
  for (const family of families) {
    const reference = familyPriceReferences[family.slug];
    const page = getMeasurePagesForFamily(family.slug).find((item) =>
      Object.entries(reference.values).every(([key, value]) => item.values[key] === value)
    );
    assert.ok(page, `Falta a medida de referencia de ${family.slug}`);
    assert.equal(page.priceBrl, family.priceFromBrl, family.slug);
    assert.equal(page.productCategory, family.productCategory);
    assert.ok(page.measurements.length > 0);
    assert.equal(Boolean(page.innerSpan), Boolean(page.values.paredeTubo));
    assert.doesNotMatch(JSON.stringify([page.measurements, page.innerSpan, page.lead]), /NaN|undefined/);
  }
});

test("preco da pagina de medida e o mesmo que o motor do servidor cobra", () => {
  for (const page of measurePages) {
    const format = getFormat(getCategoryBySlug(page.categorySlug), page.formatSlug);
    const values = { ...getInitialValues(format), ...page.measures };
    const breakdown = calculatePriceBreakdown(format, values, 1);

    assert.ok(breakdown.pricingAvailable, `${page.slug}: sem preco`);
    assert.equal(page.priceBrl, breakdown.unitPriceBrl, `${page.slug}: preco divergente`);
    assert.ok(page.priceBrl > 0);
  }
});

test("o link do configurador reabre exatamente a medida da pagina", () => {
  for (const page of measurePages) {
    const format = getFormat(getCategoryBySlug(page.categorySlug), page.formatSlug);
    const params = searchParamsFromHref(page.configuratorHref);

    assert.equal(params.formato, page.formatSlug);
    assert.deepEqual(parsePrefillValues(format, params), page.measures, page.slug);
  }
});

test("parsePrefillValues ignora valores invalidos e combinacoes impossiveis", () => {
  const format = getFormat(getCategoryBySlug("ponteira-interna-tubo"), "quadrado");

  assert.deepEqual(parsePrefillValues(format, {}), {});
  assert.deepEqual(parsePrefillValues(format, { tamanhoBaseX: "abc" }), {});
  assert.deepEqual(parsePrefillValues(format, { tamanhoBaseX: "999" }), {});
  assert.deepEqual(parsePrefillValues(format, { tamanhoBaseX: "20", outro: "5" }), { tamanhoBaseX: 20 });
  assert.deepEqual(parsePrefillValues(format, { tamanhoBaseX: "22,5" }), { tamanhoBaseX: 22.5 });
  assert.deepEqual(parsePrefillValues(format, { tamanhoBaseX: ["30", "40"] }), { tamanhoBaseX: 30 });
  // Vao interno abaixo do minimo de 5 mm: nada e aplicado.
  assert.deepEqual(parsePrefillValues(format, { tamanhoBaseX: "8", tamanhoBaseY: "8", paredeTubo: "3" }), {});
  assert.equal(
    buildConfiguratorHref("ponteira-interna-tubo", "quadrado", { tamanhoBaseX: 20 }),
    "/configurar/ponteira-interna-tubo?formato=quadrado&tamanhoBaseX=20"
  );
});

test("sitemap e paginas de familia cobrem todas as medidas", () => {
  const urls = new Set(sitemap().map((entry) => entry.url));

  assert.ok(urls.has(`${siteUrl}/medidas`));

  for (const page of measurePages) {
    assert.ok(urls.has(`${siteUrl}${page.url}`), `sitemap sem ${page.url}`);
    assert.ok(getMeasurePagesForFamily(page.familySlug).includes(page));
  }
});

test("JSON-LD e feed do Merchant Center usam o preco e o SKU da pagina", () => {
  const feed = buildMerchantFeed(measurePages, { siteUrl, brand });

  assert.match(feed, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.equal((feed.match(/<item>/g) || []).length, measurePages.length);

  for (const page of measurePages) {
    const jsonLd = buildMeasureProductJsonLd(page, { siteUrl, brand });

    assert.equal(jsonLd.offers["@type"], "Offer");
    assert.equal(jsonLd.offers.price, page.priceBrl);
    assert.equal(jsonLd.offers.priceCurrency, "BRL");
    assert.equal(jsonLd.sku, page.sku);
    assert.equal(jsonLd.url, `${siteUrl}${page.url}`);

    assert.ok(feed.includes(`<g:id>${page.sku}</g:id>`), `feed sem ${page.sku}`);
    assert.ok(feed.includes(`<g:link>${siteUrl}${page.url}</g:link>`), `feed sem link de ${page.slug}`);
  }

  assert.ok(feed.includes(`<g:price>${measurePages[0].priceBrl.toFixed(2)} BRL</g:price>`));
  // Aspas da polegada (7/8") precisam estar escapadas no XML.
  assert.doesNotMatch(feed, /7\/8"/);
});

test("feed do Merchant: imagem principal e a foto do produto da oferta e sem MPN", () => {
  const feed = buildMerchantFeed(measurePages, { siteUrl, brand });
  const items = feed.split("<item>").slice(1);

  assert.equal(items.length, measurePages.length);
  assert.doesNotMatch(feed, /<g:mpn>/);
  assert.doesNotMatch(feed, /\.mp4/);

  measurePages.forEach((page, index) => {
    const item = items[index];
    const format = getFormat(getCategoryBySlug(page.categorySlug), page.formatSlug);
    const productVisual = format.visuals.find((visual) => visual.role === "product");

    assert.ok(productVisual, `${page.slug}: formato sem foto product`);
    assert.equal(page.images[0].src, productVisual.src, `${page.slug}: foto principal nao e a do produto`);
    assert.ok(
      item.includes(`<g:image_link>${siteUrl}${productVisual.src}</g:image_link>`),
      `${page.slug}: g:image_link diferente da foto do produto`
    );
    assert.ok(item.includes("<g:identifier_exists>no</g:identifier_exists>"));
    assert.ok(item.includes(`<g:brand>${brand.name}</g:brand>`));
    assert.ok(item.includes(`<g:max_handling_time>${page.leadTimeDays}</g:max_handling_time>`));
    assert.ok(Number.isInteger(page.leadTimeDays) && page.leadTimeDays >= 7);
    const grouped = getMeasurePagesForFamily(page.familySlug).length > 1;
    assert.equal(item.includes(`<g:item_group_id>${page.familySlug}</g:item_group_id>`), grouped);
    assert.ok(item.includes(`<g:product_type>${page.productCategory} &gt; `));
    assert.ok(item.includes(`<g:price>${page.priceBrl.toFixed(2)} BRL</g:price>`));
    assert.ok(page.sku.length <= 50, `${page.slug}: g:id acima do limite do Merchant`);

    const jsonLd = buildMeasureProductJsonLd(page, { siteUrl, brand });
    assert.equal(jsonLd.category, page.productCategory);
    assert.equal(jsonLd.size, page.label);
    assert.equal(jsonLd.mpn, undefined);
    assert.equal(jsonLd.image[0], `${siteUrl}${productVisual.src}`);
  });
});

test("feed do Merchant: variantes do mesmo grupo diferem pelo tamanho", () => {
  const groups = new Map();

  for (const page of measurePages) {
    const group = groups.get(page.familySlug) || [];
    group.push(page);
    groups.set(page.familySlug, group);
  }

  for (const [familySlug, pages] of groups) {
    const sizes = pages.map((page) => page.label);
    assert.equal(new Set(sizes).size, sizes.length, `${familySlug}: tamanho repetido no grupo`);
    assert.equal(new Set(pages.map((page) => page.color)).size, 1);
    assert.equal(new Set(pages.map((page) => page.material)).size, 1);
  }

  const duplicated = [measurePages[0], { ...measurePages[0], slug: "copia" }];
  assert.throws(() => buildMerchantFeed(duplicated, { siteUrl, brand }), /repetem cor, material e tamanho/);
});

test("view_item do configurador usa o preco e o SKU do prefill da pagina de medida", () => {
  for (const page of measurePages) {
    const category = getClientCategoryBySlug(page.categorySlug);
    const format = getClientFormat(category, page.formatSlug);
    const prefill = {
      formatSlug: page.formatSlug,
      values: parsePrefillValues(format, searchParamsFromHref(page.configuratorHref))
    };
    const viewItem = buildConfiguratorViewItem(category, format, prefill);

    assert.equal(viewItem.unitPriceBrl, page.priceBrl, `${page.slug}: preco do view_item diverge`);
    assert.equal(viewItem.sku, page.sku, `${page.slug}: SKU do view_item diverge`);

    const event = buildViewItemEvent(viewItem);
    assert.equal(event.value, page.priceBrl);
    assert.equal(event.items[0].price, page.priceBrl);
    assert.equal(event.items[0].item_variant, page.sku);
    assert.equal(event.items[0].quantity, 1);
  }
});

test("view_item volta aos valores padrao quando o formato nao e o do prefill", () => {
  const page = measurePages.find((item) => item.formatSlug === "quadrado");
  const category = getClientCategoryBySlug(page.categorySlug);
  const square = getClientFormat(category, "quadrado");
  const round = getClientFormat(category, "redondo");
  const prefill = { formatSlug: "quadrado", values: page.measures };

  assert.deepEqual(withPrefill(round, prefill), getInitialValues(round));
  assert.deepEqual(withPrefill(square, null), getInitialValues(square));

  const defaults = buildConfiguratorViewItem(category, round, prefill);
  const preview = calculateClientPricePreview(round, getInitialValues(round), 1);
  assert.equal(defaults.unitPriceBrl, preview.unitPriceBrl);
  assert.deepEqual(defaults.values, getInitialValues(round));
});
