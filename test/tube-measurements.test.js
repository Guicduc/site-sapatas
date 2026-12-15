import assert from "node:assert/strict";
import test from "node:test";

import { getCategoryBySlug, getFormat } from "../lib/configurator-data.js";
import { parsePrefillValues } from "../lib/configurator-prefill.js";
import { getTubeCalculatorFormats, measurePages } from "../lib/measure-pages.js";
import { calculateTubeFit } from "../lib/tube-measurements.js";

const category = getCategoryBySlug("ponteira-interna-tubo");
const formats = getTubeCalculatorFormats();
function calculate(slug, inputs) {
  return calculateTubeFit(formats.find((format) => format.slug === slug), inputs);
}

test("a calculadora reproduz os vãos do catálogo e envia medidas externas ao configurador", () => {
  for (const page of measurePages.filter((page) => page.categorySlug === category.slug)) {
    const inputs = Object.fromEntries(Object.entries(page.values).map(([key, value]) => [key, String(value)]));
    if (page.inchLabel) inputs.diametroBase = page.inchLabel;
    const { values, span } = calculate(page.formatSlug, inputs);
    assert.equal(span, page.innerSpan, page.slug);
    assert.deepEqual(values, { ...page.measures, paredeTubo: page.defaultWallMm });
    assert.deepEqual(parsePrefillValues(getFormat(category, page.formatSlug), values), values);
  }
  assert.equal(calculate("redondo", { diametroBase: "7/8", paredeTubo: "1,5" }).span, "19,23 mm de diâmetro");
  assert.equal(calculate("quadrado", { tamanhoBaseX: "30", tamanhoBaseY: "20", paredeTubo: "1,5" }).span, "27 x 17 mm");
});

test("omissões, unidades ambíguas e medidas incompatíveis não geram configuração", () => {
  assert.deepEqual(calculate("redondo", { diametroBase: "1 1/4″" }), { diameter: 31.75 });
  assert.equal(calculate("quadrado", { tamanhoBaseX: "20" }), null);
  for (const diametroBase of ["7/0", "7/8 mm", "151", "6"]) {
    assert.ok(calculate("redondo", { diametroBase, paredeTubo: "1" }).error);
  }
  assert.ok(calculate("oblongo", { tamanhoBaseX: "16", tamanhoBaseY: "30", paredeTubo: "1" }).error);
  assert.ok(calculate("quadrado", { tamanhoBaseX: "30", tamanhoBaseY: "8", paredeTubo: "2" }).error);
});
