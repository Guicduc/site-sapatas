// Feed de produtos do Google Merchant Center (RSS 2.0 com o namespace g:), publicado em
// /feeds/google-merchant.xml. Cada item e uma pagina de medida (lib/measure-pages.js): preco
// fixo de 1 unidade, com as mesmas medidas e cor que a pagina mostra e o configurador cobra.
// O Merchant Center exige que o preco da pagina de destino seja igual ao do feed.
//
// Decisoes (especificacao de dados de produto do Merchant Center):
// - Identificadores: a peca e feita sob medida, sem GTIN e sem codigo de fabricante de catalogo.
//   Envia g:brand e g:identifier_exists=no e NAO envia g:mpn: o SKU da configuracao (g:id) nao e
//   um MPN, e brand+MPN junto com identifier_exists=no e contraditorio.
// - Imagem principal: a foto "product" do formato da oferta (ver offerImages em measure-pages),
//   nunca a foto de familia com varias pecas e cores.
// - Agrupamento: g:item_group_id = familia com varias ofertas; as variantes diferem por g:size
//   (a medida) e repetem cor e material. assertVariantGroups barra o build se duas ofertas do
//   mesmo grupo ficarem com os mesmos atributos de variante.
// - g:max_handling_time: prazo de producao de 1 unidade em dias uteis (piso de 7, inclui
//   embalagem e postagem), o mesmo do configurador e da pagina.
// - Frete nao vai no feed: e cotado por CEP no checkout e configurado na conta do Merchant
//   Center. Ver docs/ops/merchant-center.md.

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

function handlingDays(page) {
  const days = Number(page.leadTimeDays);

  if (!Number.isInteger(days) || days < 0) {
    throw new Error(`Feed do Merchant: prazo de manuseio invalido em ${page.slug}.`);
  }

  return days;
}

/** Garante que ofertas do mesmo item_group_id tenham atributos de variante distintos. */
export function assertVariantGroups(pages) {
  const seen = new Map();

  for (const page of pages) {
    const key = [page.familySlug, page.color, page.material, page.label].join("|").toLowerCase();

    if (seen.has(key)) {
      throw new Error(
        `Feed do Merchant: ${seen.get(key)} e ${page.slug} repetem cor, material e tamanho no grupo ${page.familySlug}.`
      );
    }

    seen.set(key, page.slug);
  }
}

export function buildMerchantFeedItem(page, { siteUrl, brand, grouped }) {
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
    tag("g:google_product_category", GOOGLE_PRODUCT_CATEGORY),
    tag("g:product_type", `${page.productCategory} > ${page.familyName}`),
    ...(grouped ? [tag("g:item_group_id", page.familySlug)] : []),
    tag("g:color", page.color),
    tag("g:material", page.material),
    tag("g:size", page.label),
    tag("g:max_handling_time", handlingDays(page))
  ];

  return `<item>${fields.join("")}</item>`;
}

export function buildMerchantFeed(pages, { siteUrl, brand }) {
  assertVariantGroups(pages);
  const familySizes = new Map();
  for (const { familySlug } of pages) {
    familySizes.set(familySlug, (familySizes.get(familySlug) || 0) + 1);
  }
  const items = pages.map((page) => buildMerchantFeedItem(page, {
    siteUrl,
    brand,
    grouped: familySizes.get(page.familySlug) > 1
  })).join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">',
    "<channel>",
    tag("title", `${brand.name} - ponteiras e sapatas por medida`),
    tag("link", absoluteUrl("/medidas", siteUrl)),
    tag("description", brand.description),
    items,
    "</channel>",
    "</rss>"
  ].join("\n");
}
