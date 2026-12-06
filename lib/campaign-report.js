// Relatorios de origem dos pedidos (orders.metadata.attribution) e exportacao de conversoes
// offline para o Google Ads. Funcoes puras: a rota/pagina do admin busca os pedidos.

import { PAYMENT_STATUS } from "./order-status.js";
import { isInReportWindow } from "./report-window.js";

const DAY_MS = 24 * 60 * 60 * 1000;

// Precisa ser identico ao nome da acao de conversao criada no Google Ads (sem acento, para
// nao depender de codificacao). Ver docs/marketing/paid-traffic-launch.md.
export const DEFAULT_OFFLINE_CONVERSION_NAME = "Compra importacao";

// Pedidos substituidos por um novo checkout ou que nunca chegaram a pagamento valido nao
// contam como pedidos da campanha.
const IGNORED_PAYMENT_STATUSES = new Set([PAYMENT_STATUS.CANCELLED, PAYMENT_STATUS.REJECTED, PAYMENT_STATUS.EXPIRED]);
// Brasil sem horario de verao desde 2019: offset fixo de Sao Paulo.
const SAO_PAULO_OFFSET_MINUTES = -180;

export const CHANNEL_LABELS = {
  google_ads: "Google Ads",
  meta_ads: "Meta Ads",
  paid_other: "Outra mídia paga",
  organic_search: "Busca orgânica",
  social: "Social (orgânico)",
  email: "E-mail",
  referral: "Referência",
  campaign: "Campanha (utm)",
  direct: "Direto / sem origem"
};

/**
 * Agrupa pedidos pela ultima origem externa registrada. Escopo: pedidos do configurador
 * (sem briefing especial) criados na janela, exceto cancelados, recusados e expirados.
 * A janela e `window` (de `buildReportWindow`, a mesma dos cartoes de /admin/relatorios) ou,
 * sem ela, os ultimos `days` dias corridos ate `now`.
 * Receita aprovada = produtos - desconto (sem frete), o mesmo valor enviado como conversao.
 */
export function buildCampaignReport(orders = [], { now = new Date(), days = 30, window = null } = {}) {
  const since = now.getTime() - days * DAY_MS;
  const rows = new Map();
  let attributedOrders = 0;
  let ordersWithClick = 0;

  for (const order of Array.isArray(orders) ? orders : []) {
    if (!order || order.source === "special_request") continue;
    if (IGNORED_PAYMENT_STATUSES.has(order.paymentStatus)) continue;
    const createdAt = new Date(order.createdAt || 0).getTime();
    if (window ? !isInReportWindow(order.createdAt, window) : (!Number.isFinite(createdAt) || createdAt < since)) continue;

    const attribution = order.metadata?.attribution || null;
    const touch = attribution?.lastTouch || null;
    if (touch) attributedOrders += 1;
    if (attribution?.adClicks) ordersWithClick += 1;

    const channel = touch?.channel || "direct";
    const source = touch?.source || touch?.referrerHost || "";
    const medium = touch?.medium || "";
    const campaign = touch?.campaign || "";
    const key = [channel, source, medium, campaign].join("|");
    const row = rows.get(key) || {
      key,
      channel,
      channelLabel: CHANNEL_LABELS[channel] || channel,
      source,
      medium,
      campaign,
      ordersCount: 0,
      approvedOrdersCount: 0,
      approvedValueBrl: 0
    };

    row.ordersCount += 1;
    if (order.paymentStatus === PAYMENT_STATUS.APPROVED) {
      row.approvedOrdersCount += 1;
      row.approvedValueBrl = roundMoney(row.approvedValueBrl + conversionValue(order));
    }
    rows.set(key, row);
  }

  const sorted = [...rows.values()].sort((left, right) => {
    return right.approvedValueBrl - left.approvedValueBrl
      || right.ordersCount - left.ordersCount
      || left.key.localeCompare(right.key);
  });

  return { days: window?.days ?? days, rows: sorted, attributedOrders, ordersWithClick };
}

const GA_CLIENT_ID_PATTERN = /^\d{1,20}\.\d{1,20}$/;
const AD_CLICK_FIELDS = ["gclid", "gbraid", "wbraid", "fbclid"];

/**
 * Cobertura de atribuicao dos pedidos PAGOS criados na janela (pedidos do configurador, sem
 * briefing especial nem demonstracao). Devolve so contagens, nunca identificadores.
 *  - withAttribution: ha ultima origem externa registrada no pedido.
 *  - withGaClientId: o pedido guarda um client_id do GA4 (aceite de analytics). Mostra
 *    elegibilidade para medicao server-side, NAO que algum evento foi enviado ao GA4.
 *  - withAdClick: o pedido guarda clique de anuncio (aceite de publicidade).
 * Pedidos antigos sem `metadata.attribution` entram em `paidOrdersCount` e em nenhum outro.
 */
export function buildAttributionCoverage(orders = [], { now = new Date(), days = 30, window = null } = {}) {
  const since = now.getTime() - days * DAY_MS;
  const coverage = { days: window?.days ?? days, paidOrdersCount: 0, withAttribution: 0, withGaClientId: 0, withAdClick: 0 };

  for (const order of Array.isArray(orders) ? orders : []) {
    if (!order || order.source === "special_request" || order.demo || order.metadata?.demo) continue;
    if (order.paymentStatus !== PAYMENT_STATUS.APPROVED) continue;
    const createdAt = new Date(order.createdAt || 0).getTime();
    if (window ? !isInReportWindow(order.createdAt, window) : (!Number.isFinite(createdAt) || createdAt < since)) continue;

    const attribution = order.metadata?.attribution;
    coverage.paidOrdersCount += 1;
    if (!attribution || typeof attribution !== "object") continue;

    const touch = attribution.lastTouch;
    if (touch && typeof touch === "object" && Object.keys(touch).length > 0) coverage.withAttribution += 1;
    if (GA_CLIENT_ID_PATTERN.test(String(attribution.gaClientId || ""))) coverage.withGaClientId += 1;
    const clicks = attribution.adClicks;
    if (clicks && typeof clicks === "object" && AD_CLICK_FIELDS.some((field) => String(clicks[field] || "").length > 0)) {
      coverage.withAdClick += 1;
    }
  }

  return coverage;
}

/**
 * CSV de importacao de conversoes offline por clique (Google Ads > Metas > Conversoes >
 * Uploads). Uma linha por pedido aprovado com gclid, dentro de `days` dias (o Google
 * aceita cliques de ate 90 dias).
 */
export function buildGoogleAdsOfflineConversionsCsv(orders = [], {
  now = new Date(),
  days = 90,
  conversionName = DEFAULT_OFFLINE_CONVERSION_NAME
} = {}) {
  const since = now.getTime() - days * DAY_MS;
  const name = sanitizeCsvText(conversionName) || DEFAULT_OFFLINE_CONVERSION_NAME;
  const lines = [
    "Parameters:TimeZone=-0300",
    "Google Click ID,Conversion Name,Conversion Time,Conversion Value,Conversion Currency"
  ];
  let count = 0;

  const eligible = (Array.isArray(orders) ? orders : [])
    .filter((order) => order?.paymentStatus === PAYMENT_STATUS.APPROVED && !order.demo && !order.metadata?.demo)
    .filter((order) => /^[A-Za-z0-9._-]{4,200}$/.test(String(order.metadata?.attribution?.adClicks?.gclid || "")))
    .filter((order) => {
      const createdAt = new Date(order.createdAt || 0).getTime();
      return Number.isFinite(createdAt) && createdAt >= since;
    })
    .sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt));

  for (const order of eligible) {
    lines.push([
      order.metadata.attribution.adClicks.gclid,
      csvCell(name),
      formatSaoPauloTime(order.createdAt),
      conversionValue(order).toFixed(2),
      "BRL"
    ].join(","));
    count += 1;
  }

  return { csv: `${lines.join("\n")}\n`, count };
}

export function conversionValue(order) {
  const commerce = order?.metadata?.commerce || {};
  const subtotal = Number(commerce.itemsSubtotalBrl);
  const discount = Number(commerce.discount?.amountBrl || 0);

  if (Number.isFinite(subtotal)) return roundMoney(Math.max(0, subtotal - discount));

  const items = Array.isArray(order?.items) ? order.items : [];
  return roundMoney(items.reduce((sum, item) => sum + Number(item.totalPriceBrl || 0), 0));
}

export function formatSaoPauloTime(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const local = new Date(date.getTime() + SAO_PAULO_OFFSET_MINUTES * 60 * 1000);
  const pad = (number) => String(number).padStart(2, "0");
  return `${local.getUTCFullYear()}-${pad(local.getUTCMonth() + 1)}-${pad(local.getUTCDate())} ${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}`;
}

function sanitizeCsvText(value) {
  return String(value || "").replace(/[\r\n]/g, " ").trim().slice(0, 100);
}

function csvCell(value) {
  const text = String(value);
  // Evita injecao de formula em planilhas e escapa aspas.
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function roundMoney(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.round(number * 100) / 100 : 0;
}
