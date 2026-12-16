import {
  buildConfigurationSku,
  calculateOrderLeadTime,
  calculatePriceBreakdown,
  getCategoryBySlug,
  getFormat
} from "./configurator-data.js";
import { calculateCommerceAdjustments } from "./commerce-adjustments.js";
import { assertCartItemsLimits } from "./order-limits.js";
import { getProductManifestByRoute } from "./product-registry.js";
import { evaluatePromotion, publicPromotionResult } from "./promotion-policy.js";
import { fetchWithTimeout, readTimeoutMs } from "./provider-timeout.js";
import { buildDeliveryEstimate } from "./production-lead-time.js";

const melhorEnvioProductionBaseUrl = "https://www.melhorenvio.com.br/api/v2";
const melhorEnvioSandboxBaseUrl = "https://sandbox.melhorenvio.com.br/api/v2";
const manualPostingFulfillment = {
  fulfillmentMode: "manual_posting",
  fulfillmentLabel: "Postagem manual"
};

// CEP com mais de 8 digitos e invalido: truncar poderia cotar outro destino.
export function sanitizePostalCode(value) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.length > 8 ? "" : digits;
}

export function hasRealShippingProvider() {
  return getShippingProvider() === "melhor_envio";
}

export async function quoteShippingForCheckout({ items = [], shippingAddress = {}, couponCode = "", customer = {} } = {}) {
  const normalizedItems = normalizeShippingItems(items);
  const itemsSubtotalBrl = roundMoney(
    normalizedItems.reduce((sum, item) => sum + Number(item.totalPriceBrl || 0), 0)
  );
  const quote = await quoteShipping({ items: normalizedItems, shippingAddress, itemsSubtotalBrl });
  const promotion = await evaluatePromotion({ couponCode, subtotalBrl: itemsSubtotalBrl, shipping: quote, customer });
  const commerce = calculateCommerceAdjustments({
    itemsSubtotalBrl,
    shippingAddress,
    promotion: publicPromotionResult(promotion),
    shippingQuote: quote
  });
  const deliveryEstimate = buildDeliveryEstimate(
    calculateOrderLeadTime(normalizedItems).days,
    commerce.shipping?.deliveryTimeDays
  );

  return { quote, commerce, deliveryEstimate, items: normalizedItems };
}

export async function quoteShipping({ items = [], shippingAddress = {}, itemsSubtotalBrl = 0 } = {}) {
  const provider = getShippingProvider();
  const fallback = calculateCommerceAdjustments({
    itemsSubtotalBrl,
    shippingAddress
  }).shipping;

  if (provider !== "melhor_envio") {
    return {
      ...fallback,
      provider: "manual",
      source: "manual",
      mode: "estimated_manual",
      ...manualPostingFulfillment
    };
  }

  if (sanitizePostalCode(shippingAddress?.postalCode).length !== 8) {
    return {
      ...fallback,
      provider,
      source: "melhor_envio",
      status: "pending_address",
      ...manualPostingFulfillment,
      message: "Informe o CEP de entrega para calcular o frete."
    };
  }

  if (!process.env.MELHOR_ENVIO_ACCESS_TOKEN || !sanitizePostalCode(process.env.SHIPPING_ORIGIN_POSTAL_CODE)) {
    return {
      ...fallback,
      provider,
      source: "manual_fallback",
      status: "provider_not_configured",
      ...manualPostingFulfillment,
      // Sem credenciais do Melhor Envio (status provider_not_configured): estimativa por UF.
      message: "Frete estimado para o seu estado, com envio pelos Correios."
    };
  }

  try {
    return await quoteMelhorEnvio({ items, shippingAddress });
  } catch (error) {
    return {
      ...fallback,
      provider,
      source: "manual_fallback",
      status: "provider_error",
      ...manualPostingFulfillment,
      error: {
        code: error.code || "shipping_provider_error",
        message: error.message || "Falha ao cotar frete no provedor."
      },
      message: "Frete estimado para o seu estado, com envio pelos Correios."
    };
  }
}

async function quoteMelhorEnvio({ items, shippingAddress }) {
  const payload = buildMelhorEnvioPayload({ items, shippingAddress });
  const timeoutMs = readTimeoutMs("MELHOR_ENVIO_TIMEOUT_MS", 8_000);
  // Timeout vira erro com code e cai no fallback manual (status provider_error).
  const response = await fetchWithTimeout(`${getMelhorEnvioBaseUrl()}/me/shipment/calculate`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.MELHOR_ENVIO_ACCESS_TOKEN}`,
      "User-Agent": getMelhorEnvioUserAgent()
    },
    body: JSON.stringify(payload),
    cache: "no-store"
  }, {
    timeoutMs,
    timeoutCode: "melhor_envio_timeout",
    timeoutMessage: `Melhor Envio não respondeu em ${timeoutMs}ms.`
  });
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(readProviderError(data) || "Melhor Envio rejeitou a cotação de frete.");
    error.code = "melhor_envio_quote_failed";
    error.status = response.status;
    error.raw = data;
    throw error;
  }

  const services = normalizeMelhorEnvioQuotes(data);
  const selected = selectShippingService(services);

  if (!selected) {
    const error = new Error(readUnavailableServices(data) || "Melhor Envio não retornou serviço de frete disponível.");
    error.code = "melhor_envio_no_service";
    error.raw = data;
    throw error;
  }

  return {
    ...selected,
    alternatives: services
      .filter((service) => service.quoteId !== selected.quoteId)
      .map(stripQuoteRawData),
    request: {
      fromPostalCode: payload.from.postal_code,
      toPostalCode: payload.to.postal_code,
      productCount: payload.products.length,
      services: payload.options?.services || ""
    }
  };
}

export function buildMelhorEnvioPayload({ items = [], shippingAddress = {} } = {}) {
  const products = buildMelhorEnvioProducts(items);

  if (!products.length) {
    const error = new Error("Inclua ao menos um item para cotar o frete.");
    error.code = "shipping_items_required";
    throw error;
  }

  return {
    from: { postal_code: sanitizePostalCode(process.env.SHIPPING_ORIGIN_POSTAL_CODE) },
    to: { postal_code: sanitizePostalCode(shippingAddress.postalCode) },
    products,
    options: buildMelhorEnvioOptions()
  };
}

function buildMelhorEnvioProducts(items) {
  assertCartItemsLimits(items);
  return items.map((item) => {
    const dimensions = shippingDimensionsForItem(item);
    const quantity = Number(item.quantity ?? 1);
    // O peso existe somente no payload efemero enviado ao provedor de frete.
    // Nao e devolvido nem persistido como dado operacional do pedido.
    const weightKg = calculateShippingWeightKg(item);
    const insuranceValue = roundMoney(item.unitPriceBrl || item.totalPriceBrl || 0);

    return {
      id: cleanText(item.sku || item.id, 120),
      width: dimensions.widthCm,
      height: dimensions.heightCm,
      length: dimensions.lengthCm,
      weight: weightKg,
      insurance_value: Math.max(0.01, insuranceValue),
      quantity
    };
  });
}

function buildMelhorEnvioOptions() {
  const services = String(process.env.MELHOR_ENVIO_SERVICE_IDS || "")
    .split(",")
    .map((service) => service.trim())
    .filter(Boolean);

  return {
    receipt: false,
    own_hand: false,
    collect: false,
    ...(services.length ? { services: services.join(",") } : {})
  };
}

function normalizeMelhorEnvioQuotes(data) {
  return (Array.isArray(data) ? data : [])
    .filter((service) => !service.error)
    .map((service) => {
      // `discount` e o desconto aplicado, nao um preco: nunca usar como fallback.
      const amount = Number(service.custom_price ?? service.price ?? 0);
      const deliveryTime = Number(service.custom_delivery_time ?? service.delivery_time ?? 0);
      const serviceId = String(service.id || "");
      const serviceName = service.name || "Frete";
      const companyName = service.company?.name || "";
      return {
        status: "quoted",
        provider: "melhor_envio",
        source: "melhor_envio",
        mode: "real_time",
        ...manualPostingFulfillment,
        serviceId,
        serviceName,
        companyName,
        amountBrl: roundMoney(amount),
        originalAmountBrl: roundMoney(amount),
        deliveryTimeDays: Number.isFinite(deliveryTime) && deliveryTime > 0 ? deliveryTime : null,
        quoteId: serviceId
          ? `melhor_envio:${serviceId}:${roundMoney(amount)}:${deliveryTime || 0}`
          : "",
        raw: {
          id: serviceId,
          name: serviceName,
          company: companyName,
          currency: service.currency,
          price: service.price,
          custom_price: service.custom_price,
          discount: service.discount,
          delivery_time: service.delivery_time,
          custom_delivery_time: service.custom_delivery_time
        },
        message: formatShippingMessage(service, amount, deliveryTime)
      };
    })
    .filter((service) => service.amountBrl > 0);
}

function selectShippingService(services) {
  const preferredIds = String(process.env.MELHOR_ENVIO_PREFERRED_SERVICE_IDS || "")
    .split(",")
    .map((service) => service.trim())
    .filter(Boolean);

  if (preferredIds.length) {
    const preferred = services
      .filter((service) => preferredIds.includes(service.serviceId))
      .sort((left, right) => left.amountBrl - right.amountBrl)[0];
    if (preferred) return preferred;
  }

  return services.sort((left, right) => left.amountBrl - right.amountBrl)[0] || null;
}

function stripQuoteRawData(service) {
  const { raw: _raw, alternatives: _alternatives, ...safeService } = service;
  return safeService;
}

export function normalizeShippingItems(items = []) {
  assertCartItemsLimits(items);
  return items.map((item) => {
    const categorySlug = cleanText(item.categorySlug, 80);
    const formatSlug = cleanText(item.formatSlug, 80);
    const category = getCategoryBySlug(categorySlug);
    const format = category ? getFormat(category, formatSlug) : null;
    const values = normalizeValues(item.values);
    const quantity = Number(item.quantity ?? 1);
    const priceBreakdown = format ? calculatePriceBreakdown(format, values, quantity) : item.priceBreakdown || {};

    return {
      id: cleanText(item.id, 80),
      categorySlug,
      categoryName: category?.name || cleanText(item.categoryName, 120),
      formatSlug,
      formatName: format?.name || cleanText(item.formatName, 120),
      sku: format ? buildConfigurationSku(format, values, { color: item.color }) : cleanText(item.sku, 120),
      values,
      quantity,
      unitPriceBrl: roundMoney(priceBreakdown.unitPriceBrl ?? item.unitPriceBrl),
      totalPriceBrl: roundMoney(priceBreakdown.totalPriceBrl ?? item.totalPriceBrl ?? item.priceBrl),
      priceBreakdown
    };
  });
}

export function shippingDimensionsForItem(item = {}) {
  const values = item.values || {};
  const paddingCm = getPackagingPaddingCm();
  const format = getFormat(getCategoryBySlug(item.categorySlug), item.formatSlug);
  const drawingType = format?.drawingType || getProductManifestByRoute(item.categorySlug, item.formatSlug)?.drawingType;

  // Sapata U de tubo quadrado/retangular: canal reto com laterais rentes ao topo do tubo e
  // pinos voltados para dentro do canal, entao a caixa e o perfil externo do U.
  if (drawingType === "base-u-rect") {
    const tubeWidthMm = firstPositive([values.tamanhoBaseX]);
    const tubeHeightMm = firstPositive([values.tamanhoBaseY]);
    const thicknessMm = firstPositive([values.espessura]);
    const lengthMm = firstPositive([values.comprimento]);

    return {
      widthCm: normalizeDimensionCm((tubeWidthMm + thicknessMm * 2) / 10 + paddingCm),
      lengthCm: normalizeDimensionCm(lengthMm / 10 + paddingCm),
      heightCm: normalizeDimensionCm((tubeHeightMm + thicknessMm) / 10 + paddingCm)
    };
  }

  if (item.categorySlug === "sapata-u") {
    const diameterMm = firstPositive([values.diametro]);
    const thicknessMm = firstPositive([values.espessura]);
    const lengthMm = firstPositive([values.comprimento]);
    const outerDiameterMm = diameterMm + thicknessMm * 2;

    return {
      widthCm: normalizeDimensionCm(outerDiameterMm / 10 + paddingCm),
      lengthCm: normalizeDimensionCm(lengthMm / 10 + paddingCm),
      heightCm: normalizeDimensionCm(diameterMm / 10 + paddingCm)
    };
  }

  if (drawingType === "tube-round-spherical") {
    const diameterMm = firstPositive([values.diametroBase]);
    const neckHeightMm = firstPositive([values.alturaPescoco]);

    return {
      widthCm: normalizeDimensionCm(diameterMm / 10 + paddingCm),
      lengthCm: normalizeDimensionCm(diameterMm / 10 + paddingCm),
      heightCm: normalizeDimensionCm((diameterMm / 2 + neckHeightMm) / 10 + paddingCm)
    };
  }

  const lineEnvelope = drawingType ? line202612EnvelopesMm[drawingType] : null;
  if (lineEnvelope) {
    const [widthEnvelopeMm, lengthEnvelopeMm, heightEnvelopeMm] = lineEnvelope(numericValues(values));

    return {
      widthCm: normalizeDimensionCm(widthEnvelopeMm / 10 + paddingCm),
      lengthCm: normalizeDimensionCm(lengthEnvelopeMm / 10 + paddingCm),
      heightCm: normalizeDimensionCm(heightEnvelopeMm / 10 + paddingCm)
    };
  }

  const widthMm = firstPositive([
    values.tamanhoBaseX,
    values.largura,
    values.larguraInterna,
    values.diametro,
    values.diametroBase
  ]);
  const lengthMm = firstPositive([
    values.tamanhoBaseY,
    values.comprimento,
    values.alturaInterna,
    values.diametro,
    values.diametroBase,
    widthMm
  ]);
  const heightMm = firstPositive([
    values.alturaBase,
    values.altura,
    values.alturaApoio,
    6
  ]) + firstPositive([
    values.pescoco ? values.alturaPescoco : 0,
    item.categorySlug === "ponteira-interna-tubo" ? values.alturaPescoco : 0,
    0
  ]);
  return {
    widthCm: normalizeDimensionCm(widthMm / 10 + paddingCm),
    lengthCm: normalizeDimensionCm(lengthMm / 10 + paddingCm),
    heightCm: normalizeDimensionCm(heightMm / 10 + paddingCm)
  };
}

// Envelope [largura, comprimento, altura] em mm das pecas da linha 2026-12 (catalog/products),
// com folga para paredes, abas e garras que nao sao parametros publicos. Estimativa de caixa
// para cotacao, nao geometria de fabricacao.
const CAP_WALL_MM = 5;
const CAP_SOLE_MM = 3;
const line202612EnvelopesMm = Object.freeze({
  "cap-round": (v) => [v.diametro + CAP_WALL_MM, v.diametro + CAP_WALL_MM, v.profundidade + CAP_SOLE_MM],
  "cap-rect": (v) => [v.largura + CAP_WALL_MM, v.profundidadePerfil + CAP_WALL_MM, v.profundidade + CAP_SOLE_MM],
  "cap-oblong": (v) => [v.largura + v.trechoReto + CAP_WALL_MM, v.largura + CAP_WALL_MM, v.profundidade + CAP_SOLE_MM],
  "cap-triangle": (v) => [v.lado + 2 * CAP_WALL_MM, v.lado * 0.87 + 2 * CAP_WALL_MM, v.profundidade + CAP_SOLE_MM],
  "cap-angle": (v) => [v.abaX + CAP_WALL_MM, v.abaY + CAP_WALL_MM, v.profundidade + CAP_SOLE_MM],
  "cap-inclined": (v) => {
    const angle = (v.angulo * Math.PI) / 180;
    const outer = v.diametro + CAP_WALL_MM;
    const depth = v.profundidade + CAP_SOLE_MM;
    return [outer / Math.cos(angle) + depth * Math.sin(angle), outer, depth * Math.cos(angle) + outer * Math.sin(angle)];
  },
  "sled-round-clip": (v) => [v.diametro + 2 * v.espessura + 4, v.comprimento, v.diametro + 2 * v.espessura],
  "grommet-round": (v) => [v.diametroFuro + 2 * v.abaLargura + 2, v.diametroFuro + 2 * v.abaLargura + 2, v.espessuraChapa + 4],
  "grommet-oblong": (v) => [v.comprimentoFuro + 2 * v.abaLargura + 2, v.larguraFuro + 2 * v.abaLargura + 2, v.espessuraChapa + 4],
  "panel-bumper": (v) => [v.diametroFuro + 2 * v.abaLargura, v.diametroFuro + 2 * v.abaLargura, v.alturaCabeca + v.espessuraChapa + 4],
  "panel-plug": (v) => [v.diametroFuro + 2 * v.abaLargura, v.diametroFuro + 2 * v.abaLargura, v.alturaCabeca + v.espessuraChapa + 2],
  "glide-cap": (v) => [v.diametro + CAP_WALL_MM, v.diametro + CAP_WALL_MM, v.alturaGlide + CAP_SOLE_MM],
  "leveler-sole": (v) => [v.diametro + 2 * v.espessura, v.diametro + 2 * v.espessura, v.alturaAro + v.espessura],
  "felt-base": (v) => [v.diametroFeltro + 6, v.diametroFeltro + 6, v.rebaixo + 6],
  "flange-bushing": (v) => {
    const outer = v.diametroInterno + 2 * v.parede + 2 * v.abaLargura;
    return [outer, outer, v.alturaCorpo + v.abaEspessura];
  },
  "nut-foot": (v) => [v.diametro, v.diametro, v.altura],
  "vise-jaw": (v) => [v.comprimento, v.espessuraMordente + 6, v.alturaProtecao + 3],
  "door-wedge": (v) => [v.comprimento, v.largura, v.alturaMaxima],
  "corner-guard": (v) => [v.aba + v.parede, v.aba + v.parede, v.espessuraTampo + 2 * v.parede],
  "cable-organizer": (v) => [v.quantidadeCanais * (v.diametroCabo + 3) + 3, v.comprimento, v.diametroCabo + v.alturaBase + 2],
  "pot-riser": (v) => [v.diametro, v.diametro, v.altura]
});

function numericValues(values) {
  return new Proxy(values, {
    get(target, key) {
      const value = Number(target[key]);
      return Number.isFinite(value) && value > 0 ? value : 0;
    }
  });
}

function normalizeDimensionCm(value) {
  const minimum = getMinimumProductDimensionCm();
  return roundMetric(Math.max(minimum, Number(value || minimum)), 2);
}

function firstPositive(values) {
  const found = values.find((value) => Number(value) > 0);
  return Number(found || 0);
}

function normalizeValues(values = {}) {
  return Object.fromEntries(
    Object.entries(values || {})
      .slice(0, 20)
      .map(([key, value]) => [cleanText(key, 60), normalizeValue(value)])
  );
}

function normalizeValue(value) {
  if (typeof value === "boolean") return value;
  const number = Number(value);
  return Number.isFinite(number) ? number : cleanText(value, 60);
}

function getShippingProvider() {
  return String(process.env.SHIPPING_PROVIDER || "manual").trim().toLowerCase();
}

function getMelhorEnvioBaseUrl() {
  if (process.env.MELHOR_ENVIO_ENV === "production") {
    return process.env.MELHOR_ENVIO_API_BASE_URL || melhorEnvioProductionBaseUrl;
  }
  return process.env.MELHOR_ENVIO_API_BASE_URL || melhorEnvioSandboxBaseUrl;
}

function getMelhorEnvioUserAgent() {
  return process.env.MELHOR_ENVIO_USER_AGENT || "Baseforma (tecnico@baseforma.com.br)";
}

function getPackagingPaddingCm() {
  return safeNumber(process.env.SHIPPING_PRODUCT_PADDING_CM, 0.5);
}

function getPackagingWeightGrams() {
  return safeNumber(process.env.SHIPPING_PACKAGING_WEIGHT_GRAMS, 20);
}

function getMinimumProductDimensionCm() {
  return safeNumber(process.env.SHIPPING_MIN_PRODUCT_DIMENSION_CM, 1);
}

function getMinimumProductWeightKg() {
  return safeNumber(process.env.SHIPPING_MIN_PRODUCT_WEIGHT_KG, 0.01);
}

function formatShippingMessage(service, amount, deliveryTime) {
  const company = service.company?.name ? `${service.company.name} ` : "";
  const days = Number(deliveryTime);
  const prazo = days > 0 ? `, entrega em até ${days} ${days === 1 ? "dia útil" : "dias úteis"}` : "";
  const price = roundMoney(amount).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${company}${service.name || "Frete"}: R$ ${price}${prazo}.`;
}

function calculateShippingWeightKg(item) {
  const productWeightGrams = Math.max(0, Number(item.priceBreakdown?.materialGrams || 0));
  return Math.max(
    getMinimumProductWeightKg(),
    roundMetric((productWeightGrams + getPackagingWeightGrams()) / 1000, 3)
  );
}

function readProviderError(data) {
  if (!data) return "";
  if (typeof data.message === "string") return data.message;
  if (typeof data.error === "string") return data.error;
  if (data.errors && typeof data.errors === "object") {
    return Object.values(data.errors).flat().join(" ");
  }
  return "";
}

function readUnavailableServices(data) {
  if (!Array.isArray(data)) return "";
  const errors = data
    .map((service) => service.error || service.warning || "")
    .filter(Boolean)
    .map((message) => String(message).trim());

  return errors.length ? errors.join(" ") : "";
}

function safeNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function cleanText(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

function roundMoney(value) {
  return Math.round(Number(value || 0) * 100) / 100;
}

function roundMetric(value, precision = 2) {
  const multiplier = 10 ** precision;
  return Math.round(Number(value || 0) * multiplier) / multiplier;
}
