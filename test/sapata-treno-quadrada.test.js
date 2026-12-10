import assert from "node:assert/strict";
import test from "node:test";

import { getGrasshopperPayload } from "../lib/cad-contract.js";
import { calculateClientPricePreview } from "../lib/client-pricing-preview.js";
import { buildConfigurationSku, resolveVariant, validateConfiguration } from "../lib/client-configurator-data.js";
import { calculatePriceBreakdown, getCategoryBySlug } from "../lib/configurator-data.js";
import { isKnownConfiguratorGeometry } from "../lib/configurator-geometry-types.js";
import { validateManufacturingConstraints, validatePinPlacement } from "../lib/product-constraints.js";
import { buildRegistryProductCategories, getProductManifestById } from "../lib/product-registry.js";

const product = getProductManifestById("sapata-treno-quadrada");
const draftFormat = buildRegistryProductCategories({ includeDrafts: true })
  .find((category) => category.slug === "sapata-u")
  ?.formats.find((format) => format.slug === "quadrada");
const defaults = {
  tamanhoBaseX: 20,
  tamanhoBaseY: 20,
  comprimento: 50,
  espessura: 2,
  pinos: true,
  quantidadePinos: 2,
  diametroFuro: 4.8
};

function withValues(overrides) {
  return { ...defaults, ...overrides };
}

test("sapata treno quadrada esta ativa no catalogo publico", () => {
  assert.equal(product?.status, "active");
  assert.ok(draftFormat, "formato ausente do registry completo");
  assert.equal(getCategoryBySlug("sapata-u")?.formats.some((format) => format.slug === "quadrada"), true);
  assert.equal(isKnownConfiguratorGeometry(product.drawingType), true);
});

test("parametros novos seguem o contrato: toggle de pinos, quantidade e diametro do furo", () => {
  const byKey = Object.fromEntries(product.parameters.map((parameter) => [parameter.key, parameter]));

  assert.deepEqual(product.parameters.map((parameter) => parameter.key), [
    "tamanhoBaseX", "tamanhoBaseY", "comprimento", "espessura", "pinos", "quantidadePinos", "diametroFuro"
  ]);
  assert.equal(byKey.pinos.type, "boolean");
  assert.equal(byKey.pinos.default, true);
  assert.deepEqual(
    [byKey.quantidadePinos.min, byKey.quantidadePinos.max, byKey.quantidadePinos.step, byKey.quantidadePinos.default, byKey.quantidadePinos.dependsOn],
    [1, 2, 1, 2, "pinos"]
  );
  assert.deepEqual(
    [byKey.diametroFuro.min, byKey.diametroFuro.max, byKey.diametroFuro.step, byKey.diametroFuro.default, byKey.diametroFuro.dependsOn],
    [4, 10, 0.1, 4.8, "pinos"]
  );
});

test("o toggle de pinos resolve a variante com ou sem pinos", () => {
  assert.equal(resolveVariant(draftFormat, withValues({ pinos: true })).id, "com-pinos");
  assert.equal(resolveVariant(draftFormat, withValues({ pinos: false })).id, "sem-pinos");
  // O servidor normaliza toggles para 0/1.
  assert.equal(resolveVariant(draftFormat, withValues({ pinos: 1 })).id, "com-pinos");
  assert.equal(resolveVariant(draftFormat, withValues({ pinos: 0 })).id, "sem-pinos");

  const comPinos = product.variants.find((variant) => variant.id === "com-pinos");
  const semPinos = product.variants.find((variant) => variant.id === "sem-pinos");
  assert.equal(comPinos.code, "CP");
  assert.equal(comPinos.pricing.surfaceId, "sapata-u:quadrada:com-pinos");
  assert.equal(semPinos.code, "SP");
  assert.equal(semPinos.pricing.surfaceId, "sapata-u:quadrada:sem-pinos");
  assert.equal(semPinos.cad.script, "Produtos/Scripts-GH/Sapata_Treno_Quadrada-sem-pinos.gh");
  assert.equal(semPinos.cad.technicalDefaults.quantidadePinos, 0);
});

test("SKU das duas variantes: com pinos leva quantidade e furo, sem pinos omite", () => {
  assert.equal(
    buildConfigurationSku(draftFormat, defaults, { color: "Preto" }),
    "BF-SU-QD-V2-CP-BX20-BY20-ES2-CO50-QP2-DF4P8-PR"
  );
  assert.equal(
    buildConfigurationSku(draftFormat, withValues({ quantidadePinos: 1, diametroFuro: 6 }), { color: "Branco" }),
    "BF-SU-QD-V2-CP-BX20-BY20-ES2-CO50-QP1-DF6-BR"
  );
  assert.equal(
    buildConfigurationSku(draftFormat, withValues({ pinos: false }), { color: "Preto" }),
    "BF-SU-QD-V2-SP-BX20-BY20-ES2-CO50-PR"
  );
});

test("farpa do pino precisa caber no tubo: limite em diametro + 2 = largura - 4", () => {
  // 4,8 + 2 = 6,8 = 10,8 - 4: no limite ainda vale.
  assert.deepEqual(validatePinPlacement(draftFormat, withValues({ tamanhoBaseX: 10.8 })), []);
  const [issue] = validatePinPlacement(draftFormat, withValues({ tamanhoBaseX: 10.7 }));
  assert.match(issue, /não cabe dentro de um tubo de 10,7 mm/);
  assert.match(issue, /“Largura externa do tubo” para pelo menos 10,8 mm/);
  assert.match(issue, /“Diâmetro do furo no tubo” para até 4,7 mm/);

  // Extremos da faixa: tubo de 10 mm aceita furo de 4 mm e recusa 4,1 mm.
  assert.deepEqual(validatePinPlacement(draftFormat, withValues({ tamanhoBaseX: 10, diametroFuro: 4 })), []);
  assert.equal(validatePinPlacement(draftFormat, withValues({ tamanhoBaseX: 10, diametroFuro: 4.1 })).length, 1);
  // Furo maximo de 10 mm pede tubo de 16 mm.
  assert.deepEqual(validatePinPlacement(draftFormat, withValues({ tamanhoBaseX: 16, diametroFuro: 10, comprimento: 42 })), []);
  assert.equal(validatePinPlacement(draftFormat, withValues({ tamanhoBaseX: 15.9, diametroFuro: 10, comprimento: 42 })).length, 1);
});

test("dois pinos precisam de distancia: limite em comprimento / 3 = diametro + 4", () => {
  // (4,8 + 4) x 3 = 26,4: 27 mm vale, 26 mm nao.
  assert.deepEqual(validatePinPlacement(draftFormat, withValues({ comprimento: 27 })), []);
  const [issue] = validatePinPlacement(draftFormat, withValues({ comprimento: 26 }));
  assert.match(issue, /Com 2 pinos/);
  assert.match(issue, /“Comprimento da sapata” para pelo menos 27 mm/);
  assert.match(issue, /“Diâmetro do furo no tubo” para até 4,6 mm/);
  assert.match(issue, /use 1 pino/);

  // Limite exato: 30 / 3 = 10 = 6 + 4.
  assert.deepEqual(validatePinPlacement(draftFormat, withValues({ comprimento: 30, diametroFuro: 6 })), []);
  assert.equal(validatePinPlacement(draftFormat, withValues({ comprimento: 30, diametroFuro: 6.1 })).length, 1);
  // Com 1 pino a distancia nao se aplica.
  assert.deepEqual(validatePinPlacement(draftFormat, withValues({ comprimento: 20, quantidadePinos: 1 })), []);
  // Furo maximo de 10 mm com 2 pinos pede 42 mm de comprimento.
  const [maxIssue] = validatePinPlacement(draftFormat, withValues({ comprimento: 40, diametroFuro: 10, tamanhoBaseX: 20 }));
  assert.match(maxIssue, /pelo menos 42 mm/);
});

test("sem pinos as restricoes de pino nao se aplicam", () => {
  const blocked = withValues({ tamanhoBaseX: 10, comprimento: 20, diametroFuro: 10 });
  assert.equal(validateManufacturingConstraints(draftFormat, blocked).length, 2);
  assert.deepEqual(validateManufacturingConstraints(draftFormat, { ...blocked, pinos: false }), []);
  assert.deepEqual(validateManufacturingConstraints(draftFormat, { ...blocked, pinos: 0 }), []);
});

test("combinacao invalida bloqueia configuracao e preco no cliente e no servidor", () => {
  const blocked = withValues({ comprimento: 26 });
  const [issue] = validatePinPlacement(draftFormat, blocked);

  assert.ok(validateConfiguration(draftFormat, blocked).includes(issue));
  assert.equal(calculateClientPricePreview(draftFormat, blocked, 1).pricingUnavailableReason, issue);
  const server = calculatePriceBreakdown(draftFormat, blocked, 1);
  assert.equal(server.pricingAvailable, false);
});

test("com os dados de slice publicados, servidor e preview cobram o mesmo preco por variante", () => {
  for (const [values, surfaceId] of [
    [defaults, "sapata-u:quadrada:com-pinos"],
    [withValues({ pinos: false }), "sapata-u:quadrada:sem-pinos"]
  ]) {
    const server = calculatePriceBreakdown(draftFormat, values, 1);
    const client = calculateClientPricePreview(draftFormat, values, 1);

    assert.equal(server.pricingAvailable, true);
    assert.ok(server.unitPriceBrl > 0);
    assert.equal(client.pricingAvailable, true);
    assert.equal(client.unitPriceBrl, server.unitPriceBrl);
    assert.equal(client.surfaceId, surfaceId);
  }

  const withoutPins = calculatePriceBreakdown(draftFormat, withValues({ pinos: false }), 1).unitPriceBrl;
  const twoPins = calculatePriceBreakdown(draftFormat, defaults, 1).unitPriceBrl;
  assert.ok(twoPins >= withoutPins, "2 pinos nao pode sair mais barato que sem pinos");
});

function payloadFor(values, sku) {
  return getGrasshopperPayload({
    id: "order-1",
    orderNumber: "BF-261210-TQ01",
    items: [{
      id: "item-1",
      sku,
      categorySlug: "sapata-u",
      formatSlug: "quadrada",
      quantity: 4,
      color: "Preto",
      values
    }]
  }).items[0];
}

test("payload Grasshopper com pinos envia quantidade e diametro do furo", () => {
  const item = payloadFor(
    { tamanhoBaseX: 25.4, tamanhoBaseY: 12.7, comprimento: 50, espessura: 2, pinos: 1, quantidadePinos: 1, diametroFuro: 5.5 },
    "BF-SU-QD-V2-CP-BX25P4-BY12P7-ES2-CO50-QP1-DF5P5-PR"
  );

  assert.equal(item.modelVersion, "sled-square-gh-v2");
  assert.equal(item.sourceGh, "Produtos/Scripts-GH/Sapata_Treno_Quadrada.gh");
  assert.deepEqual(item.parameters, {
    tamanhoBaseX: 25.4,
    tamanhoBaseY: 12.7,
    comprimento: 50,
    espessura: 2,
    quantidadePinos: 1,
    diametroFuro: 5.5
  });
  assert.deepEqual(Object.keys(item.parameters), ["tamanhoBaseX", "tamanhoBaseY", "comprimento", "espessura", "quantidadePinos", "diametroFuro"]);
  assert.deepEqual(item.technicalDefaults, { fitAllowanceMm: 0.3, pinHeightMm: 3.5, filletRadiusMm: 1 });
});

test("payload Grasshopper sem pinos usa o script sem pinos e quantidade 0", () => {
  const item = payloadFor(
    { tamanhoBaseX: 30, tamanhoBaseY: 15, comprimento: 60, espessura: 2.5, pinos: 0, quantidadePinos: 2, diametroFuro: 4.8 },
    "BF-SU-QD-V2-SP-BX30-BY15-ES2P5-CO60-PR"
  );

  assert.equal(item.modelVersion, "sled-square-gh-v2");
  assert.equal(item.sourceGh, "Produtos/Scripts-GH/Sapata_Treno_Quadrada-sem-pinos.gh");
  assert.deepEqual(item.parameters, { tamanhoBaseX: 30, tamanhoBaseY: 15, comprimento: 60, espessura: 2.5 });
  assert.deepEqual(item.technicalDefaults, { fitAllowanceMm: 0.3, quantidadePinos: 0, filletRadiusMm: 1 });
});
