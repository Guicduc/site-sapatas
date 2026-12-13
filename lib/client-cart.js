import { buildConfigurationSku, calculateLeadTime, getCategoryBySlug, getFormat } from "./client-configurator-data.js";
import { calculateClientPricePreview } from "./client-pricing-preview.js";
import { formatMeasurementValue, getParameterMeasurementSystem, MEASUREMENT_SYSTEMS } from "./measurement-units.js";

export const MAX_CART_ITEM_QUANTITY = 999;

// Mesmo limite do servidor (lib/order-limits.js): inteiro entre 1 e 999.
export function clampCartQuantity(value) {
  const quantity = Math.floor(Number(value));
  if (!Number.isFinite(quantity) || quantity < 1) return 1;
  return Math.min(quantity, MAX_CART_ITEM_QUANTITY);
}

// Refresh saved configurations without importing the server's detailed slice dataset.
export function updateClientCartItem(item, quantity = item.quantity) {
  const safeQuantity = clampCartQuantity(quantity);
  const format = getFormat(getCategoryBySlug(item.categorySlug), item.formatSlug);
  if (!format) {
    return { ...item, quantity: safeQuantity, priceBrl: Math.round(Number(item.unitPriceBrl || 0) * safeQuantity * 100) / 100 };
  }
  const priceBreakdown = calculateClientPricePreview(format, item.values || {}, safeQuantity);
  return {
    ...item,
    sku: buildConfigurationSku(format, item.values || {}, { color: item.color }),
    quantity: safeQuantity,
    unitPriceBrl: priceBreakdown.unitPriceBrl,
    priceBrl: priceBreakdown.totalPriceBrl,
    priceBreakdown,
    leadTimeDays: calculateLeadTime(format, safeQuantity, priceBreakdown.printMinutes)
  };
}

export function restoreClientCart(saved) {
  const items = JSON.parse(saved);
  if (!Array.isArray(items)) return [];
  return items.filter((item) => item && typeof item === "object" && !Array.isArray(item))
    .map((item) => updateClientCartItem(item));
}

function getItemFormat(item) {
  const category = getCategoryBySlug(item?.categorySlug);
  return category ? getFormat(category, item.formatSlug) : null;
}

/**
 * Nome do item para o cliente (carrinho, confirmacao): o nome curto do catalogo
 * (ui.summaryName), sem repetir categoria e formato ("Sapata U Sapata U").
 */
export function getCartItemName(item) {
  const format = getItemFormat(item);
  if (format?.summaryName) return format.summaryName;

  const categoryName = String(item?.categoryName || "").trim();
  const formatName = String(item?.formatName || "").trim();
  if (!categoryName) return formatName;
  if (!formatName) return categoryName;

  const lowerCategory = categoryName.toLowerCase();
  const lowerFormat = formatName.toLowerCase();
  if (lowerFormat.includes(lowerCategory)) return formatName;
  if (lowerCategory.includes(lowerFormat)) return categoryName;
  return `${categoryName} ${lowerFormat}`;
}

/**
 * Valor de medida para exibir ao cliente. Os valores ficam sempre em mm no item;
 * quando o cliente configurou em polegadas (measurementUnit "in"), mostra a fracao em pol.
 * Em mm usa virgula decimal (22,5 mm).
 */
export function formatCartMeasurement(value, unit = "mm", measurementUnit = "mm") {
  const numericValue = Number(value);
  if (value === "" || value === null || value === undefined || !Number.isFinite(numericValue)) {
    return "";
  }

  if (unit === "mm" && measurementUnit === "in") {
    const inches = formatMeasurementValue(numericValue, "mm", MEASUREMENT_SYSTEMS.IMPERIAL);
    if (inches) return `${inches} pol`;
  }

  const formatted = numericValue.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return unit ? `${formatted} ${unit}` : formatted;
}

/**
 * Medidas e opcoes aplicaveis do item, com rotulos do catalogo. Opcoes (booleanas) so
 * aparecem quando ligadas ("Sim"); medidas que dependem de uma opcao desligada somem.
 * Aceita booleanos do carrinho (true/false) e do pedido salvo (1/0).
 */
export function getCartItemMeasurements(item) {
  const values = item?.values || {};
  const measurementUnit = item?.measurementUnit === "in" ? "in" : "mm";
  const format = getItemFormat(item);

  if (!format) {
    return Object.entries(values)
      .filter(([, value]) => typeof value !== "boolean" && value !== "" && value != null)
      .map(([key, value]) => ({ key, label: humanizeKey(key), value: formatCartMeasurement(value, "mm", measurementUnit) }))
      .filter((measurement) => measurement.value);
  }

  return format.parameters
    .filter((parameter) => !parameter.dependsOn || isOptionEnabled(values[parameter.dependsOn]))
    .map((parameter) => {
      if (parameter.type === "boolean") {
        return isOptionEnabled(values[parameter.key])
          ? { key: parameter.key, label: parameter.label, value: "Sim", option: true }
          : null;
      }

      return {
        key: parameter.key,
        label: parameter.label,
        value: formatCartMeasurement(
          values[parameter.key],
          parameter.unit || "",
          getParameterMeasurementSystem(parameter, MEASUREMENT_SYSTEMS.IMPERIAL) === MEASUREMENT_SYSTEMS.METRIC
            ? "mm"
            : measurementUnit
        )
      };
    })
    .filter((measurement) => measurement?.value);
}

/** Medidas do item para reabrir o configurador ja preenchido (lib/configurator-prefill.js). */
export function buildCartItemEditHref(item) {
  const format = getItemFormat(item);
  const params = new URLSearchParams();
  if (item?.formatSlug) params.set("formato", item.formatSlug);

  for (const parameter of format?.parameters || []) {
    if (parameter.type === "boolean") continue;
    if (parameter.dependsOn && !isOptionEnabled(item.values?.[parameter.dependsOn])) continue;
    const value = item.values?.[parameter.key];
    if (value !== undefined && value !== null && value !== "") {
      params.set(parameter.key, String(value));
    }
  }

  if (item?.id) params.set("editar", item.id);
  return `/configurar/${item?.categorySlug || ""}?${params.toString()}`;
}

function isOptionEnabled(value) {
  return value === true || value === 1 || value === "1" || value === "true";
}

function humanizeKey(key) {
  return String(key || "")
    .replace(/([A-Z])/g, " $1")
    .toLowerCase()
    .replace(/^./, (letter) => letter.toUpperCase());
}
