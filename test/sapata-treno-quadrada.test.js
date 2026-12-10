import assert from "node:assert/strict";
import test from "node:test";

import { getGrasshopperPayload } from "../lib/cad-contract.js";
import { calculateClientPricePreview } from "../lib/client-pricing-preview.js";
import { buildConfigurationSku } from "../lib/client-configurator-data.js";
import { calculatePriceBreakdown, getCategoryBySlug } from "../lib/configurator-data.js";
import { isKnownConfiguratorGeometry } from "../lib/configurator-geometry-types.js";
import { buildRegistryProductCategories, getProductManifestById } from "../lib/product-registry.js";

const product = getProductManifestById("sapata-treno-quadrada");
const draftFormat = buildRegistryProductCategories({ includeDrafts: true })
  .find((category) => category.slug === "sapata-u")
  ?.formats.find((format) => format.slug === "quadrada");
const defaults = { tamanhoBaseX: 20, tamanhoBaseY: 20, comprimento: 50, espessura: 2 };

test("sapata treno quadrada continua draft e fora do catalogo publico", () => {
  assert.equal(product?.status, "draft");
  assert.ok(draftFormat, "formato draft ausente do registry completo");
  assert.equal(getCategoryBySlug("sapata-u")?.formats.some((format) => format.slug === "quadrada"), false);
  assert.equal(isKnownConfiguratorGeometry(product.drawingType), true);
});

test("sapata treno quadrada monta o SKU com prefixo, variante e medidas", () => {
  assert.equal(
    buildConfigurationSku(draftFormat, defaults, { color: "Preto" }),
    "BF-SU-QD-V2-CP-BX20-BY20-ES2-CO50-PR"
  );
});

test("sem dados de slice, a sapata treno quadrada fica sem preco e sem fallback geometrico", () => {
  const server = calculatePriceBreakdown(draftFormat, defaults, 1);
  const client = calculateClientPricePreview(draftFormat, defaults, 1);

  assert.equal(server.pricingAvailable, false);
  assert.equal(server.unitPriceBrl, 0);
  assert.equal(client.pricingAvailable, false);
  assert.equal(client.unitPriceBrl, 0);
  assert.equal(client.surfaceId, "sapata-u:quadrada:com-pinos");
});

test("payload Grasshopper da sapata treno quadrada segue o contrato do manifesto", () => {
  const [item] = getGrasshopperPayload({
    id: "order-1",
    orderNumber: "BF-261210-TQ01",
    items: [{
      id: "item-1",
      sku: "BF-SU-QD-V2-CP-BX25P4-BY12P7-ES2-CO50-PR",
      categorySlug: "sapata-u",
      formatSlug: "quadrada",
      quantity: 4,
      color: "Preto",
      values: { tamanhoBaseX: 25.4, tamanhoBaseY: 12.7, comprimento: 50, espessura: 2 }
    }]
  }).items;

  assert.equal(item.modelVersion, "sled-square-gh-v1");
  assert.equal(item.sourceGh, "Produtos/Scripts-GH/Sapata_Treno_Quadrada.gh");
  assert.deepEqual(Object.keys(item.parameters), ["tamanhoBaseX", "tamanhoBaseY", "comprimento", "espessura"]);
  assert.deepEqual(item.parameters, { tamanhoBaseX: 25.4, tamanhoBaseY: 12.7, comprimento: 50, espessura: 2 });
  assert.deepEqual(item.technicalDefaults, {
    fitAllowanceMm: 0.3,
    pinCount: 2,
    pinDiameterMm: 4.8,
    pinHeightMm: 3.5,
    filletRadiusMm: 1
  });
});
