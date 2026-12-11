// Valores iniciais do configurador e o item do evento view_item/ViewContent.
//
// O configurador abre com as medidas da URL (validadas no servidor por parsePrefillValues)
// somente no formato para o qual elas vieram; ao trocar de formato volta aos valores padrao.
// O view_item precisa refletir exatamente o que a pessoa ve ao abrir: o preco de 1 unidade e o
// SKU dessas medidas, os mesmos da pagina de medida, do JSON-LD e do feed do Merchant Center.
// Modulo seguro para o navegador (so dados de cliente).

import { calculateClientPricePreview } from "./client-pricing-preview.js";
import {
  buildConfigurationSku,
  getInitialValues,
  validateConfiguration
} from "./client-configurator-data.js";

/** Valores padrao do formato com o prefill aplicado quando ele e deste formato. */
export function withPrefill(format, prefill) {
  const defaults = getInitialValues(format);

  return prefill?.formatSlug === format.slug ? { ...defaults, ...prefill.values } : defaults;
}

/**
 * Dados do view_item para o formato aberto: preco unitario (quantidade 1) e SKU das medidas
 * realmente usadas, com a cor que o configurador seleciona (a do link compartilhado, quando
 * veio para este formato, ou a padrao da categoria).
 */
export function buildConfiguratorViewItem(category, format, prefill) {
  const values = withPrefill(format, prefill);
  const preview = calculateClientPricePreview(format, values, 1);
  const pricingAvailable = preview.pricingAvailable !== false;
  const valid = pricingAvailable && validateConfiguration(format, values).length === 0;

  return {
    category,
    format,
    values,
    unitPriceBrl: pricingAvailable ? preview.unitPriceBrl : null,
    sku: valid ? buildConfigurationSku(format, values, { color: prefillColor(category, format, prefill) }) : ""
  };
}

/** Cor que o configurador abre: a do prefill (link compartilhado) neste formato, ou a padrao. */
export function prefillColor(category, format, prefill) {
  return (prefill?.formatSlug === format.slug && prefill.color) || category.colors[0];
}
