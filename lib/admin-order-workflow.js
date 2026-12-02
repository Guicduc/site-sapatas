import { INVOICE_STATUS, normalizeFulfillment, PRODUCTION_STATUS, SHIPMENT_STATUS } from "./fulfillment.js";
import { ORDER_STATUS, PAYMENT_STATUS } from "./order-status.js";
import { getInvoiceConfig, isAutomatedInvoiceProvider } from "./invoice-config.js";
import { canCancelInvoice } from "./invoice-provider.js";

export const ADMIN_PRODUCTION_OPTIONS = [
  { value: PRODUCTION_STATUS.QUEUED, label: "Aguardando producao" },
  { value: PRODUCTION_STATUS.IN_PRODUCTION, label: "Em producao" },
  { value: PRODUCTION_STATUS.READY_TO_SHIP, label: "Produzido" },
  { value: PRODUCTION_STATUS.BLOCKED, label: "Bloqueado" }
];

export const ADMIN_INVOICE_OPTIONS = [
  { value: INVOICE_STATUS.MANUAL_PENDING, label: "NF a emitir" },
  { value: INVOICE_STATUS.MANUAL_ISSUED, label: "NF emitida no emissor" },
  { value: INVOICE_STATUS.NOT_REQUIRED, label: "NF nao requerida" },
  { value: INVOICE_STATUS.CANCELLED, label: "NF cancelada" }
];

export const ADMIN_SHIPMENT_OPTIONS = [
  { value: SHIPMENT_STATUS.PENDING, label: "Aguardando expedicao" },
  { value: SHIPMENT_STATUS.READY_FOR_PICKUP, label: "Pronto para expedir" },
  { value: SHIPMENT_STATUS.SHIPPED, label: "Expedido" }
];

const sectionOptions = {
  production: ADMIN_PRODUCTION_OPTIONS,
  invoice: ADMIN_INVOICE_OPTIONS,
  shipment: ADMIN_SHIPMENT_OPTIONS
};

// Only fields with an operational purpose are accepted from these forms.
// Omitted legacy fields remain in metadata; a save never clears them implicitly.
const sectionFields = {
  production: { priority: "productionPriority", scheduledDate: "scheduledDate" },
  invoice: { number: "invoiceNumber", series: "invoiceSeries", accessKey: "invoiceAccessKey", notes: "invoiceNotes" },
  shipment: { carrier: "carrier", trackingCode: "trackingCode", notes: "shipmentNotes" }
};

export function getAdminSectionStatus(section, status) {
  if (section === "production" && status === PRODUCTION_STATUS.SCHEDULED) return PRODUCTION_STATUS.QUEUED;
  if (section === "production" && status === PRODUCTION_STATUS.QUALITY_CHECK) return PRODUCTION_STATUS.IN_PRODUCTION;
  if (section === "invoice" && status === INVOICE_STATUS.PENDING) return INVOICE_STATUS.MANUAL_PENDING;
  if (section === "shipment" && status === SHIPMENT_STATUS.PACKING) return SHIPMENT_STATUS.READY_FOR_PICKUP;
  if (section === "shipment" && status === SHIPMENT_STATUS.DELIVERED) return SHIPMENT_STATUS.SHIPPED;
  return status;
}

export function canEditAdminOrderSection(order, section) {
  if (!Object.hasOwn(sectionOptions, section) || !order) return false;
  if (section === "invoice" && isAdminInvoiceCancellationOnly(order)) {
    return [INVOICE_STATUS.MANUAL_ISSUED, INVOICE_STATUS.API_ISSUED, INVOICE_STATUS.CANCELLED]
      .includes(normalizeFulfillment(order).invoice.status);
  }
  if (order.paymentStatus !== PAYMENT_STATUS.APPROVED
    || order.metadata?.paymentReview
    || [ORDER_STATUS.CANCELLED, ORDER_STATUS.NEEDS_TECHNICAL_REVIEW, ORDER_STATUS.PAID_PENDING_REVIEW].includes(order.status)) {
    return false;
  }
  const fulfillment = normalizeFulfillment(order);
  const completed = order.status === ORDER_STATUS.SHIPPED
    || fulfillment.production.status === PRODUCTION_STATUS.SHIPPED
    || [SHIPMENT_STATUS.SHIPPED, SHIPMENT_STATUS.DELIVERED].includes(fulfillment.shipment.status);
  if (section === "production") return !completed;
  if (section === "shipment") {
    return completed || fulfillment.production.status === PRODUCTION_STATUS.READY_TO_SHIP;
  }
  return true;
}

export function isAdminInvoiceCancellationOnly(order) {
  return order?.status === ORDER_STATUS.CANCELLED
    || [PAYMENT_STATUS.REFUNDED, PAYMENT_STATUS.CANCELLED].includes(order?.paymentStatus);
}

export function canConfirmAdminOrderDelivery(order) {
  if (!canEditAdminOrderSection(order, "shipment")) return false;
  const fulfillment = normalizeFulfillment(order);
  return ![SHIPMENT_STATUS.DELIVERED, SHIPMENT_STATUS.CANCELLED].includes(fulfillment.shipment.status)
    && (fulfillment.shipment.status === SHIPMENT_STATUS.SHIPPED
      || order.status === ORDER_STATUS.SHIPPED
      || fulfillment.production.status === PRODUCTION_STATUS.SHIPPED);
}

export function getAdminInvoiceOptions(order, config = getInvoiceConfig()) {
  const invoice = normalizeFulfillment(order).invoice;
  // While live automation owns the invoice, its status comes from the provider.
  // During the pause, existing invoices are reconciled in the issuer's panel.
  if (isAutomatedInvoiceProvider(config.provider)
    && (invoice.status === INVOICE_STATUS.API_PENDING || canCancelInvoice(order, config))) return [];
  if (isAdminInvoiceCancellationOnly(order)) {
    return ADMIN_INVOICE_OPTIONS.filter((option) => option.value === INVOICE_STATUS.CANCELLED);
  }
  return ADMIN_INVOICE_OPTIONS;
}

// Called against the locked order by the store, so background updates cannot be
// overwritten by a stale browser form. Only this section is patched.
export function buildAdminOrderSectionPatch(order, section, values) {
  if (!canEditAdminOrderSection(order, section)) throw workflowError("admin_operation_unavailable");
  const current = normalizeFulfillment(order)[section];
  if (values.expectedUpdatedAt !== current.updatedAt) throw workflowError("admin_operation_stale");

  // Delivery is a separate confirmation, so unsaved shipping fields cannot
  // overwrite tracking data or trigger another shipment notification.
  if (values.operation === "confirm_delivery") {
    if (section !== "shipment" || !canConfirmAdminOrderDelivery(order)) {
      throw workflowError("admin_operation_unavailable");
    }
    return {
      eventType: "admin_delivery_confirmed",
      shipment: { status: SHIPMENT_STATUS.DELIVERED, deliveredAt: "" }
    };
  }

  const submitted = cleanText(values.status);
  const patch = {};
  if (submitted !== getAdminSectionStatus(section, current.status)) {
    const options = section === "invoice" ? getAdminInvoiceOptions(order) : sectionOptions[section];
    if (!options.some((option) => option.value === submitted)) {
      throw workflowError("admin_operation_invalid_status");
    }
    patch.status = submitted;
  }
  for (const [key, field] of Object.entries(sectionFields[section])) {
    if (section === "invoice" && isAdminInvoiceCancellationOnly(order) && key !== "notes") continue;
    if (Object.hasOwn(values, field)) patch[key] = cleanText(values[field]);
  }

  const manualInvoiceChanged = section === "invoice" && !isAdminInvoiceCancellationOnly(order)
    && (patch.status === INVOICE_STATUS.MANUAL_ISSUED
      || (current.status === INVOICE_STATUS.MANUAL_ISSUED
        && ["number", "series", "accessKey"].some((key) => Object.hasOwn(patch, key) && patch[key] !== current[key])));
  if (manualInvoiceChanged) {
    const invoice = { ...current, ...patch };
    if (!invoice.number || !invoice.series || String(invoice.accessKey).replace(/\D/g, "").length !== 44) {
      throw workflowError("admin_operation_invalid_invoice");
    }
  }

  // The existing merger sets event dates. Never post a browser-local date back
  // over an authoritative invoice or shipment timestamp.
  if (section === "invoice" && patch.status === INVOICE_STATUS.MANUAL_ISSUED) patch.issuedAt = "";
  if (section === "shipment" && patch.status === SHIPMENT_STATUS.SHIPPED) patch.shippedAt = "";
  return { eventType: `admin_${section}_update`, [section]: patch };
}

// Ajuste manual de status: permite ao operador corrigir qualquer status do
// pedido (pedido, pagamento, producao, NF e expedicao) fora do fluxo guiado.
// So grava estado: nao envia e-mail, nao emite NF e nao chama o Mercado Pago.
export const ADMIN_OVERRIDE_ORDER_OPTIONS = [
  { value: ORDER_STATUS.PENDING_PAYMENT, label: "Aguardando pagamento" },
  { value: ORDER_STATUS.PAYMENT_PENDING, label: "Pagamento pendente" },
  { value: ORDER_STATUS.PAYMENT_FAILED, label: "Pagamento nao aprovado" },
  { value: ORDER_STATUS.NEEDS_TECHNICAL_REVIEW, label: "Revisão técnica" },
  { value: ORDER_STATUS.PAID_PENDING_REVIEW, label: "Pago, aguardando revisao" },
  { value: ORDER_STATUS.PAID_READY_FOR_PRODUCTION, label: "Pago, pronto para producao" },
  { value: ORDER_STATUS.IN_PRODUCTION, label: "Em producao" },
  { value: ORDER_STATUS.SHIPPED, label: "Enviado" },
  { value: ORDER_STATUS.CANCELLED, label: "Cancelado" }
];

export const ADMIN_OVERRIDE_PAYMENT_OPTIONS = [
  { value: PAYMENT_STATUS.PENDING, label: "Pendente" },
  { value: PAYMENT_STATUS.APPROVED, label: "Aprovado" },
  { value: PAYMENT_STATUS.REJECTED, label: "Recusado" },
  { value: PAYMENT_STATUS.CANCELLED, label: "Cancelado" },
  { value: PAYMENT_STATUS.EXPIRED, label: "Expirado" },
  { value: PAYMENT_STATUS.REFUNDED, label: "Reembolsado" },
  { value: PAYMENT_STATUS.IN_MEDIATION, label: "Em disputa" }
];

export const ADMIN_OVERRIDE_PRODUCTION_OPTIONS = [
  { value: PRODUCTION_STATUS.WAITING_PAYMENT, label: "Aguardando pagamento" },
  { value: PRODUCTION_STATUS.QUEUED, label: "Aguardando producao" },
  { value: PRODUCTION_STATUS.IN_PRODUCTION, label: "Em producao" },
  { value: PRODUCTION_STATUS.READY_TO_SHIP, label: "Produzido" },
  { value: PRODUCTION_STATUS.BLOCKED, label: "Bloqueado" },
  { value: PRODUCTION_STATUS.SHIPPED, label: "Expedido" },
  { value: PRODUCTION_STATUS.CANCELLED, label: "Cancelado" }
];

export const ADMIN_OVERRIDE_INVOICE_OPTIONS = [
  { value: INVOICE_STATUS.MANUAL_PENDING, label: "NF a emitir" },
  { value: INVOICE_STATUS.MANUAL_ISSUED, label: "NF emitida no emissor" },
  { value: INVOICE_STATUS.API_PENDING, label: "NF automatica pendente" },
  { value: INVOICE_STATUS.API_ISSUED, label: "NF emitida via API" },
  { value: INVOICE_STATUS.API_FAILED, label: "Falha na NF automatica" },
  { value: INVOICE_STATUS.NOT_REQUIRED, label: "NF nao requerida" },
  { value: INVOICE_STATUS.CANCELLED, label: "NF cancelada" }
];

export const ADMIN_OVERRIDE_SHIPMENT_OPTIONS = [
  { value: SHIPMENT_STATUS.PENDING, label: "Aguardando expedicao" },
  { value: SHIPMENT_STATUS.READY_FOR_PICKUP, label: "Pronto para expedir" },
  { value: SHIPMENT_STATUS.SHIPPED, label: "Expedido" },
  { value: SHIPMENT_STATUS.DELIVERED, label: "Entregue" },
  { value: SHIPMENT_STATUS.CANCELLED, label: "Cancelado" }
];

// Campos do formulario de ajuste. Qualquer valor conhecido do dominio e aceito,
// inclusive os legados que nao aparecem nas opcoes (o atual sempre e exibido).
const OVERRIDE_FIELDS = {
  order: { field: "overrideOrderStatus", values: Object.values(ORDER_STATUS) },
  payment: { field: "overridePaymentStatus", values: Object.values(PAYMENT_STATUS) },
  production: { field: "overrideProductionStatus", values: Object.values(PRODUCTION_STATUS) },
  invoice: { field: "overrideInvoiceStatus", values: Object.values(INVOICE_STATUS) },
  shipment: { field: "overrideShipmentStatus", values: Object.values(SHIPMENT_STATUS) }
};

export function getAdminStatusOverrideCurrent(order) {
  const fulfillment = normalizeFulfillment(order);
  return {
    order: order?.status || "",
    payment: order?.paymentStatus || "",
    production: fulfillment.production.status,
    invoice: fulfillment.invoice.status,
    shipment: fulfillment.shipment.status
  };
}

export function getAdminStatusOverrideVersion(order) {
  const value = order?.updatedAt;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "" : value.toISOString();
  return cleanText(value);
}

// Chamado com o pedido travado pelo store. Devolve apenas o que mudou, para que
// campos nao tocados nao sobrescrevam atualizacoes concorrentes.
export function buildAdminStatusOverride(order, values, now = new Date().toISOString()) {
  if (!order) throw workflowError("admin_operation_unavailable");
  if (cleanText(values.expectedUpdatedAt) !== getAdminStatusOverrideVersion(order)) {
    throw workflowError("admin_operation_stale");
  }
  const reason = cleanText(values.overrideReason).slice(0, 500);
  if (!reason) throw workflowError("admin_operation_reason_required");

  const current = getAdminStatusOverrideCurrent(order);
  const changes = {};
  for (const [key, { field, values: allowed }] of Object.entries(OVERRIDE_FIELDS)) {
    if (!Object.hasOwn(values, field)) continue;
    const submitted = cleanText(values[field]);
    if (submitted === current[key]) continue;
    if (!allowed.includes(submitted)) throw workflowError("admin_operation_invalid_status");
    changes[key] = { from: current[key], to: submitted };
  }

  const resolvePaymentReview = Boolean(order.metadata?.paymentReview)
    && ["1", "on", "true"].includes(cleanText(values.overrideResolvePaymentReview));
  if (resolvePaymentReview) changes.paymentReview = { from: "pending", to: "resolved" };

  if (!Object.keys(changes).length) throw workflowError("admin_operation_no_changes");

  const fulfillmentPatch = { eventType: "admin_status_override" };
  if (changes.production) fulfillmentPatch.production = { status: changes.production.to };
  if (changes.invoice) {
    fulfillmentPatch.invoice = { status: changes.invoice.to };
    // Datas de evento sao definidas pelo servidor, como no fluxo guiado.
    if ([INVOICE_STATUS.MANUAL_ISSUED, INVOICE_STATUS.API_ISSUED].includes(changes.invoice.to)) {
      fulfillmentPatch.invoice.issuedAt = "";
    }
  }
  if (changes.shipment) {
    fulfillmentPatch.shipment = { status: changes.shipment.to };
    if (changes.shipment.to === SHIPMENT_STATUS.SHIPPED) fulfillmentPatch.shipment.shippedAt = "";
    if (changes.shipment.to === SHIPMENT_STATUS.DELIVERED) fulfillmentPatch.shipment.deliveredAt = "";
  }

  return {
    changes,
    orderStatus: changes.order?.to,
    paymentStatus: changes.payment?.to,
    resolvePaymentReview,
    fulfillmentPatch,
    logEntry: { at: now, reason, changes }
  };
}

function cleanText(value) {
  return String(value || "").trim();
}

function workflowError(code) {
  return Object.assign(new Error(code), { code });
}
