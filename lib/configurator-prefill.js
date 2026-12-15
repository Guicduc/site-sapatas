// Medidas pre-preenchidas no configurador via query string, por exemplo
// /configurar/ponteira-interna-tubo?formato=quadrado&tamanhoBaseX=20&tamanhoBaseY=20.
//
// Usado pelas paginas de medida (/medidas/[slug]), pelo feed do Merchant Center e por anuncios
// de medida exata. O canonical do configurador continua sem query (buildPageMetadata), entao
// as variacoes de URL nao viram paginas duplicadas.
//
// Regras: entram parametros dimensionais do formato, numericos e dentro de min/max, e opcoes
// booleanas (1/0). Se a combinacao final for invalida (por exemplo, vao interno menor que o
// minimo), nada e aplicado e o configurador abre com os valores padrao.
//
// O link de "Copiar configuracao" (lib/configurator-share.js) tambem leva cor e quantidade,
// lidas por parsePrefillOptions.

import { clampCartQuantity } from "./client-cart.js";
import { getInitialValues, validateConfiguration } from "./configurator-data.js";
import { SHARE_COLOR_PARAM, SHARE_QUANTITY_PARAM } from "./configuration-params.js";

const TRUE_VALUES = new Set(["1", "true", "sim"]);
const FALSE_VALUES = new Set(["0", "false", "nao"]);

function parseBoolean(raw) {
  const text = String(raw).trim().toLowerCase();
  if (TRUE_VALUES.has(text)) return true;
  if (FALSE_VALUES.has(text)) return false;
  return undefined;
}

function firstValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

/** Valores de medida validos vindos da URL, ou {} quando nao ha nada aplicavel. */
export function parsePrefillValues(format, searchParams = {}) {
  if (!format) {
    return {};
  }

  const prefill = {};

  for (const parameter of format.parameters || []) {
    const raw = firstValue(searchParams?.[parameter.key]);

    if (raw === undefined || raw === null || String(raw).trim() === "") {
      continue;
    }

    if (parameter.type === "boolean") {
      const enabled = parseBoolean(raw);
      if (enabled !== undefined) {
        prefill[parameter.key] = enabled;
      }
      continue;
    }

    const value = Number(String(raw).replace(",", "."));

    if (!Number.isFinite(value) || value < parameter.min || value > parameter.max) {
      continue;
    }

    prefill[parameter.key] = value;
  }

  if (Object.keys(prefill).length === 0) {
    return {};
  }

  const merged = { ...getInitialValues(format), ...prefill };
  return validateConfiguration(format, merged).length === 0 ? prefill : {};
}

/**
 * Cor e quantidade vindas do link compartilhado. Cor so vale se a categoria oferece (o mesmo
 * texto do seletor); quantidade e inteira e limitada como no carrinho. Ausentes ficam null.
 */
export function parsePrefillOptions(category, searchParams = {}) {
  const rawColor = firstValue(searchParams?.[SHARE_COLOR_PARAM]);
  const rawQuantity = firstValue(searchParams?.[SHARE_QUANTITY_PARAM]);
  const color = typeof rawColor === "string"
    ? (category?.colors || []).find((item) => item.toLowerCase() === rawColor.trim().toLowerCase()) || null
    : null;
  const quantity = rawQuantity !== undefined && /^\s*\d+\s*$/.test(String(rawQuantity))
    ? clampCartQuantity(rawQuantity)
    : null;

  return { color, quantity };
}

/** Link do configurador com o formato e as medidas ja preenchidas. */
export function buildConfiguratorHref(categorySlug, formatSlug, values = {}) {
  const params = new URLSearchParams();

  if (formatSlug) {
    params.set("formato", formatSlug);
  }

  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  }

  const query = params.toString();
  return `/configurar/${categorySlug}${query ? `?${query}` : ""}`;
}
