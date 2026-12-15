import {
  buildRegistryProductCategories,
  getProductManifestById,
  getProductManifestByRoute,
  productManifests,
  resolveManifestVariant
} from "./product-registry.js";

// Três dos pontos da capa 16:9 registrados em docs/catalog/studio/index.json.
export const homeHeroImages = [
  {
    src: "/products/studio/essencial.webp",
    alt: "Sapata sob um pé de madeira, ponteira encaixada no metalon e peças soltas para tubos redondos e ovais",
    // Pontos de encaixe em porcentagem da foto original, sem recorte.
    spots: [
      { slug: "sapata-tubo-redondo", x: 55.06, y: 69.66 },
      { slug: "sapata-tubo-quadrado", x: 75.84, y: 40.42 },
      { slug: "sapata-lisa-redonda", x: 15.73, y: 41.47 }
    ]
  }
];

const registryCategories = buildRegistryProductCategories();

export function getCategoryCardImage(categorySlug, fallbackImage) {
  const category = registryCategories.find((item) => item.slug === categorySlug);
  const product = getProductManifestById(category?.cardVisualProductId);
  const familyVisual = product?.visuals?.find((visual) => visual.role === "family");

  return familyVisual ? toGalleryImage(familyVisual) : fallbackImage || category?.image || null;
}

export function getCategoryCardGallery(categorySlug, fallbackImage) {
  const category = registryCategories.find((item) => item.slug === categorySlug);
  const categoryImage = getCategoryCardImage(categorySlug, fallbackImage);
  const familyImages = (category?.formats || [])
    .map((format) => {
      const product = getProductManifestById(format.productId);
      return product?.visuals?.find((visual) => visual.role === "product") ||
        product?.visuals?.find((visual) => visual.role === "family");
    })
    .filter(Boolean)
    .map(toGalleryImage);

  return uniqueImages([categoryImage, ...familyImages]);
}

export function getFamilySlugForFormat(categorySlug, formatSlug) {
  return getProductManifestByRoute(categorySlug, formatSlug)?.seo?.familySlug || "";
}

// Galeria da pagina de familia: a foto de uso (a peca instalada no movel, que mostra escala e
// aplicacao) vem logo depois da foto da familia, antes das fotos isoladas e da instalacao.
const familyGalleryRoleOrder = ["family", "usage", "product", "variations", "manual"];

export function getFamilyGallery(familySlug) {
  const product = productManifests.find((item) => item.seo.familySlug === familySlug);
  const order = (role) => familyGalleryRoleOrder.indexOf(role);
  const visuals = product?.visuals || [];
  // Os pôsteres das variantes são quase iguais. O configurador mostra a montagem específica.
  const example = visuals.find((visual) => visual.role === "usage");

  return uniqueImages(
    visuals
      .filter((visual) => visual.role !== "usage" || visual === example)
      .sort((left, right) => order(left.role) - order(right.role))
      .map(toGalleryImage)
  );
}

export function getConfiguratorVisuals(categorySlug, formatSlug, values) {
  const product = getProductManifestByRoute(categorySlug, formatSlug);
  const variant = resolveManifestVariant(product, values);
  const applicable = (product?.visuals || []).filter((visual) => {
    return conditionMatches(visual.condition, values, product.parameters) &&
      (!visual.variantId || visual.variantId === variant?.id);
  });
  const productImage = applicable.find((visual) => visual.role === "product");
  const supplemental = applicable
    .filter((visual) => visual !== productImage)
    .sort((left, right) => visualRoleOrder(left.role) - visualRoleOrder(right.role));

  return uniqueImages([productImage, ...supplemental].filter(Boolean).map(toGalleryImage));
}

function conditionMatches(condition, values, parameters) {
  return !condition || Object.entries(condition).every(([key, expected]) => {
    const value = values?.[key] ?? parameters.find((param) => param.key === key)?.default;
    return typeof expected === "number" ? Number(value) === expected : value === expected;
  });
}

function visualRoleOrder(role) {
  return ["usage", "family", "variations", "product", "manual"].indexOf(role);
}

function toGalleryImage(visual) {
  const labels = {
    family: "Família",
    product: "Produto",
    variations: "Variações",
    manual: "Instalação",
    usage: visual.videoSrc ? "Vídeo de instalação" : "Uso"
  };

  return {
    type: visual.role,
    label: labels[visual.role] || visual.role,
    src: visual.src,
    videoSrc: visual.videoSrc,
    alt: visual.alt
  };
}

function uniqueImages(images) {
  const seen = new Set();

  return images.filter((item) => {
    if (!item?.src || seen.has(item.src)) {
      return false;
    }

    seen.add(item.src);
    return true;
  });
}
