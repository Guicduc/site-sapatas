"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { useCart } from "@/components/cart-provider";
import { getCartItemMeasurements, getCartItemName } from "@/lib/client-cart";
import { formatCurrency } from "@/lib/format";
import { getOrderStatusLabel, getPaymentStatusLabel } from "@/lib/order-status";
import { readDemoOrders } from "@/components/demo-account";
import { PendingBoleto } from "@/components/pending-boleto";
import { OrderDeliveryEstimate } from "@/components/order-delivery-estimate";
import { trackPurchase } from "@/lib/analytics";

export function OrderConfirmation({ initialOrderId = "", initialPaymentResult = "" }) {
  const { clearCart, loaded: cartLoaded } = useCart();
  const [orderId, setOrderId] = useState(initialOrderId);
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(Boolean(initialOrderId));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  // Espera o carrinho ser restaurado do storage; limpar antes disso seria
  // desfeito pela restauracao. clearCart e estavel, entao roda uma vez.
  useEffect(() => {
    if (cartLoaded && initialPaymentResult === "success") {
      clearCart();
      clearStoredPendingCheckout();
    }
  }, [cartLoaded, clearCart, initialPaymentResult]);

  // O retorno do Mercado Pago traz payment_id, collection_id, external_reference e o id
  // do pedido na URL. O id fica so na sessao desta aba e a URL perde os identificadores
  // antes de qualquer tag de medicao/anuncio ler document.location.
  useEffect(() => {
    const url = new URL(window.location.href);
    const keep = new URLSearchParams();
    for (const key of ["payment", "demo"]) {
      const value = url.searchParams.get(key);
      if (value) keep.set(key, value);
    }
    const cleanSearch = keep.toString() ? `?${keep.toString()}` : "";
    if (url.search === cleanSearch) return;

    if (initialOrderId) {
      try {
        window.sessionStorage.setItem("baseforma-last-order-id", initialOrderId);
      } catch {
        // Sem sessionStorage, o pedido segue no estado desta pagina.
      }
    }

    window.history.replaceState(window.history.state, "", `${url.pathname}${cleanSearch}${url.hash}`);
  }, [initialOrderId]);

  useEffect(() => {
    if (orderId) {
      return;
    }

    let savedId = "";
    try {
      savedId = window.sessionStorage.getItem("baseforma-last-order-id") || "";
    } catch {
      // Sem sessionStorage nao ha pedido salvo para reabrir.
    }

    if (savedId) {
      setOrderId(savedId);
    }
  }, [orderId]);

  useEffect(() => {
    if (!orderId) {
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError("");

    // No retorno do checkout o webhook pode ainda não ter chegado: reconcilia
    // direto com o Mercado Pago antes de exibir o status ao cliente.
    const shouldReconcile = initialPaymentResult === "success" || initialPaymentResult === "pending";

    (async () => {
      const demoOrder = readDemoOrders().find((item) => item.id === orderId);
      if (demoOrder) return demoOrder;
      const reconciledOrder = shouldReconcile ? await reconcilePayment(orderId) : null;
      return reconciledOrder || fetchOrderById(orderId);
    })()
      .then((nextOrder) => {
        if (!cancelled) {
          setOrder(nextOrder);
        }
      })
      .catch((caughtError) => {
        if (!cancelled) {
          setError(caughtError.message || "Não foi possível carregar o pedido.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [orderId, initialPaymentResult]);

  // Medicao: purchase apenas com pagamento aprovado (boleto pendente e demo ficam
  // de fora); a deduplicacao por pedido fica em lib/analytics.js.
  useEffect(() => {
    if (order) trackPurchase(order);
  }, [order]);

  async function handleRefreshStatus() {
    if (!orderId || refreshing) {
      return;
    }

    setRefreshing(true);

    try {
      const nextOrder = (await reconcilePayment(orderId)) || (await fetchOrderById(orderId));
      setOrder(nextOrder);
    } catch (caughtError) {
      setError(caughtError.message || "Não foi possível atualizar o status do pedido.");
    } finally {
      setRefreshing(false);
    }
  }

  if (loading) {
    return (
      <section className="empty-cart confirmation-empty">
        <p className="eyebrow">Pedido</p>
        <h1>Carregando o pedido...</h1>
      </section>
    );
  }

  if (!order || error) {
    return (
      <section className="empty-cart confirmation-empty">
        <div>
          <p className="eyebrow">Pedido</p>
          <h1>{error || "Nenhum pedido recente por aqui"}</h1>
          <p>
            Seus pedidos ficam na sua conta: entre com o e-mail da compra para ver status, pagamento
            e entrega.
          </p>
        </div>
        <div className="action-row">
          <Link className="button button-primary" href="/conta">
            Ver meus pedidos
          </Link>
          <Link className="button button-secondary" href="/catalogo">
            Ver catálogo
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="confirmation-shell">
      <div className="confirmation-card">
        <p className="eyebrow">Pedido recebido</p>
        <h1>{order.orderNumber}</h1>
        {order.demo && (
          <p className="payment-notice payment-notice--pending" role="status">
            Simulação concluída: este pedido não foi cobrado, gravado ou enviado à produção.
          </p>
        )}
        {initialPaymentResult === "pending" && ["pending", "unknown"].includes(order.paymentStatus) && !order.boleto && (
          <p className="payment-notice payment-notice--pending" role="status">
            Seu pagamento ainda está sendo processado. Assim que for confirmado (por exemplo, após a
            compensação do Pix ou boleto), o status abaixo será atualizado. Não é necessário refazer o
            pedido.
          </p>
        )}
        <p>
          Recebemos seu pedido. Para acompanhar produção, pagamento e entrega, acesse sua conta com
          o e-mail da compra.
        </p>
        <div className="summary-stats">
          <article>
            <strong>Cliente</strong>
            <span>{order.customer.name}</span>
          </article>
          <article>
            <strong>Contato</strong>
            <span>{order.customer.contact}</span>
          </article>
          <article>
            <strong>Status</strong>
            <span>{getOrderStatusLabel(order.status)}</span>
          </article>
          <article>
            <strong>Pagamento</strong>
            <span>{getPaymentStatusLabel(order.paymentStatus)}</span>
          </article>
          <article>
            <strong>Itens</strong>
            <span>{order.items.length || "Projeto especial"}</span>
          </article>
          <article>
            <strong>Total</strong>
            <span>{formatCurrency(order.totalBrl)}</span>
          </article>
        </div>
        <PendingBoleto boleto={order.boleto} />
        {["pending", "unknown"].includes(order.paymentStatus) && (
          <div className="action-row">
            <button
              type="button"
              className="button button-secondary"
              onClick={handleRefreshStatus}
              disabled={refreshing}
            >
              {refreshing ? "Consultando pagamento..." : "Atualizar status"}
            </button>
          </div>
        )}
      </div>

      {order.technicalReviews?.length > 0 && (
        <article className="surface-card">
          <p className="eyebrow">Revisão técnica</p>
          <h2>Vamos conferir as medidas antes da produção.</h2>
          <p>Nossa equipe vai revisar as medidas e entrar em contato se precisar de algum ajuste.</p>
        </article>
      )}

      {order.items.length > 0 && (
        <div className="cart-list">
          {order.items.map((item) => (
            <ConfirmationItem key={item.id} item={item} />
          ))}
        </div>
      )}

      {order.commerce && (
        <article className="surface-card order-commerce">
          <p className="eyebrow">Valores</p>
          <h2>Resumo do pedido</h2>
          <dl className="checkout-totals">
            <div>
              <dt>Produtos</dt>
              <dd>{formatCurrency(order.commerce.itemsSubtotalBrl)}</dd>
            </div>
            {order.commerce.discount?.applied && order.commerce.discount.amountBrl > 0 && (
              <div>
                <dt>Desconto</dt>
                <dd>-{formatCurrency(order.commerce.discount.amountBrl)}</dd>
              </div>
            )}
            <div>
              <dt>Frete</dt>
              <dd>{order.commerce.shipping?.amountBrl ? formatCurrency(order.commerce.shipping.amountBrl) : "Grátis"}</dd>
            </div>
            <div className="checkout-totals__total">
              <dt>Total</dt>
              <dd>{formatCurrency(order.commerce.totalBrl)}</dd>
            </div>
          </dl>
        </article>
      )}

      {order.deliveryEstimate && (
        <article className="surface-card order-commerce">
          <p className="eyebrow">Prazo</p>
          <h2>Entrega estimada</h2>
          <OrderDeliveryEstimate estimate={order.deliveryEstimate} />
        </article>
      )}

      <div className="action-row">
        <Link
          className="button button-primary"
          href={`/conta?pedido=${encodeURIComponent(order.orderNumber)}`}
        >
          Ver minha conta
        </Link>
        <Link className="button button-secondary" href="/catalogo">
          Fazer novo pedido
        </Link>
      </div>
    </section>
  );
}

async function fetchOrderById(orderId) {
  const response = await fetch(`/api/orders/${orderId}`);
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Pedido não encontrado.");
  }

  return payload.order;
}

// Consulta o status real do pagamento no Mercado Pago e devolve o pedido já
// atualizado. Falhas aqui não podem esconder o pedido do cliente: retorna null
// e o chamador cai no fetch normal.
async function reconcilePayment(orderId) {
  try {
    const response = await fetch("/api/payments/mercado-pago/reconcile", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ orderId })
    });
    const payload = await response.json();

    if (response.ok && payload.order) {
      return payload.order;
    }
  } catch {
    // Sem rede ou sem token MP: segue com o status registrado localmente.
  }

  return null;
}

function clearStoredPendingCheckout() {
  try {
    window.localStorage.removeItem("baseforma-pending-checkout");
    window.sessionStorage.removeItem("baseforma-pending-checkout");
  } catch {
    // Storage indisponível não deve quebrar a confirmação.
  }
}

// Item do pedido com os rotulos do catalogo: sem SKU, sem "false mm" e sem
// "Acabamento: nao se aplica" (opcoes booleanas aparecem como "Sim" quando ligadas).
function ConfirmationItem({ item }) {
  const measurements = getCartItemMeasurements(item);
  const finish = String(item.finish || "").trim();
  const showFinish = finish && !/^n[aã]o se aplica$/i.test(finish);
  const quantity = Number(item.quantity || 1);

  return (
    <article className="cart-item confirmation-item">
      <div className="confirmation-item__head">
        <h2>{getCartItemName(item)}</h2>
        <strong>{formatCurrency(item.totalPriceBrl)}</strong>
      </div>
      <p className="confirmation-item__meta">
        {quantity === 1 ? "1 peça" : `${quantity} peças`}
        {item.unitPriceBrl ? ` × ${formatCurrency(item.unitPriceBrl)}` : ""}
      </p>
      <dl className="confirmation-item__details">
        {measurements.map((measurement) => (
          <div key={measurement.key}>
            <dt>{measurement.label}</dt>
            <dd>{measurement.value}</dd>
          </div>
        ))}
        {item.color && (
          <div>
            <dt>Cor</dt>
            <dd>{item.color}</dd>
          </div>
        )}
        {showFinish && (
          <div>
            <dt>Acabamento</dt>
            <dd>{finish}</dd>
          </div>
        )}
      </dl>
    </article>
  );
}

