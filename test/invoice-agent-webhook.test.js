import assert from "node:assert/strict";
import test from "node:test";

import {
  buildInvoiceAgentPayload,
  getInvoiceAgentWebhookUrl,
  INVOICE_AGENT_EVENT,
  notifyInvoiceAgent
} from "../lib/invoice-agent-webhook.js";
import { dispatchOutboxEvent } from "../lib/outbox-processor.js";
import { OUTBOX_EVENT } from "../lib/outbox-store.js";

const HOOK = "https://relay.example.test/v1/hooks/abc/token";
const order = {
  id: "7f0c2a52-6a3f-4d0e-9c43-1d2b9b0e8a11",
  orderNumber: "BF-261211-ABCDEF123456",
  customerName: "Cliente Teste",
  customerDocument: "12345678909"
};

async function withEnv(values, fn) {
  const previous = {};
  for (const [key, value] of Object.entries(values)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    return await fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("URL do agente exige https", async () => {
  await withEnv({ INVOICE_AGENT_WEBHOOK_URL: undefined }, () => assert.equal(getInvoiceAgentWebhookUrl(), ""));
  await withEnv({ INVOICE_AGENT_WEBHOOK_URL: "http://relay.example.test/x" }, () => assert.equal(getInvoiceAgentWebhookUrl(), ""));
  await withEnv({ INVOICE_AGENT_WEBHOOK_URL: "nao e url" }, () => assert.equal(getInvoiceAgentWebhookUrl(), ""));
  await withEnv({ INVOICE_AGENT_WEBHOOK_URL: ` ${HOOK} ` }, () => assert.equal(getInvoiceAgentWebhookUrl(), HOOK));
});

test("payload leva so identificadores do pedido", () => {
  const payload = buildInvoiceAgentPayload(order, new Date("2026-12-11T12:00:00.000Z"));
  assert.deepEqual(payload, {
    event: INVOICE_AGENT_EVENT,
    orderId: order.id,
    orderNumber: order.orderNumber,
    sentAt: "2026-12-11T12:00:00.000Z"
  });
});

test("sem URL configurada nao chama a rede", async () => {
  await withEnv({ INVOICE_AGENT_WEBHOOK_URL: undefined }, async () => {
    const result = await notifyInvoiceAgent(order, { fetchImpl: async () => assert.fail("nao deveria chamar") });
    assert.deepEqual(result, { sent: false, skipped: "invoice_agent_not_configured" });
  });
});

test("envia POST JSON e trata falhas sem lancar", async () => {
  await withEnv({ INVOICE_AGENT_WEBHOOK_URL: HOOK }, async () => {
    let call;
    const ok = await notifyInvoiceAgent(order, {
      fetchImpl: async (url, init, options) => {
        call = { url, init, options };
        return new Response("{}", { status: 202 });
      }
    });
    assert.deepEqual(ok, { sent: true });
    assert.equal(call.url, HOOK);
    assert.equal(call.init.method, "POST");
    assert.equal(call.options.timeoutCode, "invoice_agent_timeout");
    const body = JSON.parse(call.init.body);
    assert.equal(body.orderNumber, order.orderNumber);
    assert.equal(body.customerDocument, undefined);

    const http = await notifyInvoiceAgent(order, { fetchImpl: async () => new Response("", { status: 503 }) });
    assert.deepEqual(http, { sent: false, error: "invoice_agent_http_503" });

    const timeout = await notifyInvoiceAgent(order, {
      fetchImpl: async () => {
        const error = new Error("timeout");
        error.code = "invoice_agent_timeout";
        throw error;
      }
    });
    assert.deepEqual(timeout, { sent: false, error: "invoice_agent_timeout" });
  });
});

test("evento fiscal manual avisa o agente e conclui mesmo se o aviso falhar", async () => {
  const event = { type: OUTBOX_EVENT.FOCUS_NFE_INVOICE, orderId: order.id, payload: { paymentId: "mp-1" } };
  const manual = async () => ({ requested: false, skipped: "invoice_provider_not_automated", manualPending: true });
  const notified = [];

  const ok = await dispatchOutboxEvent(event, {
    getOrder: async () => order,
    requestInvoice: manual,
    notifyInvoiceAgent: async (target) => {
      notified.push(target.orderNumber);
      return { sent: true };
    }
  });
  assert.deepEqual(ok, { outcome: "invoice_provider_not_automated", invoiceAgent: "notified" });
  assert.deepEqual(notified, [order.orderNumber]);

  const failed = await dispatchOutboxEvent(event, {
    getOrder: async () => order,
    requestInvoice: manual,
    notifyInvoiceAgent: async () => ({ sent: false, error: "invoice_agent_http_503" })
  });
  assert.deepEqual(failed, { outcome: "invoice_provider_not_automated", invoiceAgent: "invoice_agent_http_503" });
});

test("NF nao requerida ou emitida pela API nao avisa o agente", async () => {
  const event = { type: OUTBOX_EVENT.FOCUS_NFE_INVOICE, orderId: order.id, payload: { paymentId: "mp-1" } };
  const notifyInvoiceAgent = async () => assert.fail("nao deveria avisar");

  const notRequired = await dispatchOutboxEvent(event, {
    getOrder: async () => order,
    requestInvoice: async () => ({ requested: false, skipped: "invoice_not_required" }),
    notifyInvoiceAgent
  });
  assert.deepEqual(notRequired, { outcome: "invoice_not_required" });

  const requested = await dispatchOutboxEvent(event, {
    getOrder: async () => order,
    requestInvoice: async () => ({ requested: true, invoice: { providerId: "ref" } }),
    notifyInvoiceAgent
  });
  assert.deepEqual(requested, { outcome: "invoice_requested", providerId: "ref" });
});
