// Guia de navegacao do /catalogo: agrupa as familias por onde a peca encaixa.
// So guarda a ordem e o texto de navegacao; nome, URL e faixa de medida de cada
// familia vem de `families` (lib/site-data.js), entao nada aqui repete dado de produto.
// test/seo-internal-links.test.js garante que toda familia ativa aparece no guia.

import { getFamilyBySlug } from "./site-data.js";

export const catalogGuidePath = "/catalogo";
export const catalogGuideAnchor = "escolher-por-encaixe";

export const catalogGuideGroups = [
  {
    id: "dentro-do-tubo",
    label: "Dentro do tubo",
    title: "Dentro de um tubo de ponta aberta",
    hint: "Informe a medida externa do tubo e a espessura da parede.",
    familySlugs: ["sapata-tubo-redondo", "sapata-tubo-quadrado", "sapata-tubo-oblongo", "sapata-esferica"]
  },
  {
    id: "pe-plano",
    label: "Sob o pé plano",
    title: "Sob um pé plano",
    hint: "Informe a medida da face do pé que toca o piso. A sapata lisa vai colada ou com pino; a de parafuso prende no centro do pé.",
    familySlugs: [
      "sapata-lisa-redonda",
      "sapata-lisa-quadrada",
      "sapata-com-parafuso-redonda",
      "sapata-com-parafuso-quadrada"
    ]
  },
  {
    id: "base-treno",
    label: "Na base trenó",
    title: "Por fora do tubo que apoia no piso",
    hint: "É o tubo horizontal da base trenó. Informe o diâmetro do tubo redondo ou a largura e a altura do tubo quadrado.",
    familySlugs: ["sapata-u", "sapata-treno-quadrada"]
  }
];

export function getCatalogGuideHref(groupId) {
  return `${catalogGuidePath}#${groupId || catalogGuideAnchor}`;
}

export function getGuideGroupFamilies(group) {
  return group.familySlugs.map((slug) => getFamilyBySlug(slug)).filter(Boolean);
}

// Link de navegacao para uma familia, no formato { href, label } usado em FAQ e Como funciona.
export function getFamilyLink(slug, label) {
  const family = getFamilyBySlug(slug);

  if (!family) {
    throw new Error(`Familia ${slug} nao existe em lib/site-data.js`);
  }

  return { href: family.url, label: label || family.name };
}
