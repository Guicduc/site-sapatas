import { createHash, randomUUID } from "node:crypto";

import { getPaymentStatusLabel } from "./order-status.js";
import {
  getShipmentEmailContext,
  getShipmentNotificationIdempotencyKey
} from "./shipment-notification-policy.js";
import { siteUrl } from "./site-data.js";

const resendEndpoint = "https://api.resend.com/emails";
const defaultResendTimeoutMs = 10_000;
const maxResendTimeoutMs = 60_000;

export function hasTransactionalEmailProvider() {
  return Boolean(process.env.RESEND_API_KEY && getSender());
}

export async function sendAccountAccessCodeEmail(email, code) {
  // Local logins expose the OTP in the UI, so they must never send real email.
  if (process.env.NODE_ENV !== "production") {
    return { sent: false, skipped: "development" };
  }

  return sendTransactionalEmail(
    {
      to: email,
      subject: "Código de acesso à sua conta Baseforma",
      html: renderLayout({
        preview: "Código de acesso à sua conta Baseforma",
        title: "Código de acesso",
        body: [
          `<p style="margin:0 0 18px;color:#181c1d;font-size:16px;line-height:1.55">Use o código abaixo para entrar na sua conta e acompanhar seus pedidos.</p>`,
          `<p style="margin:0 0 18px;padding:18px 20px;background:#edf1ef;border:1px solid #d5ddda;border-radius:8px;color:#004d48;font-family:ui-monospace,SFMono-Regular,Consolas,Liberation Mono,monospace;font-size:28px;line-height:1.2;font-weight:700;text-align:center">${escapeHtml(code)}</p>`,
          `<p style="margin:0;color:#5a6264;font-size:14px;line-height:1.5">Ele vale por 10 minutos. Se você não pediu este código, ignore este e-mail.</p>`
        ].join("")
      }),
      idempotencyKey: `account-access-${hashToken(`${email}:${code}`)}`
    },
    { optional: false }
  );
}

export async function sendAccountPasswordChangedEmail(email, event = "alterada") {
  if (!email) return { sent: false, skipped: "missing_email" };
  return sendTransactionalEmail({
    to: email,
    subject: "A senha da sua conta Baseforma foi atualizada",
    html: renderLayout({
      preview: "Atualização de segurança da conta Baseforma",
      title: "Senha atualizada",
      body: `<p style="margin:0;color:#181c1d;font-size:16px;line-height:1.55">Sua senha foi ${escapeHtml(event)}. As sessões anteriores foram encerradas. Se você não reconhece esta ação, entre por código e fale com o atendimento.</p>`
    }),
    // Each password change is a distinct security event and must always notify.
    idempotencyKey: `account-password-${randomUUID()}`,
    eventName: "account_password_changed"
  }, { optional: true });
}

export async function notifyOrderCreated(order) {
  if (!order?.customer?.email) {
    return { sent: false, skipped: "missing_customer_email" };
  }

  return sendTransactionalEmail(
    {
      to: order.customer.email,
      subject: `Pedido ${order.orderNumber} recebido`,
      html: renderOrderEmail({
        order,
        title: "Pedido recebido",
        intro: "Recebemos seu pedido! Assim que o pagamento for confirmado, começamos a produzir suas peças sob medida.",
        actionLabel: "Acompanhar pedido"
      }),
      idempotencyKey: `order-created-${order.id}`,
      eventName: "order_created"
    },
    { optional: true }
  );
}

export async function notifyPaymentResolved(order, paymentStatus, providerPaymentId = null, { confirmedAt = null } = {}) {
  if (!["approved", "rejected"].includes(paymentStatus)) {
    return { sent: false, skipped: "payment_status_not_notifiable" };
  }

  if (!order?.customer?.email) {
    return { sent: false, skipped: "missing_customer_email" };
  }

  const approved = paymentStatus === "approved";
  const latestPayment = order.payments?.[0];
  const paymentKey = providerPaymentId || latestPayment?.providerPaymentId || latestPayment?.id || order.id;
  const payment = (providerPaymentId
    && order.payments?.find((item) => item?.providerPaymentId === providerPaymentId)) || latestPayment;

  return sendTransactionalEmail(
    {
      to: order.customer.email,
      subject: approved
        ? `Comprovante de pagamento - pedido ${order.orderNumber}`
        : `Pagamento não aprovado - pedido ${order.orderNumber}`,
      html: renderOrderEmail({
        order,
        title: approved ? "Comprovante de pagamento" : "Pagamento não aprovado",
        intro: approved
          ? "Pagamento confirmado! Seu pedido entrou na fila de produção. Quando enviarmos, você recebe outro e-mail com os dados do envio."
          : "O pagamento do seu pedido não foi aprovado. Você pode tentar de novo, com outra forma de pagamento se preferir, pela página do pedido.",
        paymentStatus,
        payment,
        // The same idempotency key must always carry the same body: never derive
        // this from mutable fields such as payment.updatedAt.
        confirmedAt: approved ? confirmedAt : null,
        actionLabel: approved ? "" : "Ver pedido"
      }),
      idempotencyKey: `payment-${paymentStatus}-${paymentKey}`,
      eventName: `payment_${paymentStatus}`
    },
    { optional: true }
  );
}

export async function notifyOrderShipped(order) {
  if (!["shipped", "delivered"].includes(order?.metadata?.fulfillment?.shipment?.status)) {
    return { sent: false, skipped: "shipment_not_shipped" };
  }

  if (!order?.customer?.email) {
    return { sent: false, skipped: "missing_customer_email" };
  }

  return sendTransactionalEmail(
    {
      to: order.customer.email,
      subject: `Pedido ${order.orderNumber} enviado`,
      html: renderShipmentEmail(order),
      idempotencyKey: getShipmentNotificationIdempotencyKey(order),
      eventName: "order_shipped"
    },
    { optional: true }
  );
}

const paymentReviewReasonLabels = {
  amount_mismatch: "Pagamento aprovado com valor diferente do total do pedido",
  approved_payment_on_cancelled_order: "Pagamento aprovado para um pedido cancelado",
  currency_mismatch: "Pagamento aprovado em moeda diferente de BRL",
  duplicate_payment: "Segundo pagamento aprovado para o mesmo pedido",
  partial_refund: "Reembolso parcial registrado em um pagamento aprovado",
  payment_dispute: "Cliente abriu disputa sobre um pagamento aprovado",
  payment_refunded: "Pagamento aprovado foi reembolsado",
  payment_charged_back: "Pagamento aprovado sofreu chargeback"
};

export async function notifyInternalPaymentAlert(order, review) {
  const to = process.env.INTERNAL_ALERT_EMAIL || process.env.TRANSACTIONAL_EMAIL_REPLY_TO || getSender();

  if (!order || !review || !to) {
    console.warn("[transactional-email] payment review sem destinatario de alerta", {
      orderId: order?.id || null,
      reason: review?.reason || null
    });
    return { sent: false, skipped: "missing_alert_recipient" };
  }

  const reasonLabel = paymentReviewReasonLabels[review.reason] || review.reason;

  return sendTransactionalEmail(
    {
      to,
      subject: `[Alerta] Pedido ${order.orderNumber} precisa de revisão manual de pagamento`,
      html: renderLayout({
        preview: `Revisão manual de pagamento - ${order.orderNumber}`,
        title: "Revisão manual de pagamento",
        body: [
          `<p style="margin:0 0 18px;color:#181c1d;font-size:16px;line-height:1.55">${escapeHtml(reasonLabel)}.</p>`,
          `<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 18px;background:#edf1ef;border:1px solid #d5ddda;border-radius:8px">
            <tbody>
              ${[
                ["Pedido", order.orderNumber],
                ["Status do pedido", order.status],
                ["Pagamento (MP)", review.providerPaymentId || "-"],
                ["Valor pago", review.paidAmountBrl == null ? "-" : formatCurrency(review.paidAmountBrl)],
                ["Valor esperado", formatCurrency(review.expectedAmountBrl)],
                ...(review.providerStatus ? [["Status no MP", review.providerStatus]] : []),
                ...(review.refundedAmountBrl != null ? [["Valor reembolsado", formatCurrency(review.refundedAmountBrl)]] : []),
                ...(review.currency ? [["Moeda", review.currency]] : []),
                ...(review.otherPaymentIds?.length ? [["Outros pagamentos aprovados", review.otherPaymentIds.join(", ")]] : []),
                ["Cliente", `${order.customer?.name || "-"} (${order.customer?.email || "sem e-mail"})`]
              ]
                .map(
                  ([label, value]) => `
                    <tr>
                      <td style="padding:10px 16px;color:#5a6264;font-size:13px">${escapeHtml(label)}</td>
                      <td style="padding:10px 16px;color:#181c1d;font-size:13px;font-weight:700;text-align:right">${escapeHtml(value)}</td>
                    </tr>`
                )
                .join("")}
            </tbody>
          </table>`,
          `<p style="margin:0;color:#5a6264;font-size:13px;line-height:1.5">${escapeHtml(
            review.blocking === false
              ? "Alerta informativo: o pedido não foi travado automaticamente. Confira o pagamento no painel do Mercado Pago e trate estorno, NF-e e produção manualmente."
              : "O pedido não avança para produção até a conferência manual. Verifique o pagamento no painel do Mercado Pago antes de liberar ou estornar."
          )}</p>`
        ].join("")
      }),
      idempotencyKey: `payment-review-${review.reason}-${review.providerPaymentId || order.id}`
    },
    { optional: true }
  );
}

async function sendTransactionalEmail(message, { optional = true } = {}) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = getSender();

  if (!apiKey || !from) {
    if (optional) {
      return { sent: false, skipped: !apiKey ? "missing_resend_api_key" : "missing_email_from" };
    }

    throw new Error("O envio de e-mail não está configurado.");
  }

  let response;

  try {
    response = await fetch(resendEndpoint, {
      method: "POST",
      signal: AbortSignal.timeout(getResendTimeoutMs()),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        ...(message.idempotencyKey ? { "Idempotency-Key": message.idempotencyKey } : {})
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        ...(process.env.TRANSACTIONAL_EMAIL_REPLY_TO
          ? { reply_to: process.env.TRANSACTIONAL_EMAIL_REPLY_TO }
          : {})
      })
    });
  } catch (error) {
    if (optional) {
      console.warn("[transactional-email] network failed", {
        event: message.eventName || "transactional_email",
        outcome: "network_failed",
        timedOut: isTimeoutError(error)
      });
      return { sent: false, skipped: "network_failed" };
    }

    throw error;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data?.message || "Não foi possível enviar o e-mail.");
    error.details = data;
    const outcome = classifyResendFailure(response.status, data);
    const reason = outcome === "send_rejected" ? classifyResendRejection(response.status, data) : "";

    if (optional) {
      console.warn("[transactional-email] send failed", {
        status: response.status,
        providerError: typeof data?.name === "string" ? data.name.slice(0, 80) : null,
        event: message.eventName || "transactional_email",
        outcome,
        ...(reason ? { reason } : {})
      });
      return { sent: false, skipped: outcome, ...(reason ? { reason } : {}) };
    }

    throw error;
  }

  return { sent: true, id: data?.id || null };
}

/**
 * Maps a Resend error response to a stable outcome code.
 * - send_failed: transient (408, 429, 5xx, concurrent idempotent request); retry.
 * - idempotency_conflict: the key was already used with a different body
 *   (invalid_idempotent_request). Retrying with the same key never succeeds and
 *   the first request may already have been delivered; check the Resend log.
 * - send_rejected: other 4xx (validation, auth, unverified domain); deterministic.
 */
export function classifyResendFailure(status, data = {}) {
  const code = Number(status);
  if (code === 409) {
    return data?.name === "invalid_idempotent_request" ? "idempotency_conflict" : "send_failed";
  }
  if (!Number.isFinite(code) || code === 408 || code === 429 || code >= 500) return "send_failed";
  if (code >= 400) return "send_rejected";
  return "send_failed";
}

// Provider messages can contain customer addresses. Keep only known reasons,
// while preserving the broad outcome used by the post-payment outbox.
function classifyResendRejection(status, data) {
  const message = typeof data?.message === "string" ? data.message.toLowerCase() : "";
  if (status === 401) return "resend_unauthorized";
  if (status === 403) {
    if (message.includes("only send testing emails")) return "resend_testing_restricted";
    if (message.includes("domain is not verified") || message.includes("domain is not yet verified")
      || message.includes("domain not verified")) {
      return "resend_domain_not_verified";
    }
    return "resend_forbidden";
  }
  if (status === 400 || status === 422) return "resend_validation_failed";
  return "";
}

export function getResendTimeoutMs(value = process.env.RESEND_TIMEOUT_MS) {
  const parsed = Math.floor(Number(value));
  if (!Number.isFinite(parsed) || parsed <= 0) return defaultResendTimeoutMs;
  return Math.min(parsed, maxResendTimeoutMs);
}

function isTimeoutError(error) {
  return error?.name === "TimeoutError" || error?.name === "AbortError";
}

function renderShipmentEmail(order) {
  const shipment = getShipmentEmailContext(order);
  const accountUrl = `${getPublicBaseUrl()}/conta`;
  const shipmentDetails = [
    shipment.carrier ? ["Transportadora", shipment.carrier] : null,
    shipment.serviceName ? ["Serviço", shipment.serviceName] : null,
    shipment.trackingCode ? ["Código de rastreio", shipment.trackingCode] : null,
    shipment.shippedAt ? ["Enviado em", formatDateTime(shipment.shippedAt)] : null
  ].filter(Boolean);

  return renderLayout({
    preview: `Pedido ${shipment.orderNumber} enviado`,
    title: "Pedido enviado",
    body: [
      `<p style="margin:0 0 20px;color:#181c1d;font-size:16px;line-height:1.55">Suas peças ficaram prontas e já foram enviadas. Confira os dados do envio abaixo.</p>`,
      `<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 24px;background:#edf1ef;border:1px solid #d5ddda;border-radius:8px">
        <tbody>
          <tr>
            <td style="padding:16px;border-right:1px solid #d5ddda;vertical-align:top">
              <p style="margin:0 0 6px;color:#5a6264;font-size:12px;line-height:1.3">Pedido</p>
              <p style="margin:0;color:#181c1d;font-size:17px;line-height:1.25;font-weight:700">${escapeHtml(shipment.orderNumber)}</p>
            </td>
            <td style="padding:16px;vertical-align:top">
              <p style="margin:0 0 6px;color:#5a6264;font-size:12px;line-height:1.3">Status</p>
              <p style="margin:0;color:#004d48;font-size:17px;line-height:1.25;font-weight:700">Enviado</p>
            </td>
          </tr>
        </tbody>
      </table>`,
      shipmentDetails.length
        ? `<p style="margin:0 0 8px;color:#181c1d;font-size:14px;line-height:1.4;font-weight:700">Dados do envio</p>
          <table style="width:100%;border-collapse:collapse;margin:0 0 24px;border-top:1px solid #d5ddda;border-bottom:1px solid #d5ddda">
            <tbody>${shipmentDetails.map(([label, value]) => `
              <tr>
                <td style="padding:10px 0;color:#5a6264">${escapeHtml(label)}</td>
                <td style="padding:10px 0;text-align:right;color:#181c1d;font-weight:700">${escapeHtml(value)}</td>
              </tr>`).join("")}</tbody>
          </table>`
        : `<p style="margin:0 0 24px;color:#5a6264;font-size:14px;line-height:1.5">O código de rastreio não foi informado neste envio. Consulte sua conta ou responda a este e-mail se precisar de ajuda.</p>`,
      `<p style="margin:28px 0 18px"><a href="${escapeAttribute(accountUrl)}" style="background:#007a70;color:#fbfcfa;text-decoration:none;padding:13px 18px;border-radius:8px;display:inline-block;font-weight:700">Acompanhar pedido</a></p>`,
      `<p style="margin:0;color:#5a6264;font-size:13px;line-height:1.5">Se você não reconhece este pedido, responda a este e-mail ou fale com a Baseforma.</p>`
    ].join("")
  });
}

function renderOrderEmail({ order, title, intro, paymentStatus, payment, confirmedAt, actionLabel }) {
  const commerce = order.metadata?.commerce || {};
  const confirmationUrl = `${getPublicBaseUrl()}/pedido-confirmado?orderId=${encodeURIComponent(order.id)}`;
  const statusLabel = paymentStatus ? getPaymentStatusLabel(paymentStatus) : "Pedido recebido";
  const paymentApproved = paymentStatus === "approved";
  const paymentDate = paymentApproved && confirmedAt ? formatDateTime(confirmedAt) : "";
  const itemRows = (order.items || [])
    .map((item) => `
      <tr>
        <td style="padding:12px 0;border-bottom:1px solid #d5ddda;color:#181c1d;line-height:1.4">${escapeHtml(item.formatName || item.categoryName || "Item")}</td>
        <td style="padding:12px 8px;border-bottom:1px solid #d5ddda;text-align:center;color:#5a6264">${escapeHtml(item.quantity || 1)}</td>
        <td style="padding:12px 0;border-bottom:1px solid #d5ddda;text-align:right;color:#181c1d;font-weight:700">${formatCurrency(item.totalPriceBrl)}</td>
      </tr>
    `)
    .join("");

  return renderLayout({
    preview: `${title} - ${order.orderNumber}`,
    title,
    body: [
      `<p style="margin:0 0 20px;color:#181c1d;font-size:16px;line-height:1.55">${escapeHtml(intro)}</p>`,
      `<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 24px;background:#edf1ef;border:1px solid #d5ddda;border-radius:8px">
        <tbody>
          <tr>
            <td style="padding:16px;border-right:1px solid #d5ddda;vertical-align:top">
              <p style="margin:0 0 6px;color:#5a6264;font-size:12px;line-height:1.3">Pedido</p>
              <p style="margin:0;color:#181c1d;font-size:17px;line-height:1.25;font-weight:700">${escapeHtml(order.orderNumber)}</p>
            </td>
            <td style="padding:16px;vertical-align:top">
              <p style="margin:0 0 6px;color:#5a6264;font-size:12px;line-height:1.3">${paymentStatus ? "Pagamento" : "Status"}</p>
              <p style="margin:0;color:#004d48;font-size:17px;line-height:1.25;font-weight:700">${escapeHtml(statusLabel)}</p>
            </td>
          </tr>
          ${paymentApproved
            ? `<tr>
                <td style="padding:16px;border-top:1px solid #d5ddda;border-right:1px solid #d5ddda;vertical-align:top">
                  <p style="margin:0 0 6px;color:#5a6264;font-size:12px;line-height:1.3">${paymentDate ? "Confirmado em" : "Situação"}</p>
                  <p style="margin:0;color:#181c1d;font-size:15px;line-height:1.35;font-weight:700">${escapeHtml(paymentDate || "Pagamento confirmado")}</p>
                </td>
                <td style="padding:16px;border-top:1px solid #d5ddda;vertical-align:top">
                  <p style="margin:0 0 6px;color:#5a6264;font-size:12px;line-height:1.3">Total pago</p>
                  <p style="margin:0;color:#181c1d;font-size:15px;line-height:1.35;font-weight:700">${formatCurrency(payment?.amountBrl || order.totalBrl)}</p>
                </td>
              </tr>`
            : ""}
        </tbody>
      </table>`,
      itemRows
        ? `<p style="margin:0 0 8px;color:#181c1d;font-size:14px;line-height:1.4;font-weight:700">Itens do pedido</p>
          <table style="width:100%;border-collapse:collapse;margin:0 0 24px">
            <thead>
              <tr>
                <th style="padding:10px 0;text-align:left;border-bottom:1px solid #9faca7;color:#5a6264;font-size:12px;font-weight:700">Item</th>
                <th style="padding:10px 8px;text-align:center;border-bottom:1px solid #9faca7;color:#5a6264;font-size:12px;font-weight:700">Qtd.</th>
                <th style="padding:10px 0;text-align:right;border-bottom:1px solid #9faca7;color:#5a6264;font-size:12px;font-weight:700">Total</th>
              </tr>
            </thead>
            <tbody>${itemRows}</tbody>
          </table>`
        : "",
      renderCommerceSummary(order, commerce),
      actionLabel
        ? `<p style="margin:28px 0 18px"><a href="${escapeAttribute(confirmationUrl)}" style="background:#007a70;color:#fbfcfa;text-decoration:none;padding:13px 18px;border-radius:8px;display:inline-block;font-weight:700">${escapeHtml(actionLabel)}</a></p>`
        : "",
      `<p style="margin:0;color:#5a6264;font-size:13px;line-height:1.5">Se você não reconhece este pedido, responda a este e-mail ou fale com a Baseforma.</p>`
    ].join("")
  });
}

function renderCommerceSummary(order, commerce) {
  const rows = [
    ["Subtotal", commerce.itemsSubtotalBrl ?? calculateItemsSubtotal(order)],
    commerce.discount?.applied ? [`Desconto ${commerce.discount.code || ""}`.trim(), -Number(commerce.discount.amountBrl || 0)] : null,
    commerce.shipping ? [getCustomerShippingLabel(commerce.shipping), Number(commerce.shipping.amountBrl || 0)] : null,
    ["Total", order.totalBrl]
  ].filter(Boolean);

  return `
    <p style="margin:0 0 8px;color:#181c1d;font-size:14px;line-height:1.4;font-weight:700">Resumo do pedido</p>
    <table style="width:100%;border-collapse:collapse;margin:0 0 24px;background:#fbfcfa;border-top:1px solid #d5ddda;border-bottom:1px solid #d5ddda">
      <tbody>
        ${rows
          .map(([label, amount], index) => `
            <tr>
              <td style="padding:${index === rows.length - 1 ? "12px" : "9px"} 0;color:${index === rows.length - 1 ? "#181c1d" : "#5a6264"};${index === rows.length - 1 ? "font-weight:700;border-top:1px solid #9faca7" : ""}">${escapeHtml(label)}</td>
              <td style="padding:${index === rows.length - 1 ? "12px" : "9px"} 0;text-align:right;color:#181c1d;${index === rows.length - 1 ? "font-weight:700;border-top:1px solid #9faca7" : ""}">${formatCurrency(amount)}</td>
            </tr>
          `)
          .join("")}
      </tbody>
    </table>
  `;
}

function getCustomerShippingLabel(shipping = {}) {
  const serviceName = String(shipping.serviceName || "").trim();

  if (shipping.source === "melhor_envio" && serviceName) {
    return serviceName;
  }

  if (serviceName && /correios/i.test(serviceName)) {
    return "Envio pelos Correios";
  }

  if (String(shipping.state || "").toUpperCase() === "SP") {
    return "Entrega regional";
  }

  return "Frete";
}

function renderLayout({ preview, title, body }) {
  return `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <title>${escapeHtml(title)}</title>
      </head>
      <body style="margin:0;background:#f5f7f4;font-family:Arial,Helvetica,sans-serif;color:#181c1d">
        <div style="display:none;max-height:0;overflow:hidden">${escapeHtml(preview)}</div>
        <table role="presentation" style="width:100%;border-collapse:collapse;background:#f5f7f4">
          <tbody>
            <tr>
              <td style="padding:32px 16px">
                <table role="presentation" style="width:100%;max-width:640px;margin:0 auto;border-collapse:separate;border-spacing:0;background:#fbfcfa;border:1px solid #d5ddda;border-radius:8px;overflow:hidden">
                  <tbody>
                    <tr>
                      <td style="padding:24px 28px 20px;background:#edf1ef;border-bottom:1px solid #d5ddda">
                        <p style="margin:0;color:#181c1d;font-size:22px;line-height:1;font-weight:700">Baseforma</p>
                        <p style="margin:8px 0 0;color:#5a6264;font-size:13px;line-height:1.4">Ponteiras e sapatas sob medida para pés de móveis</p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:28px">
                        <h1 style="font-size:26px;line-height:1.22;margin:0 0 16px;color:#181c1d;font-weight:700">${escapeHtml(title)}</h1>
                        ${body}
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:18px 28px 24px;border-top:1px solid #d5ddda;background:#f5f7f4">
                        <p style="margin:0;color:#5a6264;font-size:12px;line-height:1.5">Enviamos este e-mail para manter você informado sobre o seu pedido. Se precisar de ajuda, é só responder a esta mensagem.</p>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  `;
}

function getSender() {
  return process.env.TRANSACTIONAL_EMAIL_FROM || process.env.ACCOUNT_EMAIL_FROM || "";
}

function getPublicBaseUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) {
    return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  }

  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }

  return siteUrl.replace(/\/$/, "");
}

function calculateItemsSubtotal(order) {
  return (order.items || []).reduce((sum, item) => sum + Number(item.totalPriceBrl || 0), 0);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL"
  }).format(Number(value || 0));
}

function formatDateTime(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo"
  }).format(date);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/`/g, "&#096;");
}

function hashToken(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}
