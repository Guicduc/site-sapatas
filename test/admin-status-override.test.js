import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  buildAdminStatusOverride,
  canEditAdminOrderSection,
  getAdminStatusOverrideCurrent,
  getAdminStatusOverrideVersion
} from "../lib/admin-order-workflow.js";
import { normalizeFulfillment } from "../lib/fulfillment.js";
import { applyOrderStatusOverride, createOrder, getOrderById } from "../lib/order-store.js";

const originalDatabaseUrl = process.env.DATABASE_URL;
const originalStorePath = process.env.ORDER_STORE_LOCAL_PATH;
const directory = await mkdtemp(path.join(os.tmpdir(), "baseforma-status-override-"));
process.env.DATABASE_URL = "";
process.env.ORDER_STORE_LOCAL_PATH = path.join(directory, "orders.json");
test.after(async () => {
  if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = originalDatabaseUrl;
  if (originalStorePath === undefined) delete process.env.ORDER_STORE_LOCAL_PATH;
  else process.env.ORDER_STORE_LOCAL_PATH = originalStorePath;
  await rm(directory, { recursive: true, force: true });
});

test("ajuste manual devolve somente os status alterados e exige motivo", () => {
  const order = buildOrder();
  const values = { ...overrideValues(order), overrideShipmentStatus: "delivered", overridePaymentStatus: "refunded" };
  const override = buildAdminStatusOverride(order, values, "2026-12-01T10:00:00.000Z");
  assert.deepEqual(override.changes, {
    payment: { from: "approved", to: "refunded" },
    shipment: { from: "pending", to: "delivered" }
  });
  assert.equal(override.orderStatus, undefined);
  assert.equal(override.paymentStatus, "refunded");
  assert.deepEqual(override.fulfillmentPatch, {
    eventType: "admin_status_override",
    shipment: { status: "delivered", deliveredAt: "" }
  });
  assert.equal(override.logEntry.reason, "Correcao de teste");

  assert.throws(() => buildAdminStatusOverride(order, { ...values, overrideReason: "  " }), { code: "admin_operation_reason_required" });
  assert.throws(() => buildAdminStatusOverride(order, overrideValues(order)), { code: "admin_operation_no_changes" });
  assert.throws(() => buildAdminStatusOverride(order, { ...values, overrideOrderStatus: "inventado" }), { code: "admin_operation_invalid_status" });
  assert.throws(() => buildAdminStatusOverride(order, { ...values, expectedUpdatedAt: "2020-01-01T00:00:00.000Z" }), { code: "admin_operation_stale" });
});

test("ajuste manual aceita status legados e a versao de pedidos vindos do Postgres", () => {
  const order = { ...buildOrder(), status: "cad_pending", updatedAt: new Date("2026-11-01T12:00:00.000Z") };
  assert.equal(getAdminStatusOverrideVersion(order), "2026-11-01T12:00:00.000Z");
  const override = buildAdminStatusOverride(order, { ...overrideValues(order), overrideInvoiceStatus: "api_failed" });
  assert.deepEqual(Object.keys(override.changes), ["invoice"]);
});

test("ajuste manual edita pedido cancelado e status do pedido/pagamento fora do fluxo guiado", async () => {
  const draft = buildOrder();
  draft.id = "override-cancelled-order";
  draft.status = "cancelled";
  draft.paymentStatus = "cancelled";
  await createOrder(draft);
  const before = await getOrderById(draft.id);
  assert.equal(canEditAdminOrderSection(before, "production"), false);

  const after = await applyOrderStatusOverride(draft.id, (latest) => buildAdminStatusOverride(latest, {
    ...overrideValues(before),
    overrideOrderStatus: "paid_ready_for_production",
    overridePaymentStatus: "approved",
    overrideProductionStatus: "in_production"
  }));
  assert.equal(after.status, "paid_ready_for_production");
  assert.equal(after.paymentStatus, "approved");
  const fulfillment = normalizeFulfillment(after);
  assert.equal(fulfillment.production.status, "in_production");
  assert.ok(fulfillment.production.startedAt);
  assert.equal(fulfillment.production.machine, "Impressora antiga");
  assert.equal(fulfillment.invoice.notes, "Observacao anterior");
  assert.equal(fulfillment.history.at(-1).type, "admin_status_override");
  assert.equal(after.metadata.statusOverrides.length, 1);
  assert.deepEqual(after.metadata.statusOverrides[0].changes.order, { from: "cancelled", to: "paid_ready_for_production" });
  assert.equal(canEditAdminOrderSection(after, "production"), true);

  // Uma ficha aberta antes do ajuste nao pode desfaze-lo.
  await assert.rejects(applyOrderStatusOverride(draft.id, (latest) => buildAdminStatusOverride(latest, {
    ...overrideValues(before), overrideOrderStatus: "cancelled"
  })), { code: "admin_operation_stale" });
});

test("sem escolha explicita, o status do pedido segue a expedicao ajustada", async () => {
  const draft = buildOrder();
  draft.id = "override-derived-order";
  await createOrder(draft);
  const before = await getOrderById(draft.id);
  const after = await applyOrderStatusOverride(draft.id, (latest) => buildAdminStatusOverride(latest, {
    ...overrideValues(before), overrideShipmentStatus: "shipped"
  }));
  assert.equal(after.status, "shipped");
  assert.ok(normalizeFulfillment(after).shipment.shippedAt);
  assert.equal(normalizeFulfillment(after).shipment.carrier, "Correios");
});

test("ajuste manual pode resolver a revisao de pagamento e mantem o historico", async () => {
  const draft = buildOrder();
  draft.id = "override-review-order";
  draft.metadata.paymentReview = { reason: "amount_mismatch", providerPaymentId: "123" };
  await createOrder(draft);
  const before = await getOrderById(draft.id);
  assert.equal(canEditAdminOrderSection(before, "production"), false);
  // Sem a revisao pendente, a caixa enviada e ignorada.
  assert.throws(() => buildAdminStatusOverride({ ...before, metadata: { fulfillment: before.metadata.fulfillment } }, {
    ...overrideValues(before), overrideResolvePaymentReview: "1"
  }), { code: "admin_operation_no_changes" });

  const after = await applyOrderStatusOverride(draft.id, (latest) => buildAdminStatusOverride(latest, {
    ...overrideValues(before), overrideResolvePaymentReview: "1"
  }));
  assert.equal(after.metadata.paymentReview, undefined);
  assert.equal(after.metadata.resolvedPaymentReviews[0].providerPaymentId, "123");
  assert.equal(after.metadata.resolvedPaymentReviews[0].resolution, "Correcao de teste");
  assert.equal(canEditAdminOrderSection(after, "production"), true);
});

test("ajuste de producao respeita pedido roteado ao sistema externo e faz rollback", async () => {
  const order = buildOrder();
  const poolKey = Symbol.for("baseforma.postgres.pool");
  const previousPool = globalThis[poolKey];
  const previousMode = process.env.PRODUCTION_SYSTEM_MODE;
  const previousUrl = process.env.DATABASE_URL;
  const databaseUrl = "postgres://admin-test@localhost:5432/test";
  const statements = [];
  const client = {
    async query(sql) {
      statements.push(sql);
      if (sql.startsWith("select * from orders")) return { rows: [{
        id: order.id, status: order.status, payment_status: order.paymentStatus,
        metadata: order.metadata, updated_at: new Date(order.updatedAt)
      }] };
      if (sql.startsWith("select route")) return { rows: [{ route: "external" }] };
      return { rows: [] };
    },
    on() {}, removeListener() {}, release() {}
  };
  globalThis[poolKey] = { pool: { connect: async () => client }, connectionKey: `${databaseUrl}|ssl:off`, creating: null };
  process.env.DATABASE_URL = databaseUrl;
  process.env.PRODUCTION_SYSTEM_MODE = "active";
  try {
    await assert.rejects(applyOrderStatusOverride(order.id, (latest) => buildAdminStatusOverride(latest, {
      ...overrideValues(order), overrideProductionStatus: "ready_to_ship"
    })), { code: "admin_operation_external_production" });
    assert.ok(statements.includes("rollback"));
    assert.equal(statements.some((sql) => sql.trim().startsWith("update orders")), false);
  } finally {
    globalThis[poolKey] = previousPool;
    process.env.DATABASE_URL = previousUrl;
    if (previousMode === undefined) delete process.env.PRODUCTION_SYSTEM_MODE;
    else process.env.PRODUCTION_SYSTEM_MODE = previousMode;
  }
});

function overrideValues(order) {
  const current = getAdminStatusOverrideCurrent(order);
  return {
    expectedUpdatedAt: getAdminStatusOverrideVersion(order),
    overrideReason: "Correcao de teste",
    overrideOrderStatus: current.order,
    overridePaymentStatus: current.payment,
    overrideProductionStatus: current.production,
    overrideInvoiceStatus: current.invoice,
    overrideShipmentStatus: current.shipment
  };
}

function buildOrder() {
  const timestamp = "2026-11-01T12:00:00.000Z";
  return {
    id: "status-override-order", orderNumber: "BF-OVERRIDE-TEST", source: "configurator",
    status: "paid_ready_for_production", paymentStatus: "approved", totalBrl: 42, leadTimeDays: 5,
    customer: { id: "override-customer", name: "Cliente", email: "test@example.com", contact: "", document: "52998224725" },
    items: [{ id: "override-item", sku: "TEST", categorySlug: "sapata-base-lisa", categoryName: "Sapata", formatSlug: "redonda", formatName: "Redonda", values: { diametro: 30 }, quantity: 2, unitPriceBrl: 21, totalPriceBrl: 42 }],
    metadata: { fulfillment: {
      production: { status: "queued", machine: "Impressora antiga", updatedAt: timestamp },
      invoice: { status: "manual_pending", notes: "Observacao anterior", updatedAt: timestamp },
      shipment: { status: "pending", carrier: "Correios", updatedAt: timestamp }
    } },
    createdAt: timestamp, updatedAt: timestamp
  };
}
