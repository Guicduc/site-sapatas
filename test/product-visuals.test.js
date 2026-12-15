import assert from "node:assert/strict";
import test from "node:test";

import {
  getCategoryCardGallery,
  getConfiguratorVisuals,
  getFamilyGallery,
  homeHeroImages
} from "../lib/product-visuals.js";
import { getFamilyBySlug } from "../lib/site-data.js";

test("pontos da capa ficam na foto e levam a formatos configuráveis", () => {
  const { spots } = homeHeroImages[0];
  assert.ok(spots.length > 0);
  for (const { slug, x, y } of spots) {
    assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100, slug);
    assert.match(getFamilyBySlug(slug)?.configuratorPath, /^\/configurar\/[^?]+\?formato=.+/, slug);
  }
});

test("configurator selects variant visuals without product-specific conditionals", () => {
  const withoutStem = getConfiguratorVisuals("sapata-base-lisa", "redonda", { pescoco: false });
  const withStem = getConfiguratorVisuals("sapata-base-lisa", "redonda", { pescoco: true });

  assert.equal(withoutStem[0].src, "/products/final/sapata-lisa-redonda-sem-haste.png");
  assert.equal(withStem[0].src, "/products/final/sapata-lisa-redonda-com-haste.png");
  assert.equal(withoutStem.some((image) => image.type === "manual"), false);
  assert.equal(withStem.some((image) => image.type === "manual"), true);
  assert.equal(withStem.some((image) => image.type === "usage"), true);
});

test("family and category galleries are derived from manifest roles", () => {
  const family = getFamilyGallery("sapata-u");
  const category = getCategoryCardGallery("ponteira-interna-tubo");

  assert.equal(family[0].type, "family");
  assert.equal(family.filter((image) => image.type === "product").length, 2);
  assert.equal(category[0].src, "/products/final/sapata-tubo-quadrado-family.png");
  assert.equal(new Set(category.map((image) => image.src)).size, category.length);
});
