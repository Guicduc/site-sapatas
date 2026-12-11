// Configuracao compartilhavel do configurador: o botao "Copiar configuracao" monta um link que
// reabre o mesmo formato, medidas, opcoes, cor e quantidade, e um texto curto para mandar
// por WhatsApp ou e-mail. Os parametros sao lidos de volta por lib/configurator-prefill.js
// (parsePrefillValues e parsePrefillOptions). Modulo seguro para o navegador.

import { getCartItemMeasurements } from "./client-cart.js";

export const SHARE_COLOR_PARAM = "cor";
export const SHARE_QUANTITY_PARAM = "quantidade";

/** Caminho (com query) do configurador que reproduz a configuracao. */
export function buildConfigurationSharePath({ categorySlug, format, values = {}, color, defaultColor, quantity }) {
  const params = new URLSearchParams();

  if (format?.slug) {
    params.set("formato", format.slug);
  }

  for (const parameter of format?.parameters || []) {
    const value = values[parameter.key];

    if (parameter.type === "boolean") {
      params.set(parameter.key, isEnabled(value) ? "1" : "0");
      continue;
    }

    if (parameter.dependsOn && !isEnabled(values[parameter.dependsOn])) {
      continue;
    }

    if (value !== undefined && value !== null && value !== "" && Number.isFinite(Number(value))) {
      params.set(parameter.key, String(value));
    }
  }

  if (color && color !== defaultColor) {
    params.set(SHARE_COLOR_PARAM, color);
  }

  const wholeQuantity = Math.trunc(Number(quantity));
  if (Number.isFinite(wholeQuantity) && wholeQuantity > 1) {
    params.set(SHARE_QUANTITY_PARAM, String(wholeQuantity));
  }

  return `/configurar/${categorySlug}?${params.toString()}`;
}

/**
 * Texto copiado: nome da peca, medidas e opcoes ligadas, cor, quantidade e o link.
 * As medidas seguem a unidade em que a pessoa configurou (mm ou pol).
 */
export function buildConfigurationShareText({
  productName,
  categorySlug,
  format,
  values = {},
  measurementUnit = "mm",
  color,
  quantity,
  url
}) {
  const measurements = getCartItemMeasurements({
    categorySlug,
    formatSlug: format?.slug,
    values,
    measurementUnit
  })
    .map((measurement) => (measurement.option ? measurement.label : `${measurement.label}: ${measurement.value}`))
    .join(" · ");
  const details = [color && `Cor: ${color}`, quantity && `Quantidade: ${quantity}`].filter(Boolean).join(" · ");

  return [productName, measurements, details, url].filter(Boolean).join("\n");
}

function isEnabled(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}
