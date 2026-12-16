import assert from "node:assert/strict";
import test from "node:test";

// A previa dos rascunhos e lida no import do registry: a flag precisa estar ligada antes.
process.env.NEXT_PUBLIC_CATALOG_PREVIEW_DRAFTS = "true";
process.env.SHIPPING_PROVIDER = "manual";

const { buildOrderDraft } = await import("../lib/order-validation.js");
const { ORDER_STATUS } = await import("../lib/order-status.js");

test("rascunho visivel na previa nunca segue para pagamento", async () => {
  const draft = await buildOrderDraft({
    customer: {
      name: "Cliente Teste",
      email: "cliente@example.com",
      contact: "11999999999",
      document: "52998224725"
    },
    shippingAddress: {
      postalCode: "01001000",
      street: "Praça da Sé",
      number: "1",
      district: "Sé",
      city: "São Paulo",
      state: "SP"
    },
    items: [{
      id: "item-1",
      categorySlug: "capa-externa",
      formatSlug: "redonda",
      values: { diametro: 25, profundidade: 18 },
      quantity: 4
    }]
  });

  assert.equal(draft.status, ORDER_STATUS.NEEDS_TECHNICAL_REVIEW);
  assert.match(draft.items[0].validationIssues.join(" "), /rascunho/);
});
