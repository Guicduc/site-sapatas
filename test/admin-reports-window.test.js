import assert from "node:assert/strict";
import { test } from "node:test";

import { buildAttributionCoverage, buildCampaignReport } from "../lib/campaign-report.js";
import { buildOrderAnalytics } from "../lib/order-analytics.js";
import { buildReportWindow, isInReportWindow, saoPauloDateKey } from "../lib/report-window.js";

// 2026-12-06 12:00 em Brasilia. Janela de 30 dias-calendario: 07/11 00:00 (03:00Z) ate agora.
const NOW = new Date("2026-12-06T15:00:00.000Z");

function order(id, overrides = {}) {
  const { productsBrl = 100, discountBrl = 0, shippingBrl = 20, quantity = 2, ...rest } = overrides;
  return {
    id,
    orderNumber: id,
    source: "configurator",
    status: "paid",
    paymentStatus: "approved",
    createdAt: "2026-12-01T15:00:00.000Z",
    items: [{ quantity, totalPriceBrl: productsBrl }],
    metadata: {
      commerce: {
        itemsSubtotalBrl: productsBrl,
        discount: { amountBrl: discountBrl },
        shipping: { amountBrl: shippingBrl },
        totalBrl: productsBrl - discountBrl + shippingBrl
      }
    },
    ...rest
  };
}

const FULL_ATTRIBUTION = {
  lastTouch: { channel: "google_ads", source: "google", medium: "cpc", campaign: "search" },
  adClicks: { gclid: "Cj0KCQ-secret-click", capturedAt: "2026-12-01T15:00:00.000Z" },
  gaClientId: "1234567890.1700000000"
};

test("janela cobre 30 dias-calendario de Brasilia e exclui o instante anterior ao inicio", () => {
  const window = buildReportWindow({ now: NOW });

  assert.equal(window.days, 30);
  assert.equal(window.startsAt.toISOString(), "2026-11-07T03:00:00.000Z");
  assert.equal(window.startDateKey, "2026-11-07");
  assert.equal(window.endDateKey, "2026-12-06");
  assert.equal(isInReportWindow("2026-11-07T02:59:59.999Z", window), false);
  assert.equal(isInReportWindow("2026-11-07T03:00:00.000Z", window), true);
  assert.equal(isInReportWindow("2026-12-06T15:00:01.000Z", window), false, "pedido no futuro fica fora");
  assert.equal(isInReportWindow(null, window), false);
  assert.equal(isInReportWindow("nao-e-data", window), false);
  // Madrugada em UTC ainda e o dia anterior em Brasilia.
  assert.equal(saoPauloDateKey("2026-12-06T01:00:00.000Z"), "2026-12-05");
});

test("cartoes da janela ignoram pedidos antigos, que seguem no historico carregado", () => {
  const orders = [
    order("novo-pago", { createdAt: "2026-12-05T13:00:00.000Z" }),
    order("novo-pendente", { createdAt: "2026-12-04T13:00:00.000Z", paymentStatus: "pending", status: "awaiting_payment", productsBrl: 300 }),
    order("antigo-pago", { createdAt: "2026-10-01T13:00:00.000Z", productsBrl: 500 }),
    order("limite-fora", { createdAt: "2026-11-07T02:59:00.000Z", productsBrl: 700 }),
    order("sem-data", { createdAt: null, productsBrl: 900 })
  ];
  const analytics = buildOrderAnalytics(orders, { now: NOW });

  assert.equal(analytics.current.summary.ordersCount, 2);
  assert.equal(analytics.current.summary.approvedOrdersCount, 1);
  assert.equal(analytics.current.summary.approvedRevenueBrl, 120);
  assert.equal(analytics.current.summary.totalBrl, 440);
  assert.deepEqual(
    analytics.current.paymentCounts.map(({ key, count }) => [key, count]),
    [["approved", 1], ["pending", 1]]
  );
  assert.deepEqual(analytics.current.sourceCounts, [{ key: "configurator", count: 2 }]);

  assert.equal(analytics.history.summary.ordersCount, 5, "historico carregado nao depende da janela");
  assert.equal(analytics.history.summary.approvedOrdersCount, 4);
  assert.equal(analytics.history.loadedOrdersCount, 5);
  assert.equal(analytics.history.oldestOrderAt, "2026-10-01T13:00:00.000Z", "pedido sem data nao define o periodo");
  assert.equal(analytics.history.newestOrderAt, "2026-12-05T13:00:00.000Z");

  const flags = Object.fromEntries(analytics.recentOrders.map((entry) => [entry.id, entry.inWindow]));
  assert.deepEqual(flags, {
    "novo-pago": true,
    "novo-pendente": true,
    "antigo-pago": false,
    "limite-fora": false,
    "sem-data": false
  });
  assert.equal(analytics.period.startsAt, "2026-11-07T03:00:00.000Z");
  assert.equal(analytics.period.endsAt, NOW.toISOString());
});

test("ticket medio so considera pedidos pagos e nomes de metricas nao se confundem", () => {
  const orders = [
    order("pago-1", { productsBrl: 100, shippingBrl: 0, quantity: 3 }),
    order("pago-2", { productsBrl: 200, shippingBrl: 0, quantity: 5 }),
    order("pendente", { paymentStatus: "pending", productsBrl: 300, shippingBrl: 0, quantity: 7 }),
    order("recusado", { paymentStatus: "rejected", productsBrl: 50, shippingBrl: 0, quantity: 1 })
  ];
  const { summary } = buildOrderAnalytics(orders, { now: NOW }).current;

  assert.equal(summary.approvedOrdersCount, 2);
  assert.equal(summary.approvedRevenueBrl, 300);
  assert.equal(summary.averageApprovedTicketBrl, 150, "receita paga / pedidos pagos");
  assert.equal(summary.averageCreatedOrderBrl, 162.5, "valor medio de todos os pedidos criados");
  assert.equal(summary.approvedItemsCount, 8, "unidades so dos pedidos pagos");
  assert.equal(summary.itemsCount, 16, "unidades de todos os pedidos criados");
  assert.equal("averageTicketBrl" in summary, false, "metrica ambigua removida");
});

test("sem pedidos pagos o ticket medio e zero e nao NaN", () => {
  const { summary } = buildOrderAnalytics([order("so-pendente", { paymentStatus: "pending" })], { now: NOW }).current;

  assert.equal(summary.averageApprovedTicketBrl, 0);
  assert.equal(summary.averageCreatedOrderBrl, 120);
  const empty = buildOrderAnalytics([], { now: NOW });
  assert.equal(empty.current.summary.ordersCount, 0);
  assert.equal(empty.history.oldestOrderAt, null);
});

test("movimento diario usa o dia de Brasilia e soma o mesmo total dos cartoes", () => {
  const orders = [
    order("a", { createdAt: "2026-12-06T01:00:00.000Z", productsBrl: 100 }),
    order("b", { createdAt: "2026-12-05T20:00:00.000Z", productsBrl: 200 }),
    order("c", { createdAt: "2026-11-07T03:00:00.000Z", productsBrl: 300, paymentStatus: "pending" })
  ];
  const analytics = buildOrderAnalytics(orders, { now: NOW });

  assert.deepEqual(analytics.daily.map((day) => [day.date, day.ordersCount]), [
    ["2026-11-07", 1],
    ["2026-12-05", 2]
  ]);
  assert.equal(
    analytics.daily.reduce((total, day) => total + day.totalBrl, 0),
    analytics.current.summary.totalBrl
  );
});

test("cobertura de atribuicao conta pagos da janela sem expor identificadores", () => {
  const orders = [
    order("completo", { metadata: { ...order("x").metadata, attribution: FULL_ATTRIBUTION } }),
    order("so-origem", {
      metadata: { ...order("x").metadata, attribution: { lastTouch: { channel: "organic_search", source: "google" } } }
    }),
    order("so-ga4", { metadata: { ...order("x").metadata, attribution: { gaClientId: "111.222" } } }),
    order("antigo-sem-atribuicao"),
    order("meta-click", {
      metadata: { ...order("x").metadata, attribution: { lastTouch: { channel: "meta_ads" }, adClicks: { fbclid: "IwAR-secret" } } }
    }),
    order("ga4-invalido", { metadata: { ...order("x").metadata, attribution: { gaClientId: "nao-e-id" } } }),
    // Tudo isto fica fora da cobertura:
    order("fora-da-janela", { createdAt: "2026-11-07T02:59:00.000Z", metadata: { ...order("x").metadata, attribution: FULL_ATTRIBUTION } }),
    order("pendente", { paymentStatus: "pending", metadata: { ...order("x").metadata, attribution: FULL_ATTRIBUTION } }),
    order("briefing", { source: "special_request", metadata: { ...order("x").metadata, attribution: FULL_ATTRIBUTION } }),
    order("demo", { demo: true, metadata: { ...order("x").metadata, attribution: FULL_ATTRIBUTION } })
  ];
  const window = buildReportWindow({ now: NOW });
  const coverage = buildAttributionCoverage(orders, { now: NOW, window });

  assert.deepEqual(coverage, {
    days: 30,
    paidOrdersCount: 6,
    withAttribution: 3,
    withGaClientId: 2,
    withAdClick: 2
  });
  assert.doesNotMatch(JSON.stringify(coverage), /secret|1234567890|Cj0KCQ|IwAR/);
  assert.equal(buildAttributionCoverage([], { now: NOW, window }).paidOrdersCount, 0);
  assert.equal(buildAttributionCoverage(null, { now: NOW, window }).paidOrdersCount, 0);
});

test("relatorio de campanha e cobertura usam a mesma janela dos cartoes", () => {
  const orders = [
    order("pago", { createdAt: "2026-12-02T12:00:00.000Z", metadata: { ...order("x").metadata, attribution: FULL_ATTRIBUTION } }),
    order("pago-direto", { createdAt: "2026-12-03T12:00:00.000Z" }),
    order("pendente", { createdAt: "2026-12-03T13:00:00.000Z", paymentStatus: "pending" }),
    order("cancelado", { createdAt: "2026-12-03T14:00:00.000Z", paymentStatus: "cancelled" }),
    // Dentro de 30 dias corridos (exatamente 2026-11-06T15:00Z), mas antes do dia-calendario inicial.
    order("antes-da-janela", { createdAt: "2026-11-06T15:00:00.000Z", metadata: { ...order("x").metadata, attribution: FULL_ATTRIBUTION } })
  ];
  const window = buildReportWindow({ now: NOW });
  const analytics = buildOrderAnalytics(orders, { now: NOW, window });
  const campaigns = buildCampaignReport(orders, { now: NOW, window });
  const coverage = buildAttributionCoverage(orders, { now: NOW, window });

  assert.equal(analytics.current.summary.ordersCount, 4);
  // Campanha: configurador na janela, sem cancelados/recusados/expirados.
  assert.equal(campaigns.rows.reduce((total, row) => total + row.ordersCount, 0), 3);
  assert.equal(campaigns.rows.reduce((total, row) => total + row.approvedOrdersCount, 0), coverage.paidOrdersCount);
  assert.equal(coverage.paidOrdersCount, analytics.current.summary.approvedOrdersCount);
  assert.equal(campaigns.attributedOrders, 1);
  assert.equal(campaigns.ordersWithClick, 1);
  assert.equal(campaigns.days, 30);

  // Sem `window` o relatorio de campanha segue rolando por dias corridos (compatibilidade).
  const rolling = buildCampaignReport(orders, { now: NOW, days: 30 });
  assert.equal(rolling.rows.reduce((total, row) => total + row.ordersCount, 0), 4);
});
