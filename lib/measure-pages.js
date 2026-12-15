// Paginas de ponteiras e sapatas por medida em /medidas/[slug]. Cada pagina tem especificacoes,
// preco para aquela medida e link para o configurador ja preenchido. O mesmo item alimenta o feed do
// Merchant Center (app/feeds/google-merchant.xml), que exige preco fixo por item e a pagina
// mostrando esse preco.
//
// Regras:
// - Precos e SKUs saem de calculatePriceBreakdown/buildConfigurationSku (o motor que reprecifica
//   o pedido no servidor), com a cor padrao e os valores padrao do formato para o que nao estiver
//   em measures.
// - Medida em polegada usa o diametro externo exato (7/8" = 22,23 mm); o texto deixa claro que a
//   peca e feita pela medida real informada.
// - Sem tabela de chapa x espessura (retirada a pedido em 2026-11): a parede aparece em mm.
// - Oblongo: o nome segue o costume do mercado (menor x maior, "20x47"); no configurador a
//   largura (X) e a maior medida e a altura (Y) a menor. Textos da pagina usam a ordem do nome.
// - Title ate 49 caracteres (o sufixo " | Baseforma" completa 60) e description ate 155;
//   test/measure-pages.test.js confere.

import { getCartItemMeasurements } from "./client-cart.js";
import {
  buildConfigurationSku,
  calculateLeadTime,
  calculatePriceBreakdown,
  getCategoryBySlug,
  getInitialValues,
  validateConfiguration
} from "./configurator-data.js";
import { buildConfiguratorHref } from "./configurator-prefill.js";
import { getConfiguratorVisuals } from "./product-visuals.js";
import { getFamilyBySlug } from "./site-data.js";
import { inchToMm, innerSpanText } from "./tube-measurements.js";

const metalon = (width, height, extra) => ({
  familySlug: "sapata-tubo-quadrado",
  shape: width === height ? "metalon-quadrado" : "metalon-retangular",
  measures: { tamanhoBaseX: width, tamanhoBaseY: height },
  ...extra
});

const roundTube = (inchLabel, inches, extra) => ({
  familySlug: "sapata-tubo-redondo",
  shape: "tubo-redondo",
  inchLabel,
  measures: { diametroBase: inchToMm(inches) },
  ...extra
});

// oblong(altura, largura): "20x47" = 20 mm de altura (menor) x 47 mm de largura (maior).
const oblong = (height, width, extra) => ({
  familySlug: "sapata-tubo-oblongo",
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
  }),
  {
    familySlug: "sapata-lisa-redonda",
    slug: "sapata-lisa-redonda-25mm",
    label: "Pé de 25 mm",
    measures: { diametro: 25 },
    heading: "Sapata lisa redonda de 25 mm para móveis",
    description: "Sapata de TPU para pé redondo de 25 mm, com base lisa e sem pino. Confira o diâmetro da face de apoio e escolha a altura e a cor.",
    uses: "Pés de banquetas, poltronas e mesas com apoio circular plano. Meça a face que toca o piso, principalmente se o pé for cônico."
  },
  {
    familySlug: "sapata-lisa-quadrada",
    slug: "sapata-lisa-quadrada-30x30",
    label: "Pé de 30x30 mm",
    measures: { tamanhoBaseX: 30, tamanhoBaseY: 30 },
    heading: "Sapata lisa quadrada 30x30 mm para móveis",
    description: "Sapata de TPU sem pino para pé plano de 30 x 30 mm. Protege o piso sob mesas e estantes. Ajuste os dois lados da base no configurador.",
    uses: "Pés quadrados de estantes, aparadores e mesas com a base fechada. Se a face de apoio for retangular, informe a largura e o comprimento separadamente."
  },
  {
    familySlug: "sapata-com-parafuso-redonda",
    slug: "sapata-redonda-parafuso-25mm",
    label: "Pé de 25 mm",
    measures: { diametro: 25 },
    heading: "Sapata redonda de 25 mm para parafuso",
    description: "Sapata redonda de TPU com 25 mm de diâmetro e furo central para fixar no pé da cadeira ou mesa. Parafuso não incluso.",
    uses: "Pés redondos de madeira ou metal com fixação central. Confira o diâmetro do parafuso e ajuste o furo para que a cabeça fique no rebaixo."
  },
  {
    familySlug: "sapata-com-parafuso-quadrada",
    slug: "sapata-quadrada-parafuso-30x30",
    label: "Pé de 30x30 mm",
    measures: { tamanhoBaseX: 30, tamanhoBaseY: 30 },
    heading: "Sapata quadrada 30x30 mm para parafuso",
    description: "Sapata em TPU para pé quadrado de 30 x 30 mm, com furo central e rebaixo para a cabeça do parafuso. Parafuso não incluso.",
    uses: "Pés de mesas, cadeiras e poltronas com apoio plano quadrado. Ao substituir uma peça, confira se o furo existente fica no centro do pé."
  },
  {
    familySlug: "sapata-esferica",
    slug: "ponteira-bola-7-8",
    label: 'Tubo 7/8"',
    measures: { diametroBase: inchToMm(7 / 8) },
    heading: 'Ponteira bola para tubo de cadeira 7/8"',
    description: 'Sapata esférica em TPU para tubo redondo de 7/8" (22,23 mm). A ponteira encaixa por dentro do tubo e tem apoio arredondado.',
    uses: "Cadeiras tubulares com pés inclinados. O diâmetro de 22,23 mm é o do tubo por fora. Meça também a parede para ajustar a parte que entra no tubo."
  },
  {
    familySlug: "sapata-esferica",
    slug: "ponteira-bola-28mm",
    label: "Tubo 28 mm",
    measures: { diametroBase: 28 },
    heading: "Ponteira bola para tubo redondo de 28 mm",
    description: "Ponteira bola de TPU para tubo de 28 mm de diâmetro externo. Escolha a espessura da parede e a profundidade do encaixe da sapata esférica.",
    uses: "Pés de mesas e cadeiras de tubo redondo. Para repor a peça, meça o tubo de metal acima da ponteira antiga. O diâmetro da bola pode ser diferente."
  },
  {
    familySlug: "sapata-u",
    slug: "sapata-u-tubo-3-4",
    label: 'Tubo 3/4"',
    measures: { diametro: inchToMm(3 / 4) },
    heading: 'Sapata U para tubo 3/4" de cadeira base trenó',
    description: 'Sapata meia-cana em TPU para o tubo horizontal de 3/4" (19,05 mm) da base trenó. Encaixa por pressão e dispensa furo no tubo na versão sem pino.',
    uses: "Reposição dos apoios de cadeiras com trilhos redondos. Meça o trecho reto disponível entre as curvas antes de escolher o comprimento da sapata."
  },
  {
    familySlug: "sapata-u",
    slug: "sapata-u-tubo-7-8",
    label: 'Tubo 7/8"',
    measures: { diametro: inchToMm(7 / 8) },
    heading: 'Sapata U para tubo 7/8" de cadeira base trenó',
    description: 'Sapata de encaixe externo para tubo redondo de 7/8" (22,23 mm). A meia-cana de TPU protege o piso sob o trilho da cadeira.',
    uses: "Cadeiras e banquetas com tubo horizontal de 22,23 mm. Confira a parte de baixo do trilho. Se houver um furo para fixação, você pode selecionar a versão com pino."
  },
  {
    familySlug: "sapata-u",
    slug: "sapata-u-tubo-1-polegada",
    label: 'Tubo 1"',
    measures: { diametro: inchToMm(1) },
    heading: "Sapata U para tubo de 1 polegada em base trenó",
    description: "Sapata U de TPU para tubo redondo de 1 polegada (25,4 mm). Ajuste o comprimento e a espessura do apoio para a sua base trenó.",
    uses: "Bases de móveis com tubo horizontal de 25,4 mm apoiado no chão. Ao repor uma só peça, confira a espessura dos outros apoios para manter a base nivelada."
  },
  {
    familySlug: "sapata-treno-quadrada",
    slug: "sapata-treno-metalon-20x20",
    label: "Metalon 20x20",
    measures: { tamanhoBaseX: 20, tamanhoBaseY: 20 },
    heading: "Sapata para base trenó de metalon 20x20",
    description: "Sapata em U de fundo reto para metalon 20x20 mm com dois pinos de encaixe. Ajuste o diâmetro dos furos ou escolha a versão sem pinos.",
    uses: "Bases de cadeiras e mesas com tubo quadrado horizontal. Confira a posição dos furos na face inferior do metalon. Os dois pinos ficam a um terço e a dois terços do comprimento da peça."
  }
];

function formatMm(value) {
  return Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

function externalMeasureText(definition) {
  const { measures } = definition;

  if (definition.shape === "tubo-redondo") {
    return `${definition.inchLabel} (${formatMm(measures.diametroBase)} mm de diâmetro externo)`;
  }

  if (definition.shape === "tubo-oblongo") {
    return `${measures.tamanhoBaseY} x ${measures.tamanhoBaseX} mm (altura x largura, por fora)`;
  }

  return `${measures.tamanhoBaseX} x ${measures.tamanhoBaseY} mm (largura x altura, por fora)`;
}

// Fotos mostradas na pagina. Metalon retangular: a foto "product" e de uma peca quadrada, entao
// a galeria abre pela foto da familia, que mostra pecas retangulares (a mais proxima que existe).
// O feed e o JSON-LD continuam com a foto "product" como principal (ver offerImages).
function displayImages(definition, images) {
  if (definition.shape !== "metalon-retangular") {
    return images;
  }

  // O conjunto de estúdio só tem peças quadradas. Preserve a referência retangular.
  const family = {
    type: "family",
    title: "Família",
    src: "/products/final/sapata-tubo-quadrado-family.png",
    alt: "Ponteiras para metalon quadrado e retangular"
  };
  return [family, ...images.filter((image) => image.type !== "family")];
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

  return visuals.map(({ label, ...image }) => ({ ...image, title: label }));
}

function priceFor(format, values) {
  const breakdown = calculatePriceBreakdown(format, values, 1);

  return breakdown.pricingAvailable ? breakdown : null;
}

function buildMeasurePage(definition) {
  const family = getFamilyBySlug(definition.familySlug);
  const category = getCategoryBySlug(family?.categorySlug);
  const format = category?.formats.find((item) => item.familySlug === definition.familySlug);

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

  const images = offerImages(category.slug, format.slug, values, family.images);
  const configuration = { categorySlug: category.slug, formatSlug: format.slug, values };
  const lead = category.slug === "ponteira-interna-tubo"
    ? `Para tubo de ${externalMeasureText(definition)}. A parte que entra no tubo é feita descontando a parede que você informar, para encaixar firme. Em TPU flexível, sem pedido mínimo.`
    : definition.description;

  return {
    ...definition,
    ...configuration,
    title: definition.title || definition.heading,
    lead,
    measurements: getCartItemMeasurements(configuration),
    productCategory: family.productCategory,
    compatibilitySummary: family.compatibilitySummary,
    asideDescription: family.asideDescription,
    url: `/medidas/${definition.slug}`,
    familyName: family.name,
    familyUrl: family.url,
    images,
    galleryImages: displayImages(definition, images),
    material: family.defaultMaterial || "TPU",
    colors: category.colors,
    color,
    sku: buildConfigurationSku(format, values, { color }),
    priceBrl: breakdown.unitPriceBrl,
    leadTimeDays: calculateLeadTime(format, 1, breakdown.printMinutes),
    defaultWallMm: values.paredeTubo,
    innerSpan: values.paredeTubo ? innerSpanText(format, values) : null,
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

// Só as dimensões do tubo e suas restrições vão para o navegador, sem o motor de preços.
export function getTubeCalculatorFormats() {
  const tubes = getCategoryBySlug("ponteira-interna-tubo");
  return tubes.formats.map(({ slug, manufacturing, parameters }) => {
    const { sizeKeys, wallThicknessKey } = manufacturing.tubeInnerSpan;
    return {
      slug,
      manufacturing,
      parameters: parameters.filter(({ key }) => sizeKeys.includes(key) || key === wallThicknessKey)
    };
  });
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
