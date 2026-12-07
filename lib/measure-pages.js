// Paginas de medida popular em /medidas/[slug] ("ponteira para metalon 20x20", "ponteira 7/8").
//
// Por que existem: quem busca ponteira ja sabe a medida do tubo, e essas buscas de cauda longa
// tem menos concorrencia do que "ponteira interna" (docs/seo/keyword-research.md, clusters 2, 3
// e 8). Cada pagina tem dados proprios: preco do motor para aquela medida, vao interno, tabela de
// preco por parede e link para o configurador ja preenchido. O mesmo item alimenta o feed do
// Merchant Center (app/feeds/google-merchant.xml), que exige preco fixo por item e a pagina
// mostrando esse preco.
//
// Regras:
// - Precos e SKUs saem de calculatePriceBreakdown/buildConfigurationSku (o motor que reprecifica
//   o pedido no servidor), com a cor padrao e os valores padrao do formato para o que nao for
//   medida do tubo. Nada e digitado a mao.
// - Medida em polegada usa o diametro externo exato (7/8" = 22,23 mm); o texto deixa claro que a
//   peca e feita pela medida real informada.
// - Sem tabela de chapa x espessura (retirada a pedido em 2026-11): a parede aparece em mm.
// - Oblongo: o nome segue o costume do mercado (menor x maior, "20x47"); no configurador a
//   largura (X) e a maior medida e a altura (Y) a menor. Textos da pagina usam a ordem do nome.
// - Title ate 49 caracteres (o sufixo " | Baseforma" completa 60) e description ate 155;
//   test/measure-pages.test.js confere.

import {
  buildConfigurationSku,
  calculateLeadTime,
  calculatePriceBreakdown,
  getCategoryBySlug,
  getFormat,
  getInitialValues,
  validateConfiguration
} from "./configurator-data.js";
import { buildConfiguratorHref } from "./configurator-prefill.js";
import { getConfiguratorVisuals } from "./product-visuals.js";
import { getFamilyBySlug } from "./site-data.js";

const MM_PER_INCH = 25.4;

// Paredes mostradas na tabela "preco por parede". Valores em mm, dentro do limite do
// configurador (0,8 a 8 mm); as que deixam menos de 5 mm de vao sao omitidas.
const wallOptionsMm = [0.9, 1.2, 1.5, 2, 3];

function inchToMm(inches) {
  return Math.round(inches * MM_PER_INCH * 100) / 100;
}

const metalon = (width, height, extra) => ({
  familySlug: "sapata-tubo-quadrado",
  categorySlug: "ponteira-interna-tubo",
  formatSlug: "quadrado",
  shape: width === height ? "metalon-quadrado" : "metalon-retangular",
  measures: { tamanhoBaseX: width, tamanhoBaseY: height },
  ...extra
});

const roundTube = (inchLabel, inches, extra) => ({
  familySlug: "sapata-tubo-redondo",
  categorySlug: "ponteira-interna-tubo",
  formatSlug: "redondo",
  shape: "tubo-redondo",
  inchLabel,
  measures: { diametroBase: inchToMm(inches) },
  ...extra
});

// oblong(altura, largura): "20x47" = 20 mm de altura (menor) x 47 mm de largura (maior).
const oblong = (height, width, extra) => ({
  familySlug: "sapata-tubo-oblongo",
  categorySlug: "ponteira-interna-tubo",
  formatSlug: "oblongo",
  shape: "tubo-oblongo",
  measures: { tamanhoBaseX: width, tamanhoBaseY: height },
  ...extra
});

const definitions = [
  metalon(20, 20, {
    slug: "ponteira-metalon-20x20",
    label: "Metalon 20x20",
    title: "Ponteira para metalon 20x20 sob medida",
    heading: "Ponteira interna para metalon 20x20",
    description:
      "Ponteira interna para metalon 20x20 em TPU, feita para a parede do seu tubo. Preço por unidade, sem pedido mínimo e com 4 cores.",
    uses: "A medida mais procurada de metalon: pé de mesa de apoio, banqueta, rack, estante industrial e grade.",
    note: "Em 20x20, a parede faz muita diferença: com parede de 1,5 mm sobra um vão de 17 mm; com 0,9 mm, 18,2 mm. A ponteira pronta de prateleira escolhe uma delas por você."
  }),
  metalon(25, 25, {
    slug: "ponteira-metalon-25x25",
    label: "Metalon 25x25",
    title: "Ponteira para metalon 25x25 sob medida",
    heading: "Ponteira interna para metalon 25x25",
    description:
      "Ponteira interna para metalon 25x25 feita na medida da parede do tubo, em TPU. Compre a partir de 1 unidade, em preto, branco, cinza ou marrom.",
    uses: "Banquetas, cadeiras de serralheria, mesas de centro e estruturas leves de metalon."
  }),
  metalon(30, 30, {
    slug: "ponteira-metalon-30x30",
    label: "Metalon 30x30",
    title: "Ponteira para metalon 30x30 sob medida",
    heading: "Ponteira interna para metalon 30x30",
    description:
      "Ponteira interna para metalon 30x30 em TPU, sob medida para a parede do seu tubo. Preço na hora, sem pedido mínimo, 4 cores.",
    uses: "Pé de mesa de jantar e de escritório, bancada, aparador e estante de metalon."
  }),
  metalon(40, 40, {
    slug: "ponteira-metalon-40x40",
    label: "Metalon 40x40",
    title: "Ponteira para metalon 40x40 sob medida",
    heading: "Ponteira interna para metalon 40x40",
    description:
      "Ponteira interna para metalon 40x40 feita para a parede real do seu tubo, em TPU. Sem pedido mínimo, em preto, branco, cinza ou marrom.",
    uses: "Mesas de jantar e bancadas com pé de metalon mais robusto, bases de balcão e estruturas de serralheria."
  }),
  metalon(50, 50, {
    slug: "ponteira-metalon-50x50",
    label: "Metalon 50x50",
    title: "Ponteira para metalon 50x50 sob medida",
    heading: "Ponteira interna para metalon 50x50",
    description:
      "Ponteira interna para metalon 50x50 em TPU, sob medida para a parede do tubo. Compre a partir de 1 peça, com preço calculado na hora.",
    uses: "Pé de mesa de reunião, bancada de trabalho, base de balcão e estruturas pesadas."
  }),
  metalon(30, 20, {
    slug: "ponteira-metalon-30x20",
    label: "Metalon 30x20",
    title: "Ponteira para metalon 30x20 sob medida",
    heading: "Ponteira interna para metalon retangular 30x20",
    description:
      "Ponteira interna para metalon retangular 30x20 (20x30) em TPU, feita para a parede do seu tubo. Sem pedido mínimo, 4 cores.",
    uses: "Cadeiras e banquetas de metalon retangular, pés de rack e de aparador."
  }),
  metalon(40, 20, {
    slug: "ponteira-metalon-40x20",
    label: "Metalon 40x20",
    title: "Ponteira para metalon 40x20 sob medida",
    heading: "Ponteira interna para metalon retangular 40x20",
    description:
      "Ponteira interna para metalon retangular 40x20 (20x40) sob medida, em TPU. Preço por unidade e sem pedido mínimo.",
    uses: "Pés de mesa e de bancada em perfil retangular, estantes e estruturas de serralheria."
  }),
  metalon(50, 30, {
    slug: "ponteira-metalon-50x30",
    label: "Metalon 50x30",
    title: "Ponteira para metalon 50x30 sob medida",
    heading: "Ponteira interna para metalon retangular 50x30",
    description:
      "Ponteira interna para metalon retangular 50x30 (30x50) em TPU, feita para a parede do seu tubo. Compre a partir de 1 unidade.",
    uses: "Pés de mesa de jantar e de escritório em perfil retangular, bancadas e bases de balcão."
  }),
  roundTube("5/8\"", 5 / 8, {
    slug: "ponteira-tubo-5-8",
    label: "Tubo 5/8\"",
    title: "Ponteira para tubo 5/8\" (15,88 mm) sob medida",
    heading: "Ponteira interna para tubo redondo 5/8\"",
    description:
      "Ponteira interna para tubo redondo 5/8\" (15,88 mm) em TPU, feita para a parede do seu tubo. Sem pedido mínimo, 4 cores.",
    uses: "Cadeiras tubulares leves, banquetas e estruturas finas de tubo redondo."
  }),
  roundTube("3/4\"", 3 / 4, {
    slug: "ponteira-tubo-3-4",
    label: "Tubo 3/4\"",
    title: "Ponteira para tubo 3/4\" (19,05 mm) sob medida",
    heading: "Ponteira interna para tubo redondo 3/4\"",
    description:
      "Ponteira interna para tubo redondo 3/4\" (19,05 mm) sob medida, em TPU. Para cadeira de ferro e tubular, a partir de 1 unidade.",
    uses: "Cadeira de ferro, cadeira tubular e banqueta: é uma das medidas mais comuns em reposição de ponteira de cadeira."
  }),
  roundTube("7/8\"", 7 / 8, {
    slug: "ponteira-tubo-7-8",
    label: "Tubo 7/8\"",
    title: "Ponteira para tubo 7/8\" (22,23 mm) sob medida",
    heading: "Ponteira interna para tubo redondo 7/8\"",
    description:
      "Ponteira interna para tubo 7/8\" (22,23 mm) em TPU, feita para a parede do seu tubo. Para cadeira tubular e mesa, sem pedido mínimo.",
    uses: "A medida mais procurada de ponteira para cadeira tubular, também usada em mesas e banquetas."
  }),
  roundTube("1\"", 1, {
    slug: "ponteira-tubo-1-polegada",
    label: "Tubo 1\"",
    title: "Ponteira para tubo 1\" (25,4 mm) sob medida",
    heading: "Ponteira interna para tubo redondo 1\"",
    description:
      "Ponteira interna para tubo redondo de 1 polegada (25,4 mm) em TPU, sob medida para a parede do tubo. Sem pedido mínimo, 4 cores.",
    uses: "Cadeiras, mesas e banquetas de tubo redondo de 1 polegada."
  }),
  roundTube("1 1/4\"", 1.25, {
    slug: "ponteira-tubo-1-1-4",
    label: "Tubo 1 1/4\"",
    title: "Ponteira para tubo 1 1/4\" (31,75 mm) sob medida",
    heading: "Ponteira interna para tubo redondo 1 1/4\"",
    description:
      "Ponteira interna para tubo 1 1/4\" (31,75 mm) em TPU, feita para a parede do seu tubo. Para cadeira de área externa e mesa.",
    uses: "Cadeiras de área externa, mesas e banquetas com tubo redondo mais grosso."
  }),
  roundTube("1 1/2\"", 1.5, {
    slug: "ponteira-tubo-1-1-2",
    label: "Tubo 1 1/2\"",
    title: "Ponteira para tubo 1 1/2\" (38,1 mm) sob medida",
    heading: "Ponteira interna para tubo redondo 1 1/2\"",
    description:
      "Ponteira interna para tubo redondo 1 1/2\" (38,1 mm) sob medida, em TPU. Para mesa, bancada e estrutura, a partir de 1 unidade.",
    uses: "Pés de mesa e de bancada, estruturas e pés centrais de tubo redondo."
  }),
  oblong(16, 30, {
    slug: "ponteira-oblonga-16x30",
    label: "Oblongo 16x30",
    title: "Ponteira oblonga 16x30 sob medida",
    heading: "Ponteira interna para tubo oblongo 16x30",
    description:
      "Ponteira interna para tubo oblongo (oval) 16x30 em TPU, feita para a parede do seu tubo. A medida mais comum em cadeiras, sem pedido mínimo.",
    uses: "A medida mais comum de tubo oblongo em cadeiras e mesas; é difícil achar pronta em outras paredes."
  }),
  oblong(20, 47, {
    slug: "ponteira-oblonga-20x47",
    label: "Oblongo 20x47",
    title: "Ponteira oblonga 20x47 sob medida",
    heading: "Ponteira interna para tubo oblongo 20x47",
    description:
      "Ponteira interna para tubo oblongo (oval) 20x47 sob medida, em TPU. Medida rara de achar pronta; compre a partir de 1 unidade.",
    uses: "Cadeiras e mesas com perfil oblongo largo, comum em móveis de linha e em reposição."
  })
];

function formatMm(value) {
  return Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function innerSpanText(format, values) {
  const wall = Number(values.paredeTubo || 0);
  const inner = (value) => formatMm(value - 2 * wall);

  if (format.slug === "redondo") {
    return `${inner(values.diametroBase)} mm de diâmetro`;
  }

  // Mesma ordem do nome da medida: metalon "largura x altura", oblongo "altura x largura".
  if (format.slug === "oblongo") {
    return `${inner(values.tamanhoBaseY)} x ${inner(values.tamanhoBaseX)} mm`;
  }

  return `${inner(values.tamanhoBaseX)} x ${inner(values.tamanhoBaseY)} mm`;
}

function externalMeasureText(definition) {
  const { measures } = definition;

  if (definition.formatSlug === "redondo") {
    return `${definition.inchLabel} (${formatMm(measures.diametroBase)} mm de diâmetro externo)`;
  }

  if (definition.formatSlug === "oblongo") {
    return `${measures.tamanhoBaseY} x ${measures.tamanhoBaseX} mm (altura x largura, por fora)`;
  }

  return `${measures.tamanhoBaseX} x ${measures.tamanhoBaseY} mm (largura x altura, por fora)`;
}

// Limite do configurador dito do jeito certo para cada formato (tubo redondo nao tem "lado").
const sizeLimitTexts = {
  redondo: "até 150 mm de diâmetro",
  quadrado: "até 150 mm por lado",
  oblongo: "até 150 mm em cada sentido"
};

export function getSizeLimitText(formatSlug) {
  return sizeLimitTexts[formatSlug] || "até 150 mm";
}

// Fotos mostradas na pagina. Metalon retangular: a foto "product" e de uma peca quadrada, entao
// a galeria abre pela foto da familia, que mostra pecas retangulares (a mais proxima que existe).
// O feed e o JSON-LD continuam com a foto "product" como principal (ver offerImages).
function displayImages(definition, images) {
  if (definition.shape !== "metalon-retangular") {
    return images;
  }

  const family = images.find((image) => image.type === "family");

  return family ? [family, ...images.filter((image) => image !== family)] : images;
}

// Fotos da oferta: primeiro a foto "product" do formato/variante que a medida usa (a mesma que o
// configurador mostra), depois as demais. A primeira vira g:image_link no feed do Merchant
// Center e a primeira imagem do JSON-LD; a foto de familia (varias pecas e cores) nao serve
// como foto principal de uma oferta de 1 unidade. Sem foto de produto, cai na galeria da familia.
function offerImages(categorySlug, formatSlug, values, familyImages = []) {
  const visuals = getConfiguratorVisuals(categorySlug, formatSlug, values);

  if (!visuals.some((image) => image.type === "product")) {
    return familyImages;
  }

  return visuals.map((image) => ({
    type: image.type,
    title: image.label,
    src: image.src,
    alt: image.alt
  }));
}

function priceFor(format, values) {
  const breakdown = calculatePriceBreakdown(format, values, 1);

  return breakdown.pricingAvailable ? breakdown : null;
}

function buildMeasurePage(definition) {
  const category = getCategoryBySlug(definition.categorySlug);
  const format = getFormat(category, definition.formatSlug);
  const family = getFamilyBySlug(definition.familySlug);

  if (!category || !format || !family) {
    throw new Error(`Pagina de medida ${definition.slug}: categoria, formato ou familia inexistente.`);
  }

  const color = category.colors[0];
  const values = { ...getInitialValues(format), ...definition.measures };
  const issues = validateConfiguration(format, values);

  if (issues.length > 0) {
    throw new Error(`Pagina de medida ${definition.slug}: ${issues.join(" ")}`);
  }

  const breakdown = priceFor(format, values);

  if (!breakdown) {
    throw new Error(`Pagina de medida ${definition.slug}: o motor nao precifica esta medida.`);
  }

  const wallRows = wallOptionsMm
    .map((wall) => {
      const rowValues = { ...values, paredeTubo: wall };

      if (validateConfiguration(format, rowValues).length > 0) {
        return null;
      }

      const rowPrice = priceFor(format, rowValues);

      return rowPrice
        ? {
            wallMm: wall,
            innerSpan: innerSpanText(format, rowValues),
            priceBrl: rowPrice.unitPriceBrl,
            href: buildConfiguratorHref(category.slug, format.slug, {
              ...definition.measures,
              paredeTubo: wall
            })
          }
        : null;
    })
    .filter(Boolean);

  const images = offerImages(category.slug, format.slug, values, family.images);

  return {
    ...definition,
    url: `/medidas/${definition.slug}`,
    familyName: family.name,
    familyUrl: family.url,
    images,
    galleryImages: displayImages(definition, images),
    sizeLimitText: getSizeLimitText(format.slug),
    material: family.defaultMaterial || "TPU",
    colors: category.colors,
    color,
    values,
    sku: buildConfigurationSku(format, values, { color }),
    priceBrl: breakdown.unitPriceBrl,
    leadTimeDays: calculateLeadTime(format, 1, breakdown.printMinutes),
    defaultWallMm: values.paredeTubo,
    baseHeightMm: values.alturaBase,
    neckHeightMm: values.alturaPescoco,
    externalMeasure: externalMeasureText(definition),
    innerSpan: innerSpanText(format, values),
    wallRows,
    configuratorHref: buildConfiguratorHref(category.slug, format.slug, definition.measures)
  };
}

export const measurePages = definitions.map(buildMeasurePage);

export function getMeasurePage(slug) {
  return measurePages.find((page) => page.slug === slug);
}

export function getMeasurePagesForFamily(familySlug) {
  return measurePages.filter((page) => page.familySlug === familySlug);
}

/** Grupos exibidos no indice /medidas, na ordem das familias. */
export function getMeasurePageGroups() {
  const groups = new Map();

  for (const page of measurePages) {
    if (!groups.has(page.familySlug)) {
      groups.set(page.familySlug, {
        familySlug: page.familySlug,
        familyName: page.familyName,
        familyUrl: page.familyUrl,
        pages: []
      });
    }

    groups.get(page.familySlug).pages.push(page);
  }

  return [...groups.values()];
}
