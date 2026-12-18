import assert from "node:assert/strict";
import test from "node:test";

import { shippingDimensionsForItem } from "../lib/shipping.js";

test("usa o envelope CAD da Sapata U na cotacao de frete", () => {
  const previousPadding = process.env.SHIPPING_PRODUCT_PADDING_CM;
  process.env.SHIPPING_PRODUCT_PADDING_CM = "0";

  try {
    assert.deepEqual(shippingDimensionsForItem({
      categorySlug: "sapata-u",
      values: {
        diametro: 60,
        espessura: 1.5,
        comprimento: 29.4,
        pescoco: true
      }
    }), {
      widthCm: 6.3,
      lengthCm: 2.94,
      heightCm: 6
    });
  } finally {
    if (previousPadding === undefined) {
      delete process.env.SHIPPING_PRODUCT_PADDING_CM;
    } else {
      process.env.SHIPPING_PRODUCT_PADDING_CM = previousPadding;
    }
  }
});

test("usa o hemisfério e o encaixe da sapata esférica no frete", () => {
  const previousPadding = process.env.SHIPPING_PRODUCT_PADDING_CM;
  process.env.SHIPPING_PRODUCT_PADDING_CM = "0";

  try {
    assert.deepEqual(shippingDimensionsForItem({
      categorySlug: "sapata-esferica",
      formatSlug: "esferica",
      values: {
        diametroBase: 30,
        paredeTubo: 2,
        alturaPescoco: 17
      }
    }), {
      widthCm: 3,
      lengthCm: 3,
      heightCm: 3.2
    });
  } finally {
    if (previousPadding === undefined) {
      delete process.env.SHIPPING_PRODUCT_PADDING_CM;
    } else {
      process.env.SHIPPING_PRODUCT_PADDING_CM = previousPadding;
    }
  }
});

test("usa o perfil externo da sapata treno quadrada no frete", () => {
  const previousPadding = process.env.SHIPPING_PRODUCT_PADDING_CM;
  process.env.SHIPPING_PRODUCT_PADDING_CM = "0";

  try {
    assert.deepEqual(shippingDimensionsForItem({
      categorySlug: "sapata-u",
      formatSlug: "quadrada",
      values: {
        tamanhoBaseX: 40,
        tamanhoBaseY: 30,
        comprimento: 80,
        espessura: 2,
        pinos: true,
        quantidadePinos: 2,
        diametroFuro: 6
      }
    }), {
      widthCm: 4.4,
      lengthCm: 8,
      heightCm: 3.2
    });
  } finally {
    if (previousPadding === undefined) {
      delete process.env.SHIPPING_PRODUCT_PADDING_CM;
    } else {
      process.env.SHIPPING_PRODUCT_PADDING_CM = previousPadding;
    }
  }
});
test("pecas da linha 2026-12 usam o envelope do proprio formato no frete", async () => {
  const { productManifests } = await import("../lib/product-registry.js");
  const previousPadding = process.env.SHIPPING_PRODUCT_PADDING_CM;
  process.env.SHIPPING_PRODUCT_PADDING_CM = "0";

  try {
    assert.deepEqual(shippingDimensionsForItem({
      categorySlug: "passa-fio",
      formatSlug: "oblongo",
      values: { larguraFuro: 16, comprimentoFuro: 150, espessuraChapa: 3, parede: 1.6, abaLargura: 3 }
    }), { widthCm: 15.8, lengthCm: 2.4, heightCm: 1 });

    const drafts = productManifests.filter((product) => product.status !== "active");
    assert.deepEqual(shippingDimensionsForItem({
      categorySlug: "capa-externa",
      formatSlug: "redonda",
      values: { diametro: 25, profundidade: 18, alturaBase: 10 }
    }), { widthCm: 3.02, lengthCm: 3.02, heightCm: 2.8 });

    for (const product of drafts) {
      const values = Object.fromEntries(product.parameters.map((parameter) => [parameter.key, parameter.default]));
      const box = shippingDimensionsForItem({
        categorySlug: product.category.slug,
        formatSlug: product.category.formatSlug,
        values
      });
      const largest = Math.max(box.widthCm, box.lengthCm, box.heightCm);
      const largestParameterCm = Math.max(...product.parameters.map((parameter) => Number(parameter.default) || 0)) / 10;

      for (const side of Object.values(box)) {
        assert.ok(Number.isFinite(side) && side > 0, `${product.productId}: ${JSON.stringify(box)}`);
      }
      assert.ok(largest >= largestParameterCm, `${product.productId}: caixa ${JSON.stringify(box)} menor que a peça`);
    }
  } finally {
    if (previousPadding === undefined) {
      delete process.env.SHIPPING_PRODUCT_PADDING_CM;
    } else {
      process.env.SHIPPING_PRODUCT_PADDING_CM = previousPadding;
    }
  }
});
