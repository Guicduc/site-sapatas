import categoriesDocument from "../catalog/categories.json" with { type: "json" };
import screwSquare from "../catalog/products/sapata-com-parafuso-quadrada.json" with { type: "json" };
import screwRound from "../catalog/products/sapata-com-parafuso-redonda.json" with { type: "json" };
import baseSquare from "../catalog/products/sapata-lisa-quadrada.json" with { type: "json" };
import baseRound from "../catalog/products/sapata-lisa-redonda.json" with { type: "json" };
import tubeOblong from "../catalog/products/sapata-tubo-oblongo.json" with { type: "json" };
import tubeSquare from "../catalog/products/sapata-tubo-quadrado.json" with { type: "json" };
import tubeRound from "../catalog/products/sapata-tubo-redondo.json" with { type: "json" };
import sphericalShoe from "../catalog/products/sapata-esferica.json" with { type: "json" };
import baseU from "../catalog/products/sapata-u.json" with { type: "json" };
import sledSquare from "../catalog/products/sapata-treno-quadrada.json" with { type: "json" };
// Linha 2026-12 (rascunhos ate a prova fisica).
import capaExternaRedonda from "../catalog/products/capa-externa-redonda.json" with { type: "json" };
import capaExternaRetangular from "../catalog/products/capa-externa-retangular.json" with { type: "json" };
import capaExternaOblonga from "../catalog/products/capa-externa-oblonga.json" with { type: "json" };
import capaExternaTriangular from "../catalog/products/capa-externa-triangular.json" with { type: "json" };
import capaCantoneiraL from "../catalog/products/capa-cantoneira-l.json" with { type: "json" };
import ponteiraInclinada from "../catalog/products/ponteira-inclinada.json" with { type: "json" };
import trenoRetencaoRedondo from "../catalog/products/treno-retencao-redondo.json" with { type: "json" };
import passaFioRedondo from "../catalog/products/passa-fio-redondo.json" with { type: "json" };
import passaFioOblongo from "../catalog/products/passa-fio-oblongo.json" with { type: "json" };
import batentePressaoPainel from "../catalog/products/batente-pressao-painel.json" with { type: "json" };
import tampaoCegoPainel from "../catalog/products/tampao-cego-painel.json" with { type: "json" };
import capaSobreGlide from "../catalog/products/capa-sobre-glide.json" with { type: "json" };
import solaNivelador from "../catalog/products/sola-nivelador.json" with { type: "json" };
import baseRefilFeltro from "../catalog/products/base-refil-feltro.json" with { type: "json" };
import buchaFlange from "../catalog/products/bucha-flange.json" with { type: "json" };
import peEquipamentoPorca from "../catalog/products/pe-equipamento-porca.json" with { type: "json" };
import capaMordenteMorsa from "../catalog/products/capa-mordente-morsa.json" with { type: "json" };
import cunhaBatentePorta from "../catalog/products/cunha-batente-porta.json" with { type: "json" };
import protetorQuinaTampo from "../catalog/products/protetor-quina-tampo.json" with { type: "json" };
import organizadorCaboMesa from "../catalog/products/organizador-cabo-mesa.json" with { type: "json" };
import apoioVasoDrenante from "../catalog/products/apoio-vaso-drenante.json" with { type: "json" };

// Ordem editorial dentro de cada categoria. Não usar leitura de filesystem no bundle cliente.
export const productManifests = Object.freeze([
  tubeRound,
  sphericalShoe,
  tubeSquare,
  tubeOblong,
  baseRound,
  baseSquare,
  screwRound,
  screwSquare,
  baseU,
  sledSquare,
  capaExternaRedonda,
  capaExternaRetangular,
  capaExternaOblonga,
  capaExternaTriangular,
  capaCantoneiraL,
  ponteiraInclinada,
  trenoRetencaoRedondo,
  passaFioRedondo,
  passaFioOblongo,
  batentePressaoPainel,
  tampaoCegoPainel,
  capaSobreGlide,
  solaNivelador,
  baseRefilFeltro,
  buchaFlange,
  peEquipamentoPorca,
  capaMordenteMorsa,
  cunhaBatentePorta,
  protetorQuinaTampo,
  organizadorCaboMesa,
  apoioVasoDrenante
]);

// Previa local dos rascunhos: NEXT_PUBLIC_CATALOG_PREVIEW_DRAFTS=true no build mostra os produtos
// "draft" no catalogo e no configurador (servidor e cliente leem a mesma variavel). Nunca ligar em producao.
export const catalogPreviewDrafts = process.env.NEXT_PUBLIC_CATALOG_PREVIEW_DRAFTS === "true";

export function buildRegistryProductCategories({ includeDrafts = catalogPreviewDrafts } = {}) {
  const visibleProducts = productManifests.filter((product) => includeDrafts || product.status === "active");

  return categoriesDocument.categories
    .map((category) => {
      const products = visibleProducts.filter((product) => product.category.slug === category.slug);

      return {
        ...category,
        colors: unique(products.flatMap((product) => product.colors || [])),
        finishes: unique(products.flatMap((product) => product.finishes || [])),
        formats: products.map(normalizeProductFormat)
      };
    })
    .filter((category) => category.formats.length > 0);
}

export function getProductManifestById(productId) {
  return productManifests.find((product) => product.productId === productId);
}

export function getProductManifestByRoute(categorySlug, formatSlug) {
  return productManifests.find((product) => {
    return product.category.slug === categorySlug && product.category.formatSlug === formatSlug;
  });
}

export function resolveManifestVariant(product, values = {}) {
  const publicVariants = (product?.variants || []).filter((variant) => variant.public);

  return publicVariants.find((variant) => conditionMatches(variant.condition, values)) ||
    publicVariants.find((variant) => !variant.condition) ||
    publicVariants[0];
}

function normalizeProductFormat(product) {
  const publicVariants = product.variants.filter((variant) => variant.public);
  const singleVariant = publicVariants.length === 1 ? publicVariants[0] : null;

  return {
    productId: product.productId,
    familySlug: product.seo.familySlug,
    slug: product.category.formatSlug,
    name: product.name,
    skuPrefix: product.skuPrefix,
    sku: product.sku,
    description: product.description,
    fixation: product.ui.fixation,
    summaryName: product.ui.summaryName,
    applications: product.ui.applications,
    status: product.status,
    drawingType: product.drawingType,
    leadTimeBaseDays: product.leadTimeBaseDays,
    material: product.material,
    manufacturing: product.manufacturing,
    calibratedPricingCategorySlug: product.category.slug,
    calibratedPricingFamilySlug: product.seo.familySlug,
    pricingVariantSlug: singleVariant?.id,
    pricingParameterKeys: singleVariant?.pricing?.parameterKeys,
    parameters: product.parameters.map(normalizeParameter),
    variants: publicVariants,
    visuals: product.visuals,
    notes: product.notes || []
  };
}

function normalizeParameter(parameter) {
  return {
    key: parameter.key,
    label: parameter.label,
    min: parameter.min,
    max: parameter.max,
    defaultValue: parameter.default,
    unit: parameter.unit,
    step: parameter.step,
    required: parameter.type === "dimension",
    type: parameter.type === "dimension" ? "number" : "boolean",
    role: parameter.role,
    dependsOn: parameter.dependsOn,
    ...(parameter.metricOnly ? { metricOnly: true } : {})
  };
}

function conditionMatches(condition, values) {
  if (!condition) {
    return false;
  }

  return Object.entries(condition).every(([key, expected]) => {
    const actual = values[key];
    if (typeof expected === "boolean") {
      return normalizeBoolean(actual) === expected;
    }
    return actual === expected;
  });
}

function normalizeBoolean(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function unique(values) {
  return [...new Set(values)];
}
