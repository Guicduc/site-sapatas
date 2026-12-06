import { PAYMENT_STATUS } from "./order-status.js";
import { buildReportWindow, isInReportWindow, saoPauloDateKey } from "./report-window.js";

/**
 * Agregacoes de /admin/relatorios com dois escopos explicitos:
 *  - `current`: pedidos CRIADOS dentro da janela do relatorio (`period`, 30 dias-calendario de
 *    Brasilia por padrao). E o escopo dos cartoes, status, tipo de pedido e movimento diario.
 *  - `history`: todos os pedidos carregados (a pagina carrega os mais recentes, ate o limite
 *    de `listOrders`), independente da janela. Nao e "todos os pedidos da loja".
 * Cada escopo traz `summary`, `statusCounts`, `paymentCounts` e `sourceCounts` (tipo do pedido:
 * configurador ou briefing especial).
 */
export function buildOrderAnalytics(orders = [], { now = new Date(), window = null } = {}) {
  const safeOrders = Array.isArray(orders) ? orders.filter(Boolean) : [];
  const reportWindow = window || buildReportWindow({ now });

  const history = emptyScope();
  const current = emptyScope();
  const recentOrders = [];
  const byDayMap = new Map();
  let oldestOrderMs = Infinity;
  let newestOrderMs = -Infinity;

  for (const order of safeOrders) {
    const createdAt = toDate(order.createdAt);
    const commerce = getCommerceSummary(order);
    const paymentStatus = order.paymentStatus || "unknown";
    const orderStatus = order.status || "unknown";
    const source = order.source || "unknown";

    addOrderToScope(history, order, commerce, { orderStatus, paymentStatus, source });
    if (createdAt && order.createdAt) {
      oldestOrderMs = Math.min(oldestOrderMs, createdAt.getTime());
      newestOrderMs = Math.max(newestOrderMs, createdAt.getTime());
    }

    const inWindow = isInReportWindow(createdAt, reportWindow);
    if (inWindow) {
      addOrderToScope(current, order, commerce, { orderStatus, paymentStatus, source });
      const dayKey = saoPauloDateKey(createdAt);
      const day = byDayMap.get(dayKey) || emptyDay(dayKey);
      addOrderToDay(day, order, commerce);
      byDayMap.set(dayKey, day);
    }

    recentOrders.push({
      id: order.id,
      orderNumber: order.orderNumber || order.id,
      customerName: order.customer?.name || "Cliente sem nome",
      createdAt: order.createdAt || null,
      inWindow,
      status: orderStatus,
      paymentStatus,
      itemsCount: Array.isArray(order.items) ? order.items.length : 0,
      productsBrl: commerce.itemsSubtotalBrl,
      discountBrl: commerce.discountBrl,
      shippingBrl: commerce.shippingBrl,
      totalBrl: commerce.totalBrl
    });
  }

  finalizeScope(history);
  finalizeScope(current);

  return {
    generatedAt: reportWindow.endsAt.toISOString(),
    period: {
      label: `Ultimos ${reportWindow.days} dias`,
      days: reportWindow.days,
      startsAt: reportWindow.startsAt.toISOString(),
      endsAt: reportWindow.endsAt.toISOString(),
      startDateKey: reportWindow.startDateKey,
      endDateKey: reportWindow.endDateKey
    },
    current,
    history: {
      ...history,
      loadedOrdersCount: history.summary.ordersCount,
      oldestOrderAt: Number.isFinite(oldestOrderMs) ? new Date(oldestOrderMs).toISOString() : null,
      newestOrderAt: Number.isFinite(newestOrderMs) ? new Date(newestOrderMs).toISOString() : null
    },
    daily: Array.from(byDayMap.values()).sort((left, right) => left.date.localeCompare(right.date)),
    recentOrders: recentOrders
      .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0))
      .slice(0, 20)
  };
}

function emptyScope() {
  return {
    summary: emptySummary(),
    statusCounts: {},
    paymentCounts: {},
    sourceCounts: {}
  };
}

function addOrderToScope(scope, order, commerce, { orderStatus, paymentStatus, source }) {
  addOrderToSummary(scope.summary, order, commerce);
  increment(scope.statusCounts, orderStatus);
  increment(scope.paymentCounts, paymentStatus);
  increment(scope.sourceCounts, source);
}

function finalizeScope(scope) {
  finalizeSummary(scope.summary);
  scope.statusCounts = toSortedCountList(scope.statusCounts);
  scope.paymentCounts = toSortedCountList(scope.paymentCounts);
  scope.sourceCounts = toSortedCountList(scope.sourceCounts);
}

function emptySummary() {
  return {
    ordersCount: 0,
    approvedOrdersCount: 0,
    pendingPaymentCount: 0,
    failedPaymentCount: 0,
    itemsCount: 0,
    approvedItemsCount: 0,
    productsBrl: 0,
    discountBrl: 0,
    shippingBrl: 0,
    totalBrl: 0,
    approvedRevenueBrl: 0,
    averageApprovedTicketBrl: 0,
    averageCreatedOrderBrl: 0
  };
}

function emptyDay(date) {
  return {
    date,
    ordersCount: 0,
    approvedOrdersCount: 0,
    totalBrl: 0,
    approvedRevenueBrl: 0
  };
}

function addOrderToSummary(summary, order, commerce) {
  const unitsCount = Array.isArray(order.items)
    ? order.items.reduce((total, item) => total + Number(item.quantity || 0), 0)
    : 0;

  summary.ordersCount += 1;
  summary.itemsCount += unitsCount;
  summary.productsBrl += commerce.itemsSubtotalBrl;
  summary.discountBrl += commerce.discountBrl;
  summary.shippingBrl += commerce.shippingBrl;
  summary.totalBrl += commerce.totalBrl;

  if (order.paymentStatus === PAYMENT_STATUS.APPROVED) {
    summary.approvedOrdersCount += 1;
    summary.approvedItemsCount += unitsCount;
    summary.approvedRevenueBrl += commerce.totalBrl;
  }

  if (order.paymentStatus === PAYMENT_STATUS.PENDING) {
    summary.pendingPaymentCount += 1;
  }

  if ([PAYMENT_STATUS.REJECTED, PAYMENT_STATUS.CANCELLED, PAYMENT_STATUS.EXPIRED].includes(order.paymentStatus)) {
    summary.failedPaymentCount += 1;
  }
}

function addOrderToDay(day, order, commerce) {
  day.ordersCount += 1;
  day.totalBrl += commerce.totalBrl;

  if (order.paymentStatus === PAYMENT_STATUS.APPROVED) {
    day.approvedOrdersCount += 1;
    day.approvedRevenueBrl += commerce.totalBrl;
  }
}

function finalizeSummary(summary) {
  summary.productsBrl = roundMoney(summary.productsBrl);
  summary.discountBrl = roundMoney(summary.discountBrl);
  summary.shippingBrl = roundMoney(summary.shippingBrl);
  summary.totalBrl = roundMoney(summary.totalBrl);
  summary.approvedRevenueBrl = roundMoney(summary.approvedRevenueBrl);
  // Ticket medio so dos pedidos pagos (receita aprovada / pedidos pagos); o valor medio de
  // todos os pedidos criados inclui pendentes e recusados e nao e ticket de venda.
  summary.averageApprovedTicketBrl = summary.approvedOrdersCount
    ? roundMoney(summary.approvedRevenueBrl / summary.approvedOrdersCount)
    : 0;
  summary.averageCreatedOrderBrl = summary.ordersCount
    ? roundMoney(summary.totalBrl / summary.ordersCount)
    : 0;
}

function getCommerceSummary(order) {
  const commerce = order.metadata?.commerce || {};
  const discount = commerce.discount || {};
  const shipping = commerce.shipping || {};
  const itemsSubtotalBrl = Number(
    commerce.itemsSubtotalBrl ?? sumItemsSubtotal(order.items)
  );
  const discountBrl = Number(discount.amountBrl || 0);
  const shippingBrl = Number(shipping.amountBrl || 0);
  const totalBrl = Number(commerce.totalBrl ?? order.totalBrl ?? itemsSubtotalBrl - discountBrl + shippingBrl);

  return {
    itemsSubtotalBrl: roundMoney(itemsSubtotalBrl),
    discountBrl: roundMoney(discountBrl),
    shippingBrl: roundMoney(shippingBrl),
    totalBrl: roundMoney(totalBrl)
  };
}

function sumItemsSubtotal(items = []) {
  return Array.isArray(items)
    ? items.reduce((total, item) => total + Number(item.totalPriceBrl || 0), 0)
    : 0;
}

function increment(counts, key) {
  counts[key] = Number(counts[key] || 0) + 1;
}

function toSortedCountList(counts) {
  return Object.entries(counts)
    .map(([key, count]) => ({ key, count }))
    .sort((left, right) => right.count - left.count || left.key.localeCompare(right.key));
}

function toDate(value) {
  const date = new Date(value || 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

function roundMoney(value) {
  return Math.round(Number(value || 0) * 100) / 100;
}
