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

  assert.match(withoutStem[0].src, /redonda-sem-haste-hero\.webp$/);
  assert.match(withStem[0].src, /redonda-haste-hero\.webp$/);
  assert.equal(withoutStem.some((image) => image.type === "manual"), false);
  assert.equal(withStem.some((image) => image.type === "manual"), true);
  assert.equal(withStem.some((image) => image.type === "usage"), true);
});

test("family and category galleries are derived from manifest roles", () => {
  const family = getFamilyGallery("sapata-u");
  const category = getCategoryCardGallery("ponteira-interna-tubo");

  assert.equal(family[0].type, "family");
  assert.equal(family.filter((image) => image.videoSrc).length, 1);
  assert.equal(family.filter((image) => image.type === "product").length, 2);
  assert.equal(category[0].src, "/products/studio/sapata-tubo-quadrado-family.webp");
  assert.equal(new Set(category.map((image) => image.src)).size, category.length);
});

test("trenó mostra foto e montagem da mesma variante, sem instruções de furação quando não há pinos", () => {
  for (const [values, suffix] of [
    [{ pinos: false, quantidadePinos: 2 }, "sem-pinos"],
    [{ pinos: true, quantidadePinos: "1" }, "com-pinos-1"],
    [{ pinos: true, quantidadePinos: 2 }, "com-pinos-2"],
    [{ pinos: true }, "com-pinos-2"]
  ]) {
    const images = getConfiguratorVisuals("sapata-u", "quadrada", values);
    const base = "/products/studio/sapata-treno-quadrada-" + suffix;
    assert.equal(images[0].src, base + "-hero.webp");
    assert.deepEqual(images.filter(image => image.videoSrc).map(image => image.videoSrc), [base + "-instalacao.mp4"]);
    assert.equal(images.some(image => image.type === "manual"), values.pinos);
  }
});
