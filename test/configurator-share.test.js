import assert from "node:assert/strict";
import test from "node:test";

import { getCategoryBySlug as getClientCategoryBySlug, getFormat as getClientFormat } from "../lib/client-configurator-data.js";
import { getCategoryBySlug, getFormat, getInitialValues } from "../lib/configurator-data.js";
import { parsePrefillOptions, parsePrefillValues } from "../lib/configurator-prefill.js";
import { buildConfigurationSharePath, buildConfigurationShareText } from "../lib/configurator-share.js";
import { buildConfiguratorViewItem, prefillColor, withPrefill } from "../lib/configurator-view-item.js";

const siteUrl = "https://example.com";

function searchParamsFromPath(path) {
  return Object.fromEntries(new URL(path, siteUrl).searchParams.entries());
}

test("link compartilhado reabre medidas, opcoes, cor e quantidade", () => {
  const clientCategory = getClientCategoryBySlug("sapata-base-lisa");
  const clientFormat = getClientFormat(clientCategory, "quadrada");
  const values = {
    ...getInitialValues(clientFormat),
    tamanhoBaseX: 40,
    tamanhoBaseY: 25,
    pescoco: true,
    alturaPescoco: 15,
    diametroPescoco: 6
  };
  const color = clientCategory.colors.at(-1);

  const path = buildConfigurationSharePath({
    categorySlug: clientCategory.slug,
    format: clientFormat,
    values,
    color,
    defaultColor: clientCategory.colors[0],
    quantity: 12
  });

  assert.match(path, /^\/configurar\/sapata-base-lisa\?formato=quadrada&/);

  const params = searchParamsFromPath(path);
  const category = getCategoryBySlug("sapata-base-lisa");
  const format = getFormat(category, params.formato);
  const prefill = parsePrefillValues(format, params);

  assert.deepEqual({ ...getInitialValues(format), ...prefill }, values);
  assert.deepEqual(parsePrefillOptions(category, params), { color, quantity: 12 });
});

test("link compartilhado omite medidas de opcao desligada, cor padrao e quantidade 1", () => {
  const category = getClientCategoryBySlug("sapata-base-lisa");
  const format = getClientFormat(category, "quadrada");
  const path = buildConfigurationSharePath({
    categorySlug: category.slug,
    format,
    values: { ...getInitialValues(format), pescoco: false },
    color: category.colors[0],
    defaultColor: category.colors[0],
    quantity: 1
  });
  const params = searchParamsFromPath(path);

  assert.equal(params.pescoco, "0");
  assert.equal(params.alturaPescoco, undefined);
  assert.equal(params.cor, undefined);
  assert.equal(params.quantidade, undefined);
});

test("parsePrefillValues aceita opcoes booleanas e ignora valores desconhecidos", () => {
  const format = getFormat(getCategoryBySlug("sapata-base-lisa"), "quadrada");

  assert.deepEqual(parsePrefillValues(format, { pescoco: "1" }), { pescoco: true });
  assert.deepEqual(parsePrefillValues(format, { pescoco: "0" }), { pescoco: false });
  assert.deepEqual(parsePrefillValues(format, { pescoco: "talvez" }), {});
});

test("parsePrefillOptions so aceita cor da categoria e quantidade inteira limitada", () => {
  const category = getCategoryBySlug("sapata-base-lisa");

  assert.deepEqual(parsePrefillOptions(category, {}), { color: null, quantity: null });
  assert.deepEqual(parsePrefillOptions(category, { cor: "Roxo", quantidade: "abc" }), { color: null, quantity: null });
  assert.deepEqual(parsePrefillOptions(category, { cor: category.colors[1].toLowerCase() }), {
    color: category.colors[1],
    quantity: null
  });
  assert.equal(parsePrefillOptions(category, { quantidade: "0" }).quantity, 1);
  assert.equal(parsePrefillOptions(category, { quantidade: "5000" }).quantity, 999);
  assert.equal(parsePrefillOptions(category, { quantidade: "2.5" }).quantity, null);
});

test("cor do link vale so no formato para o qual veio, inclusive no view_item", () => {
  const category = getClientCategoryBySlug("sapata-base-lisa");
  const quadrada = getClientFormat(category, "quadrada");
  const redonda = getClientFormat(category, "redonda");
  const prefill = { formatSlug: "quadrada", values: {}, color: category.colors[1] };

  assert.equal(prefillColor(category, quadrada, prefill), category.colors[1]);
  assert.equal(prefillColor(category, redonda, prefill), category.colors[0]);
  assert.equal(prefillColor(category, quadrada, null), category.colors[0]);
  assert.deepEqual(withPrefill(quadrada, prefill), getInitialValues(quadrada));
  assert.ok(buildConfiguratorViewItem(category, quadrada, prefill).sku);
});

test("texto copiado traz nome, medidas, opcoes ligadas, cor, quantidade e link", () => {
  const category = getClientCategoryBySlug("sapata-base-lisa");
  const format = getClientFormat(category, "quadrada");
  const text = buildConfigurationShareText({
    productName: "Sapata quadrada",
    categorySlug: category.slug,
    format,
    values: { ...getInitialValues(format), tamanhoBaseX: 40, pescoco: true },
    color: "Preto",
    quantity: 3,
    url: `${siteUrl}/configurar/sapata-base-lisa?formato=quadrada`
  });
  const lines = text.split("\n");

  assert.equal(lines[0], "Sapata quadrada");
  assert.match(lines[1], /Largura da base: 40 mm/);
  assert.match(lines[1], /Pino de encaixe/);
  assert.match(lines[1], /Altura do pino: 12 mm/);
  assert.equal(lines[2], "Cor: Preto · Quantidade: 3");
  assert.equal(lines[3], `${siteUrl}/configurar/sapata-base-lisa?formato=quadrada`);
});
