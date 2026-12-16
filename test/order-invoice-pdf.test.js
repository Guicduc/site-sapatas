import assert from "node:assert/strict";
import test from "node:test";
import { getInvoicePdfKey, MAX_INVOICE_PDF_BYTES, readUploadedInvoicePdf } from "../lib/order-invoice-pdf.js";

const accessKey = "35261242616830000198550010000000081300000080";

test("o DANFE segue a chave registrada da nota emitida ou cancelada", () => {
  assert.equal(getInvoicePdfKey({ status: "manual_issued", accessKey: accessKey.match(/.{4}/g).join(" ") }), accessKey);
  assert.equal(getInvoicePdfKey({ status: "cancelled", accessKey }), accessKey);
  assert.equal(getInvoicePdfKey({ status: "manual_pending", accessKey }), "");
  assert.equal(getInvoicePdfKey({ status: "manual_issued", accessKey: accessKey + "0" }), "");
});

test("o upload preserva os bytes do PDF e rejeita arquivos fora do formato ou limite", async () => {
  const pdf = "%PDF-1.7\nconteúdo\n%%EOF\n";
  assert.deepEqual(await readUploadedInvoicePdf(new File([pdf], "danfe.pdf")), { pdf: Buffer.from(pdf) });
  assert.deepEqual(await readUploadedInvoicePdf(new File(["%PDF-1.7"], "danfe.pdf")), { error: "danfe_invalid_pdf" });
  assert.deepEqual(await readUploadedInvoicePdf(new File(["imagem"], "danfe.pdf")), { error: "danfe_invalid_pdf" });
  assert.deepEqual(await readUploadedInvoicePdf(new File([new Uint8Array(MAX_INVOICE_PDF_BYTES + 1)], "danfe.pdf")), { error: "danfe_too_large" });
});
