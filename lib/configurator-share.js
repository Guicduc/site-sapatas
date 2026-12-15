// Configuracao compartilhavel do configurador: o botao "Copiar configuracao" monta um link que
// reabre o mesmo formato, medidas, opcoes, cor e quantidade, e um texto curto para mandar
// por WhatsApp ou e-mail. Os parametros sao lidos de volta por lib/configurator-prefill.js
// (parsePrefillValues e parsePrefillOptions). Modulo seguro para o navegador.

import { getCartItemMeasurements } from "./client-cart.js";
import { buildConfigurationParams } from "./configuration-params.js";

export function buildConfigurationSharePath({ categorySlug, ...options }) {
  const params = buildConfigurationParams(options);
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
