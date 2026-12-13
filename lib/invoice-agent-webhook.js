// Aviso para o agente de emissao manual de NF-e (gatilho webhook do T3).
// Com a automacao Focus NFe pausada, o pedido pago fica `manual_pending` e este
// aviso abre uma thread que emite a nota no emissor e registra no admin.
// E best-effort: falha ou timeout nao derrubam o evento fiscal da fila, porque o
// pedido continua visivel em "NF a emitir". O corpo leva so identificadores do
// pedido; os dados fiscais sao lidos no admin pelo agente.

import { fetchWithTimeout, readTimeoutMs } from "./provider-timeout.js";

export const INVOICE_AGENT_EVENT = "invoice.manual_pending";

export function getInvoiceAgentWebhookUrl() {
  const raw = String(process.env.INVOICE_AGENT_WEBHOOK_URL || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function buildInvoiceAgentPayload(order, now = new Date()) {
  return {
    event: INVOICE_AGENT_EVENT,
    orderId: String(order?.id || ""),
    orderNumber: String(order?.orderNumber || ""),
    sentAt: now.toISOString()
  };
}

export async function notifyInvoiceAgent(order, { fetchImpl = fetchWithTimeout, now = () => new Date() } = {}) {
  const url = getInvoiceAgentWebhookUrl();
  if (!url) return { sent: false, skipped: "invoice_agent_not_configured" };
  if (!order?.id || !order?.orderNumber) return { sent: false, skipped: "invoice_agent_order_incomplete" };

  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildInvoiceAgentPayload(order, now()))
    }, {
      timeoutMs: readTimeoutMs("INVOICE_AGENT_WEBHOOK_TIMEOUT_MS", 5_000, { max: 15_000 }),
      timeoutCode: "invoice_agent_timeout"
    });
    if (!response.ok) return { sent: false, error: `invoice_agent_http_${response.status}` };
    return { sent: true };
  } catch (error) {
    return { sent: false, error: error?.code || "invoice_agent_request_failed" };
  }
}
