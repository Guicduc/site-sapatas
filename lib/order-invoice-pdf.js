import { hasDatabaseUrl, query, withTransaction } from "./db.js";
import { INVOICE_STATUS } from "./fulfillment.js";

export const MAX_INVOICE_PDF_BYTES = 2 * 1024 * 1024;

export function getInvoicePdfKey(invoice) {
  if (![INVOICE_STATUS.MANUAL_ISSUED, INVOICE_STATUS.API_ISSUED, INVOICE_STATUS.CANCELLED].includes(invoice?.status)) {
    return "";
  }

  const key = String(invoice.accessKey || "").replace(/\D/g, "");
  return /^\d{44}$/.test(key) ? key : "";
}

export async function readUploadedInvoicePdf(file) {
  if (!(file instanceof File) || file.size === 0) return { error: "danfe_invalid_pdf" };
  if (file.size > MAX_INVOICE_PDF_BYTES) return { error: "danfe_too_large" };

  const pdf = Buffer.from(await file.arrayBuffer());
  if (pdf.subarray(0, 5).toString("ascii") !== "%PDF-" || !pdf.subarray(-1024).includes("%%EOF")) {
    return { error: "danfe_invalid_pdf" };
  }
  return { pdf };
}

export async function listInvoicePdfKeys(orderIds) {
  if (!hasDatabaseUrl() || !orderIds.length) return new Set();
  const { rows } = await query(
    "select order_id, access_key from order_invoice_pdfs where order_id = any($1::text[])",
    [orderIds]
  );
  return new Set(rows.map(({ order_id, access_key }) => `${order_id}:${access_key}`));
}

export async function saveInvoicePdf(orderId, expectedKey, pdf) {
  if (!hasDatabaseUrl()) return false;
  return withTransaction(async (client) => {
    // The order lock keeps a concurrent correction of the fiscal record from
    // attaching this PDF to a different NF-e.
    const { rows: [order] } = await client.query(
      "select metadata #> '{fulfillment,invoice}' as invoice from orders where id = $1 for update",
      [orderId]
    );
    const currentKey = getInvoicePdfKey(order?.invoice);
    if (!currentKey || currentKey !== expectedKey) return false;

    await client.query(
      `insert into order_invoice_pdfs (order_id, access_key, pdf)
       values ($1, $2, $3)
       on conflict (order_id, access_key) do update
       set pdf = excluded.pdf, uploaded_at = now()
       where order_invoice_pdfs.pdf <> excluded.pdf`,
      [orderId, currentKey, pdf]
    );
    return true;
  });
}

export async function getInvoicePdf(orderId) {
  if (!hasDatabaseUrl()) return null;
  const { rows: [row] } = await query(
    `select p.pdf, p.access_key, o.order_number, o.metadata #> '{fulfillment,invoice}' as invoice
     from orders o
     join order_invoice_pdfs p on p.order_id = o.id
       and p.access_key = regexp_replace(o.metadata #>> '{fulfillment,invoice,accessKey}', '[^0-9]', '', 'g')
     where o.id = $1`,
    [orderId]
  );
  if (!row || getInvoicePdfKey(row.invoice) !== row.access_key) return null;
  return {
    pdf: row.pdf,
    filename: `DANFE-${row.order_number.replace(/[^a-z0-9-]/gi, "")}.pdf`
  };
}
