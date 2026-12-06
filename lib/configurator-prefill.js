// Medidas pre-preenchidas no configurador via query string, por exemplo
// /configurar/ponteira-interna-tubo?formato=quadrado&tamanhoBaseX=20&tamanhoBaseY=20.
//
// Usado pelas paginas de medida (/medidas/[slug]), pelo feed do Merchant Center e por anuncios
// de medida exata. O canonical do configurador continua sem query (buildPageMetadata), entao
// as variacoes de URL nao viram paginas duplicadas.
//
// Regras: so entram parametros dimensionais do formato, numericos e dentro de min/max. Se a
// combinacao final for invalida (por exemplo, vao interno menor que o minimo), nada e aplicado
// e o configurador abre com os valores padrao.

import { getInitialValues, validateConfiguration } from "./configurator-data.js";

function dimensionParameters(format) {
  return (format?.parameters || []).filter((parameter) => parameter.type !== "boolean");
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

  for (const parameter of dimensionParameters(format)) {
    const raw = firstValue(searchParams?.[parameter.key]);

    if (raw === undefined || raw === null || String(raw).trim() === "") {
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
