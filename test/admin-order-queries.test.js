import assert from "node:assert/strict";
import test from "node:test";

import { listAdminOrderSummaries, listReportOrders } from "../lib/admin-order-queries.js";
import { closePool, getPool } from "../lib/db.js";
import { normalizeFulfillment } from "../lib/fulfillment.js";
import { buildOrderAnalytics } from "../lib/order-analytics.js";
import { buildCampaignReport } from "../lib/campaign-report.js";

async function testPool(t, url) {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = url;
  t.after(async () => {
    await closePool();
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  });
  return getPool();
}

test("cada lista do admin usa uma consulta sem históricos de pagamentos e revisões", async (t) => {
  const pool = await testPool(t, "postgres://localhost/test");
  const calls = [];
  t.mock.method(pool, "query", async (sql, values) => {
    calls.push(values);
    assert.doesNotMatch(sql, /\b(payments|technical_reviews|order_invoice_pdfs|print_jobs)\b/i);
    return { rows: [] };
  });

  assert.deepEqual(await listAdminOrderSummaries(), { active: [], archived: [] });
  assert.deepEqual(await listReportOrders({ limit: 500 }), []);
  assert.deepEqual(calls, [[200], [500]]);
});

test("resumos preservam janelas, reativação, demanda e valores de pedidos antigos no Postgres", {
  skip: !process.env.TEST_DATABASE_URL
}, async (t) => {
  const pool = await testPool(t, process.env.TEST_DATABASE_URL);
  const client = await pool.connect();
  // As consultas usam a mesma sessão para enxergar exclusivamente as tabelas temporárias.
  t.mock.method(pool, "query", client.query.bind(client));
  try {
    await client.query(`
      create temp table orders (like public.orders including defaults);
      create temp table customers (like public.customers including defaults);
      create temp table order_items (like public.order_items including defaults);
      insert into customers (id, name, contact, email) values ('c', 'Cliente', '11', 'teste@example.org');
      insert into orders (id, order_number, status, created_at)
        select i::text, 'BF-' || i, 'pending_payment', now() - i * interval '1 hour'
        from generate_series(1, 201) i;
      insert into orders (id, order_number, customer_id, status, payment_status, total_brl, metadata)
        values ('pago', 'BF-P', 'c', 'paid', 'approved', 70,
                '{"adminArchive":{"archivedAt":"2026-01-01","paymentSignature":"pending||0"}}'),
               ('arquivado', 'BF-A', 'c', 'pending_payment', 'pending', 0,
                '{"adminArchive":{"archivedAt":"2026-01-01","paymentSignature":"pending||0"}}');
      insert into order_items (id, order_id, sku, quantity, total_price_brl, price_breakdown, created_at)
        values ('b', 'pago', 'SKU-B', 1, 30, '{"printHours":1}', now()),
               ('a', 'pago', 'SKU-A', 2, 40, '{"printMinutes":5}', now() - interval '1 minute');
    `);
    const { active, archived } = await listAdminOrderSummaries();
    assert.equal(active.length, 201);
    assert.equal(active.at(-1).id, "200");
    assert.deepEqual(archived.map((order) => order.id), ["arquivado"]);
    const paid = active[0];
    assert.equal(paid.id, "pago");
    assert.equal(paid.customer.email, "teste@example.org");
    assert.deepEqual(paid.items.map((item) => item.sku), ["SKU-A", "SKU-B"]);
    assert.equal(normalizeFulfillment(paid).capacity.printMinutes, 70);
    assert.deepEqual(active[1].items, []);

    const orders = await listReportOrders({ limit: 500 });
    const { history } = buildOrderAnalytics(orders);
    assert.equal(history.loadedOrdersCount, 203);
    assert.equal(history.summary.productsBrl, 70);
    assert.equal(history.summary.approvedItemsCount, 3);
    assert.equal(history.summary.approvedRevenueBrl, 70);
    assert.equal(buildCampaignReport(orders).rows[0].approvedValueBrl, 70);
  } finally {
    client.release(true);
  }
});
