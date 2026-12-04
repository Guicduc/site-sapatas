// Feed de produtos do Google Merchant Center (RSS 2.0 com o namespace g:), publicado em
// /feeds/google-merchant.xml. Cada item e uma pagina de medida (lib/measure-pages.js): preco
// fixo por item, com a mesma medida, cor e parede que a pagina mostra e o configurador cobra.
// O Merchant Center exige que o preco da pagina de destino seja igual ao do feed.
//
// Frete e prazo de manuseio ficam configurados na conta do Merchant Center, nao no feed: o
// frete e cotado por CEP no checkout. Ver docs/ops/merchant-center.md.

import { absoluteUrl } from "./structured-data.js";

const GOOGLE_PRODUCT_CATEGORY = "Hardware > Hardware Accessories";

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function tag(name, value) {
  return `<${name}>${escapeXml(value)}</${name}>`;
}

export function buildMerchantFeedItem(page, { siteUrl, brand }) {
  const [mainImage, ...extraImages] = (page.images || []).map((image) => absoluteUrl(image.src, siteUrl));
  const fields = [
    tag("g:id", page.sku),
    tag("g:title", page.heading),
    tag("g:description", `${page.description} ${page.uses}`),
    tag("g:link", absoluteUrl(page.url, siteUrl)),
    ...(mainImage ? [tag("g:image_link", mainImage)] : []),
    ...extraImages.slice(0, 10).map((image) => tag("g:additional_image_link", image)),
    tag("g:availability", "in_stock"),
    tag("g:price", `${Number(page.priceBrl).toFixed(2)} BRL`),
    tag("g:brand", brand.name),
    tag("g:condition", "new"),
    tag("g:identifier_exists", "no"),
    tag("g:mpn", page.sku),
    tag("g:google_product_category", GOOGLE_PRODUCT_CATEGORY),
    tag("g:product_type", `Ponteiras > ${page.familyName}`),
    tag("g:item_group_id", page.familySlug),
    tag("g:color", page.color),
    tag("g:material", page.material),
    tag("g:size", page.label),
    tag("g:max_handling_time", page.leadTimeDays)
  ];

  return `<item>${fields.join("")}</item>`;
}

export function buildMerchantFeed(pages, { siteUrl, brand }) {
  const items = pages.map((page) => buildMerchantFeedItem(page, { siteUrl, brand })).join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "<channel>",
    tag("title", `${brand.name} - ponteiras por medida`),
    tag("link", absoluteUrl("/medidas", siteUrl)),
    tag("description", brand.description),
    items,
    "</channel>",
    "</rss>"
  ].join("\n");
}
