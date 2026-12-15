"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { useCart } from "@/components/cart-provider";
import {
  trackAddPaymentInfo,
  trackAddShippingInfo,
  trackBeginCheckout,
  trackViewCart
} from "@/lib/analytics";
import {
  formatBrTaxDocument,
  getBrTaxDocumentValidationMessage,
  isValidBrTaxDocument,
  normalizeBrTaxDocument
} from "@/lib/br-tax-document";
import { buildOrderAttributionPayload } from "@/lib/campaign-attribution";
import {
  buildCartItemEditHref,
  clampCartQuantity,
  getCartItemMeasurements,
  getCartItemName,
  MAX_CART_ITEM_QUANTITY
} from "@/lib/client-cart";
import { readCookieConsent } from "@/lib/cookie-consent";
import { calculateCommerceAdjustments, normalizeCouponCode } from "@/lib/commerce-adjustments";
import { getCategoryBySlug, getFormat, productCategories } from "@/lib/client-configurator-data";
import { formatCurrency } from "@/lib/format";
import { buildConfiguratorOrderPayload } from "@/lib/order-payload";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/lib/order-status";
import { getPostalCodeStateValidationMessage, isBrazilianState } from "@/lib/postal-code-region";
import { getCategoryCardImage, getConfiguratorVisuals } from "@/lib/product-visuals";
import {
  buildDeliveryEstimate,
  calculateProductionLeadTime,
  formatBusinessDays,
  leadTimeLineForFormat
} from "@/lib/production-lead-time";
import { saveDemoOrder } from "@/components/demo-account";

const recoveryStorageKey = "baseforma-cart-recovery";
const pendingCheckoutStorageKey = "baseforma-pending-checkout";
const lastOrderStorageKey = "baseforma-last-order-id";
const correiosPostalCodeSearchUrl = "https://buscacepinter.correios.com.br/app/endereco/index.php";

// Ordem dos campos no formulario: usada para levar o foco ao primeiro campo pendente.
const checkoutFieldOrder = [
  "postalCode", "street", "number", "district", "city", "state",
  "name", "lastName", "email", "contact", "document"
];

const checkoutFieldLabels = {
  postalCode: "CEP",
  street: "rua",
  number: "número",
  district: "bairro",
  city: "cidade",
  state: "UF",
  name: "nome",
  lastName: "sobrenome",
  // Hifen inseparavel: a lista de pendencias nao quebra a linha em "e-/mail".
  email: "e‑mail",
  contact: "WhatsApp",
  document: "CPF ou CNPJ"
};

export function CartPage() {
  const { items, total, loaded, updateQuantity, removeItem } = useCart();
  const [paymentResult, setPaymentResult] = useState("");
  const [pendingRemovalId, setPendingRemovalId] = useState("");
  const viewCartTrackedRef = useRef(false);
  const itemCount = items.reduce((sum, item) => sum + Number(item.quantity || 0), 0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setPaymentResult(params.get("payment") || "");
  }, []);

  // Medicao: um view_cart por visita ao carrinho, depois de restaurar os itens.
  useEffect(() => {
    if (viewCartTrackedRef.current || items.length === 0) return;
    viewCartTrackedRef.current = true;
    trackViewCart(items);
  }, [items]);

  const isEmpty = loaded && items.length === 0;

  return (
    <section className="cart-shell">
      <div className={`configurator-heading cart-heading${isEmpty ? " cart-heading--empty" : ""}`}>
        <div>
          <h1>{isEmpty ? "Seu carrinho está vazio" : "Seu carrinho"}</h1>
          {isEmpty ? (
            <p className="cart-heading__lead">
              Escolha um modelo no catálogo e informe a medida do seu móvel. Cada peça é feita sob medida para você.
            </p>
          ) : items.length > 0 ? (
            <p className="cart-heading__lead">
              {itemCount === 1 ? "1 peça" : `${itemCount} peças`}. Confira as medidas, informe o CEP para ver o frete e finalize o pedido.
            </p>
          ) : null}
        </div>
        {isEmpty ? (
          <Link className="button button-primary" href="/catalogo">
            Ver catálogo
          </Link>
        ) : items.length > 0 ? (
          <Link className="button button-secondary cart-heading__more" href="/catalogo">
            Adicionar outros itens
          </Link>
        ) : null}
      </div>

      {paymentResult === "failure" && (
        <article className="payment-notice payment-notice--failure" role="alert">
          <p className="eyebrow">Pagamento não concluído</p>
          <p>
            Não foi possível concluir o pagamento. Seus itens continuam no carrinho — revise os dados
            e tente finalizar novamente.
          </p>
        </article>
      )}

      {!loaded ? null : items.length === 0 ? (
        <CartProductSuggestions categories={productCategories} />
      ) : (
        <div className="cart-grid">
          <div className="cart-list">
            {items.map((item) => (
              <CartLine
                key={item.id}
                item={item}
                confirmingRemoval={pendingRemovalId === item.id}
                onQuantityChange={(quantity) => updateQuantity(item.id, quantity)}
                onAskRemoval={() => setPendingRemovalId(item.id)}
                onCancelRemoval={() => setPendingRemovalId("")}
                onConfirmRemoval={() => {
                  removeItem(item.id);
                  setPendingRemovalId("");
                }}
              />
            ))}
          </div>

          <aside className="summary-panel cart-summary">
            <CheckoutForm cartTotal={total} />
          </aside>
        </div>
      )}
    </section>
  );
}

function CartLine({ item, confirmingRemoval, onQuantityChange, onAskRemoval, onCancelRemoval, onConfirmRemoval }) {
  const productName = getCartItemName(item);
  const measurements = getCartItemMeasurements(item);
  const image = getCartItemImage(item);
  const unitPrice = Number(item.unitPriceBrl || 0);
  const linePrice = Number(item.priceBrl || item.totalPriceBrl || 0);
  const quantity = Number(item.quantity || 1);

  return (
    <article className="cart-item cart-line">
      <div className="cart-line__media">
        {image ? (
          <Image src={image.src} alt="" width={96} height={96} sizes="96px" />
        ) : (
          <span aria-hidden="true" />
        )}
      </div>
      <div className="cart-line__body">
        <div className="cart-line__head">
          <h2>{productName}</h2>
          <button
            type="button"
            className="cart-remove-button"
            aria-label={`Remover ${productName} do carrinho`}
            title="Remover item"
            aria-expanded={confirmingRemoval}
            onClick={onAskRemoval}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13M10 11v5m4-5v5" />
            </svg>
          </button>
        </div>
        {item.color && <p className="cart-line__color">Cor: <strong>{item.color}</strong></p>}
        {measurements.length > 0 && (
          <dl className="cart-line__measures" aria-label="Medidas">
            {measurements.map((measurement) => (
              <div key={measurement.key}>
                <dt>{measurement.label}</dt>
                <dd>{measurement.value}</dd>
              </div>
            ))}
          </dl>
        )}
        {item.categorySlug && (
          <Link className="cart-line__edit" href={buildCartItemEditHref(item)}>
            Editar medidas
          </Link>
        )}
      </div>
      <div className="cart-line__buy">
        <QuantityStepper
          value={quantity}
          label={`Quantidade de ${productName}`}
          onChange={onQuantityChange}
        />
        <div className="cart-line__price">
          {unitPrice > 0 && (
            <span>
              {quantity} × {formatCurrency(unitPrice)}
            </span>
          )}
          <strong>{formatCurrency(linePrice)}</strong>
        </div>
      </div>
      {confirmingRemoval && (
        <div className="cart-remove-confirmation" role="alert" aria-live="polite">
          <div>
            <strong>Remover este item?</strong>
            <span>{productName} sai do carrinho.</span>
          </div>
          <div className="cart-remove-confirmation__actions">
            <button type="button" className="button button-secondary" onClick={onCancelRemoval}>
              Cancelar
            </button>
            <button type="button" className="button cart-remove-confirmation__confirm" onClick={onConfirmRemoval}>
              Remover
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

// Quantidade: o texto digitado fica como rascunho e so vira numero ao sair do campo
// (ou com Enter). Assim apagar para digitar outro valor nao volta para 1 no meio.
function QuantityStepper({ value, label, onChange }) {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  function commit(nextValue) {
    const digits = String(nextValue ?? "").replace(/\D/g, "");
    const quantity = digits ? clampCartQuantity(digits) : value;
    setDraft(String(quantity));
    if (quantity !== value) onChange(quantity);
  }

  return (
    <div className="quantity-stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="quantity-stepper__button"
        aria-label="Diminuir quantidade"
        disabled={value <= 1}
        onClick={() => commit(value - 1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        aria-label="Quantidade"
        maxLength={3}
        value={draft}
        onFocus={(event) => {
          setEditing(true);
          event.target.select();
        }}
        onChange={(event) => setDraft(event.target.value.replace(/\D/g, "").slice(0, 3))}
        onBlur={(event) => {
          setEditing(false);
          commit(event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            commit(event.currentTarget.value);
          }
        }}
      />
      <button
        type="button"
        className="quantity-stepper__button"
        aria-label="Aumentar quantidade"
        disabled={value >= MAX_CART_ITEM_QUANTITY}
        onClick={() => commit(value + 1)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" /></svg>
      </button>
    </div>
  );
}

function getCartItemImage(item) {
  try {
    return getConfiguratorVisuals(item.categorySlug, item.formatSlug, item.values || {})[0]
      || getCategoryCardImage(item.categorySlug)
      || null;
  } catch {
    return null;
  }
}

function CartProductSuggestions({ categories }) {
  return (
    <section className="configurator-related cart-suggestions" aria-labelledby="cart-suggestions-title">
      <div className="configurator-related__heading">
        <h2 id="cart-suggestions-title" className="eyebrow">Escolha um modelo para começar</h2>
      </div>
      <div className="configurator-related__grid">
        {categories.map((category) => (
          <article className="category-card configurator-related-card" key={category.slug}>
            {category.image && (
              <Image
                className="category-card__image"
                src={category.image.src}
                alt={category.image.alt}
                width={84}
                height={84}
                loading="lazy"
              />
            )}
            <div className="category-card__body">
              <p className="eyebrow">{category.eyebrow}</p>
              <h3>{category.publicName || category.name}</h3>
            </div>
            <Link className="button button-secondary" href={`/configurar/${category.slug}`}>
              Configurar
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

function CheckoutForm({ cartTotal }) {
  const { items, clearCart, loaded } = useCart();
  const [name, setName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [contact, setContact] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  // Cupom digitado (rascunho) x cupom enviado para conferencia ao tocar em "Aplicar".
  const [couponDraft, setCouponDraft] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [address, setAddress] = useState({
    postalCode: "", street: "", number: "", complement: "", district: "", city: "", state: ""
  });
  const [touched, setTouched] = useState({});
  const [showAllErrors, setShowAllErrors] = useState(false);
  const demoPrefillAttemptedRef = useRef(false);
  const beginCheckoutTrackedRef = useRef(false);
  const shippingInfoTrackedRef = useRef("");
  const lastPostalCodeLookupRef = useRef("");
  // CEP cujos dados preencheram rua/bairro/cidade/UF; ao trocar de CEP eles sao limpos.
  const autoFilledPostalCodeRef = useRef("");
  const postalCodeInputRef = useRef(null);
  const numberInputRef = useRef(null);
  const streetInputRef = useRef(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdOrder, setCreatedOrder] = useState(null);
  const [recoveryState, setRecoveryState] = useState({ status: "idle", lastSavedAt: "" });
  const [postalCodeLookupState, setPostalCodeLookupState] = useState({
    status: "idle",
    message: ""
  });
  const [shippingQuoteState, setShippingQuoteState] = useState({
    status: "idle",
    quote: null,
    commerce: null,
    deliveryEstimate: null,
    key: "",
    message: ""
  });
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const itemsSubtotal = items.reduce((sum, item) => sum + Number(item.priceBrl || item.totalPriceBrl || 0), 0);
  const localCommerce = calculateCommerceAdjustments({
    itemsSubtotalBrl: itemsSubtotal,
    shippingAddress: address
  });
  const documentDigits = normalizeBrTaxDocument(documentNumber);
  const documentValidationMessage = getBrTaxDocumentValidationMessage(documentNumber, {
    required: true
  });
  const postalCodeDigits = String(address.postalCode || "").replace(/\D/g, "");
  const customerName = [name, lastName].map((part) => part.trim()).filter(Boolean).join(" ");
  // So avalia a UF depois de digitada por completo, para nao alertar no meio
  // da digitacao. O servidor aplica a mesma regra ao criar o pedido.
  const regionValidationMessage = address.state.trim().length === 2
    ? getPostalCodeStateValidationMessage(address)
    : "";
  // E-mail e CPF/CNPJ so entram na cotacao quando ha cupom: alguns cupons dependem do
  // historico do cliente (primeira compra, uso unico). Sem cupom, digitar esses campos
  // nao refaz a cotacao de frete. Valores incompletos ficam de fora ate estarem validos.
  const couponCustomer = couponCode
    ? {
      email: isValidEmail(email) ? email.trim().toLowerCase() : "",
      document: isValidBrTaxDocument(documentDigits) ? documentDigits : ""
    }
    : null;
  const quoteSnapshotKey = JSON.stringify({
    items,
    postalCode: address.postalCode,
    state: address.state,
    couponCode,
    couponCustomer
  });
  // Totais, frete e cupom so valem para a cotacao do snapshot atual; enquanto
  // ela recarrega (ou aguarda o debounce) o envio fica bloqueado.
  const quoteReady = shippingQuoteState.key === quoteSnapshotKey
    && shippingQuoteState.status === "quoted"
    && Boolean(shippingQuoteState.commerce);
  const quotePending = postalCodeDigits.length === 8 && !quoteReady && shippingQuoteState.status !== "error";
  const commerce = quoteReady ? shippingQuoteState.commerce : localCommerce;
  // Previa local ate a cotacao chegar; depois vale o prazo recalculado pelo servidor.
  const deliveryEstimate = quoteReady && shippingQuoteState.deliveryEstimate
    ? shippingQuoteState.deliveryEstimate
    : buildDeliveryEstimate(estimateCartProductionDays(items), null);
  // Cupom recusado nao bloqueia o pagamento: o pedido segue sem ele (e sem desconto).
  const couponAccepted = Boolean(couponCode) && quoteReady && commerce.discount.applied;
  const couponRejected = Boolean(couponCode) && quoteReady && !commerce.discount.applied;
  const orderCouponCode = couponAccepted ? couponCode : "";
  const fieldErrors = {
    postalCode: postalCodeDigits.length === 8 ? "" : "Digite os 8 números.",
    street: address.street.trim() ? "" : "Preencha a rua ou avenida.",
    number: address.number.trim() ? "" : "Preencha o número ou s/n.",
    district: address.district.trim() ? "" : "Preencha o bairro.",
    city: address.city.trim() ? "" : "Preencha a cidade.",
    state: !address.state.trim()
      ? "Preencha a UF."
      : !isBrazilianState(address.state)
        ? "Use a sigla do estado, como SP."
        : "",
    name: name.trim() ? "" : "Preencha seu nome.",
    lastName: lastName.trim() ? "" : "Preencha seu sobrenome.",
    email: !email.trim()
      ? "Preencha seu e-mail."
      : isValidEmail(email) ? "" : "Confira o e-mail. Ele deve ficar como nome@exemplo.com.",
    contact: contact.replace(/\D/g, "").length >= 10 ? "" : "Digite o WhatsApp com DDD.",
    document: documentValidationMessage
  };
  const missingFields = checkoutFieldOrder.filter((key) => fieldErrors[key]);
  const canSubmit = items.length > 0
    && missingFields.length === 0
    && !regionValidationMessage
    && quoteReady;
  const shippingInfoKey = quoteReady
    ? [commerce.shipping.serviceName, commerce.shipping.amountBrl, commerce.totalBrl].join("|")
    : "";
  const recoverySnapshotKey = JSON.stringify({
    items,
    name,
    lastName,
    email,
    contact,
    address,
    couponCode: orderCouponCode,
    commerceTotalBrl: commerce.totalBrl
  });

  function fieldError(key) {
    if (key === "document") {
      return (touched.document || showAllErrors || documentDigits.length >= 11) ? fieldErrors.document : "";
    }
    return touched[key] || showAllErrors ? fieldErrors[key] : "";
  }

  function markTouched(key) {
    setTouched((current) => (current[key] ? current : { ...current, [key]: true }));
  }

  useEffect(() => {
    if (demoPrefillAttemptedRef.current) return undefined;
    demoPrefillAttemptedRef.current = true;
    let cancelled = false;

    fetch("/api/demo-session", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        if (cancelled || payload.active !== true) return;

        setName((current) => current || "Cliente");
        setLastName((current) => current || "Demonstração");
        setEmail((current) => current || "cliente.teste@example.com");
        setContact((current) => current || "(11) 99999-9999");
        setDocumentNumber((current) => current || "529.982.247-25");
        setAddress((current) => ({
          postalCode: current.postalCode || "01001-000",
          street: current.street || "Praça da Sé",
          number: current.number || "100",
          complement: current.complement || "Conjunto de teste",
          district: current.district || "Sé",
          city: current.city || "São Paulo",
          state: current.state || "SP"
        }));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const postalCode = String(address.postalCode || "").replace(/\D/g, "");

    if (postalCode.length < 8) {
      lastPostalCodeLookupRef.current = "";
      setPostalCodeLookupState({ status: "idle", message: "" });
      return undefined;
    }

    if (lastPostalCodeLookupRef.current === postalCode) {
      return undefined;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        setPostalCodeLookupState({ status: "loading", message: "Buscando o endereço pelo CEP..." });
        const response = await fetch(`/api/postal-code/${postalCode}`);
        const payload = await response.json();

        if (response.status === 404) {
          lastPostalCodeLookupRef.current = postalCode;
          if (!cancelled) {
            setPostalCodeLookupState({
              status: "not_found",
              message: "Não encontramos este CEP. Confira os números ou preencha o endereço abaixo."
            });
          }
          return;
        }

        if (!response.ok) {
          throw new Error(payload.message || "Não foi possível consultar o CEP.");
        }

        if (!cancelled && payload.address) {
          const lookupAddress = payload.address;
          lastPostalCodeLookupRef.current = lookupAddress.postalCodeDigits || postalCode;
          autoFilledPostalCodeRef.current = lookupAddress.postalCodeDigits || postalCode;
          setAddress((current) => ({
            ...current,
            postalCode: lookupAddress.postalCode || current.postalCode,
            street: lookupAddress.street || current.street,
            district: lookupAddress.district || current.district,
            city: lookupAddress.city || current.city,
            state: lookupAddress.state || current.state
          }));
          setPostalCodeLookupState({
            status: "found",
            message: lookupAddress.city && lookupAddress.state
              ? `Endereço localizado em ${lookupAddress.city}/${lookupAddress.state}.`
              : "Endereço localizado pelo CEP."
          });
          // Quem acabou de digitar o CEP segue direto para o numero (ou para a rua,
          // quando o CEP e da cidade toda e nao traz logradouro).
          if (document.activeElement === postalCodeInputRef.current) {
            const nextInput = lookupAddress.street ? numberInputRef.current : streetInputRef.current;
            window.requestAnimationFrame(() => nextInput?.focus());
          }
        }
      } catch {
        if (!cancelled) {
          setPostalCodeLookupState({
            status: "error",
            message: "Não foi possível buscar o CEP agora. Preencha o endereço abaixo."
          });
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [address.postalCode]);

  useEffect(() => {
    const postalCode = String(address.postalCode || "").replace(/\D/g, "");
    if (!loaded || !items.length || postalCode.length < 8) {
      setShippingQuoteState({ status: "idle", quote: null, commerce: null, key: "", message: "" });
      return undefined;
    }

    const snapshotKey = quoteSnapshotKey;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        setShippingQuoteState((current) => ({ ...current, status: "loading" }));
        const response = await fetch("/api/shipping/quote", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            items,
            shippingAddress: address,
            couponCode: normalizeCouponCode(couponCode),
            customer: couponCustomer || {}
          })
        });
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload.message || "Não foi possível calcular o frete.");
        }

        if (!cancelled) {
          setShippingQuoteState({
            status: "quoted",
            quote: payload.shippingQuote || null,
            commerce: payload.commerce || null,
            deliveryEstimate: payload.deliveryEstimate || null,
            key: snapshotKey,
            message: ""
          });
        }
      } catch (quoteError) {
        if (!cancelled) {
          setShippingQuoteState({
            status: "error",
            quote: null,
            commerce: null,
            deliveryEstimate: null,
            key: snapshotKey,
            message: quoteError?.message || "Não foi possível calcular o frete."
          });
        }
      }
    }, 550);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loaded, quoteSnapshotKey, quoteAttempt]);

  useEffect(() => {
    if (!loaded || createdOrder || !canSaveRecoveryLead({ items, email, contact })) {
      return undefined;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        setRecoveryState((current) => ({ ...current, status: "saving" }));
        const recovery = await persistCartRecoveryLead({
          status: "active",
          name: customerName,
          email,
          contact,
          address,
          couponCode: orderCouponCode,
          items
        });

        if (!cancelled) {
          setRecoveryState({ status: "saved", lastSavedAt: recovery.updatedAt || "" });
        }
      } catch {
        if (!cancelled) {
          setRecoveryState((current) => ({ ...current, status: "idle" }));
        }
      }
    }, 1200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [loaded, recoverySnapshotKey, createdOrder]);

  // Medicao: add_shipping_info quando uma cotacao valida chega (uma vez por cotacao).
  useEffect(() => {
    if (!shippingInfoKey || shippingInfoTrackedRef.current === shippingInfoKey) return;
    shippingInfoTrackedRef.current = shippingInfoKey;
    trackAddShippingInfo(items, commerce);
  }, [shippingInfoKey]);

  // Medicao: begin_checkout na primeira interacao com o formulario.
  function handleCheckoutFocus() {
    if (beginCheckoutTrackedRef.current || items.length === 0) return;
    beginCheckoutTrackedRef.current = true;
    trackBeginCheckout(items, quoteReady ? commerce : null);
  }

  function updateAddress(key, value) {
    setAddress((current) => ({ ...current, [key]: value }));
  }

  function updatePostalCode(value) {
    const digits = String(value || "").replace(/\D/g, "").slice(0, 8);
    const formatted = digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    const filledFrom = autoFilledPostalCodeRef.current;

    // Outro CEP: rua, bairro, cidade e UF do CEP anterior deixam de valer.
    if (filledFrom && digits !== filledFrom) {
      autoFilledPostalCodeRef.current = "";
      setAddress((current) => ({ ...current, postalCode: formatted, street: "", district: "", city: "", state: "" }));
      return;
    }

    updateAddress("postalCode", formatted);
  }

  function handleApplyCoupon() {
    const code = normalizeCouponCode(couponDraft);
    setCouponDraft(code);
    setCouponCode(code);
  }

  function handleRemoveCoupon() {
    setCouponDraft("");
    setCouponCode("");
  }

  async function markRecoveryLeadConverted(orderId) {
    if (!canSaveRecoveryLead({ items, email, contact })) {
      return;
    }

    try {
      await persistCartRecoveryLead({
        status: "converted",
        orderId,
        name: customerName,
        email,
        contact,
        address,
        couponCode: orderCouponCode,
        items
      });
      window.localStorage.removeItem(recoveryStorageKey);
    } catch {
      // Recuperacao de carrinho nao deve bloquear checkout ou pagamento.
    }
  }

  function focusFirstPendingField() {
    const firstMissing = missingFields[0] || (regionValidationMessage ? "state" : "");
    if (!firstMissing) return;
    const input = document.getElementById(`checkout-${firstMissing}`);
    if (!input) return;
    input.focus({ preventScroll: true });
    input.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    if (!canSubmit) {
      // O botao nao fica mudo: mostra o que falta e leva ao primeiro campo pendente.
      setShowAllErrors(true);
      focusFirstPendingField();
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const fingerprint = await buildCheckoutFingerprint({
        items,
        name: customerName,
        email,
        contact,
        document: documentDigits,
        address,
        couponCode: orderCouponCode
      });
      let pendingCheckout = readPendingCheckout();
      let order = null;
      let reusedOrder = false;

      if (pendingCheckout?.orderId && pendingCheckout.fingerprint === fingerprint) {
        order = await fetchOrderById(pendingCheckout.orderId).catch(() => null);

        if (order) {
          reusedOrder = true;
        } else {
          clearPendingCheckout();
          pendingCheckout = null;
        }
      }

      // Carrinho mudou desde o pedido guardado: o novo pedido substitui o
      // anterior e o servidor cancela o pedido superado.
      const supersededOrderId = pendingCheckout?.orderId && !reusedOrder ? pendingCheckout.orderId : null;

      async function createNewOrder() {
        const orderResponse = await fetch("/api/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            ...buildConfiguratorOrderPayload({
              customer: { name: customerName, email, contact, document: documentDigits },
              shippingAddress: address,
              couponCode: normalizeCouponCode(orderCouponCode),
              items
            }),
            replacesOrderId: supersededOrderId,
            attribution: readOrderAttribution()
          })
        });
        const orderPayload = await orderResponse.json();

        if (!orderResponse.ok) {
          throw new Error(orderPayload.message || "Não foi possível criar o pedido.");
        }

        const newOrder = orderPayload.order;
        savePendingCheckout({ orderId: newOrder.id, fingerprint });
        await markRecoveryLeadConverted(newOrder.id);
        return newOrder;
      }

      if (!order) {
        order = await createNewOrder();
      }

      setCreatedOrder(order);
      rememberLastOrderId(order.id);

      if (order.demo) {
        saveDemoOrder(order);
        clearPendingCheckout();
        clearCart();
        window.location.assign(`/pedido-confirmado?orderId=${order.id}&payment=success&demo=1`);
        return;
      }

      if (order.status === ORDER_STATUS.NEEDS_TECHNICAL_REVIEW) {
        clearPendingCheckout();
        clearCart();
        window.location.assign(`/pedido-confirmado?orderId=${order.id}`);
        return;
      }

      async function requestPreference(orderId) {
        const paymentResponse = await fetch("/api/payments/mercado-pago/preference", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ orderId })
        });
        const paymentPayload = await paymentResponse.json();
        return { ok: paymentResponse.ok, status: paymentResponse.status, payload: paymentPayload };
      }

      let payment = await requestPreference(order.id);

      if (!payment.ok && reusedOrder && payment.status === 404) {
        // O pedido guardado nao esta mais acessivel: descarte a referencia local
        // e refaca a criacao no mesmo envio.
        clearPendingCheckout();
        order = await createNewOrder();
        setCreatedOrder(order);
        rememberLastOrderId(order.id);

        if (order.status === ORDER_STATUS.NEEDS_TECHNICAL_REVIEW) {
          clearPendingCheckout();
          clearCart();
          window.location.assign(`/pedido-confirmado?orderId=${order.id}`);
          return;
        }

        payment = await requestPreference(order.id);
      }

      if (!payment.ok && reusedOrder && payment.status === 409 && order.paymentStatus === PAYMENT_STATUS.APPROVED) {
        clearPendingCheckout();
        clearCart();
        window.location.assign(`/pedido-confirmado?orderId=${order.id}&payment=success`);
        return;
      }

      if (!payment.ok && reusedOrder && payment.status === 409 && order.status === ORDER_STATUS.CANCELLED) {
        clearPendingCheckout();
        order = await createNewOrder();
        setCreatedOrder(order);
        rememberLastOrderId(order.id);

        if (order.status === ORDER_STATUS.NEEDS_TECHNICAL_REVIEW) {
          clearPendingCheckout();
          clearCart();
          window.location.assign(`/pedido-confirmado?orderId=${order.id}`);
          return;
        }

        payment = await requestPreference(order.id);
      }

      if (!payment.ok) {
        throw new Error(
          payment.payload.message ||
            "Pedido criado, mas o pagamento Mercado Pago ainda não foi gerado."
        );
      }

      trackAddPaymentInfo(items, commerce, "mercado_pago");
      window.location.assign(payment.payload.checkoutUrl);
    } catch (caughtError) {
      setError(caughtError.message || "Não foi possível finalizar o pedido.");
    } finally {
      setSubmitting(false);
    }
  }

  const submitLabel = submitting ? "Gerando pedido..." : "Seguir para pagamento";
  const submitHint = buildSubmitHint({
    missingFields,
    regionValidationMessage,
    postalCodeReady: postalCodeDigits.length === 8,
    quoteReady,
    quoteError: shippingQuoteState.status === "error"
  });
  const shippingDays = quoteReady ? deliveryEstimate.shippingDays : null;
  const shippingServiceLabel = quoteReady ? formatShippingService(commerce.shipping) : "";
  const shippingAmountLabel = commerce.shipping.freeShippingApplied || (quoteReady && commerce.shipping.amountBrl === 0)
    ? "Grátis"
    : formatCurrency(commerce.shipping.amountBrl);
  const submitDisabled = !canSubmit || submitting;

  return (
    <form className="checkout-form" onSubmit={handleSubmit} onFocusCapture={handleCheckoutFocus} noValidate>
      <div className="cart-summary__intro">
        <p className="eyebrow">Subtotal dos produtos</p>
        <h2>{formatCurrency(cartTotal)}</h2>
        <p>
          {quoteReady
            ? "Frete calculado. Confira o total no resumo do pedido."
            : "O frete e o total aparecem quando você informa o CEP."}
        </p>
      </div>
      <button
        className="button button-primary button-block checkout-submit--top"
        type="submit"
        disabled={submitting}
        aria-disabled={submitDisabled}
      >
        {submitLabel}
      </button>

      <fieldset className="checkout-section checkout-address">
        <legend>
          <span className="eyebrow">Etapa 1 de 2</span>
          <strong>Endereço de entrega</strong>
        </legend>
        <p className="checkout-section__description">Comece pelo CEP: o endereço é preenchido e o frete é calculado na hora.</p>
        <div className="checkout-postal">
          <TextField
            name="postalCode"
            label="CEP"
            className="checkout-field--postal"
            inputRef={postalCodeInputRef}
            inputMode="numeric"
            autoComplete="shipping postal-code"
            placeholder="00000-000"
            value={address.postalCode}
            error={fieldError("postalCode")}
            onBlur={() => markTouched("postalCode")}
            onChange={(event) => updatePostalCode(event.target.value)}
          />
          <a className="checkout-postal__help" href={correiosPostalCodeSearchUrl} target="_blank" rel="noopener noreferrer">
            Não sei meu CEP
          </a>
        </div>
        <div className="checkout-postal__status" aria-live="polite" aria-atomic="true">
          {postalCodeLookupState.message && (
            <p className={`checkout-note${postalCodeLookupState.status === "not_found" || postalCodeLookupState.status === "error" ? " checkout-note--warning" : ""}`}>
              {postalCodeLookupState.message}
            </p>
          )}
          {quoteReady && !regionValidationMessage && (
            <p className="checkout-shipping-preview">
              <span>Frete{shippingServiceLabel ? ` (${shippingServiceLabel})` : ""}</span>
              <strong>
                {shippingAmountLabel}
                {shippingDays ? ` · até ${formatBusinessDays(shippingDays)}` : ""}
              </strong>
            </p>
          )}
          {quotePending && shippingQuoteState.status === "loading" && (
            <p className="checkout-note">Calculando o frete...</p>
          )}
        </div>
        {shippingQuoteState.status === "error" && !regionValidationMessage && (
          <div className="checkout-quote-error" role="alert">
            <p className="checkout-note checkout-note--warning">{shippingQuoteState.message}</p>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => setQuoteAttempt((current) => current + 1)}
            >
              Calcular de novo
            </button>
          </div>
        )}
        <TextField
          name="street"
          label="Rua ou avenida"
          inputRef={streetInputRef}
          autoComplete="shipping address-line1"
          value={address.street}
          error={fieldError("street")}
          onBlur={() => markTouched("street")}
          onChange={(event) => updateAddress("street", event.target.value)}
        />
        <div className="checkout-address__row checkout-address__row--number">
          <TextField
            name="number"
            label="Número"
            inputRef={numberInputRef}
            autoComplete="shipping address-line2"
            value={address.number}
            error={fieldError("number")}
            onBlur={() => markTouched("number")}
            onChange={(event) => updateAddress("number", event.target.value)}
          />
          <TextField
            name="complement"
            label="Complemento"
            required={false}
            autoComplete="shipping address-line3"
            placeholder="Apto, bloco, fundos"
            value={address.complement}
            onChange={(event) => updateAddress("complement", event.target.value)}
          />
        </div>
        <TextField
          name="district"
          label="Bairro"
          autoComplete="shipping address-level3"
          value={address.district}
          error={fieldError("district")}
          onBlur={() => markTouched("district")}
          onChange={(event) => updateAddress("district", event.target.value)}
        />
        <div className="checkout-address__row checkout-address__row--city">
          <TextField
            name="city"
            label="Cidade"
            autoComplete="shipping address-level2"
            value={address.city}
            error={fieldError("city")}
            onBlur={() => markTouched("city")}
            onChange={(event) => updateAddress("city", event.target.value)}
          />
          <TextField
            name="state"
            label="UF"
            maxLength={2}
            autoComplete="shipping address-level1"
            autoCapitalize="characters"
            value={address.state}
            error={fieldError("state") || regionValidationMessage}
            onBlur={() => markTouched("state")}
            onChange={(event) => updateAddress("state", event.target.value.replace(/[^a-z]/gi, "").toUpperCase())}
          />
        </div>
      </fieldset>

      <fieldset className="checkout-section checkout-section--customer">
        <legend>
          <span className="eyebrow">Etapa 2 de 2</span>
          <strong>Seus dados</strong>
        </legend>
        <p className="checkout-section__description">Para identificar o pedido e falar com você sobre a entrega.</p>
        <div className="checkout-contact-grid">
          <TextField
            name="name"
            label="Nome"
            autoComplete="given-name"
            value={name}
            error={fieldError("name")}
            onBlur={() => markTouched("name")}
            onChange={(event) => setName(event.target.value)}
          />
          <TextField
            name="lastName"
            label="Sobrenome"
            autoComplete="family-name"
            value={lastName}
            error={fieldError("lastName")}
            onBlur={() => markTouched("lastName")}
            onChange={(event) => setLastName(event.target.value)}
          />
          <TextField
            name="email"
            label="E-mail"
            className="checkout-field--wide"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="seuemail@exemplo.com"
            value={email}
            error={fieldError("email")}
            onBlur={() => markTouched("email")}
            onChange={(event) => setEmail(event.target.value)}
          />
          <TextField
            name="contact"
            label="WhatsApp"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            placeholder="(00) 00000-0000"
            value={contact}
            error={fieldError("contact")}
            onBlur={() => markTouched("contact")}
            onChange={(event) => setContact(formatBrPhone(event.target.value))}
          />
          <TextField
            name="document"
            label="CPF ou CNPJ"
            inputMode="numeric"
            maxLength={32}
            placeholder="Só para a nota fiscal"
            value={documentNumber}
            error={fieldError("document")}
            onBlur={() => markTouched("document")}
            onChange={(event) => setDocumentNumber(formatBrTaxDocument(event.target.value))}
          />
        </div>
        <div className="checkout-account-disclosure">
          <strong>Acompanhe o pedido na sua conta</strong>
          <p>
            Com o pedido, criamos sua conta para você acompanhar produção e entrega. Para entrar,
            use o e-mail da compra e o código que enviamos para ele. O CPF ou CNPJ serve só para
            a nota fiscal.
          </p>
        </div>
      </fieldset>

      <section className="checkout-section checkout-review" aria-labelledby="checkout-review-title">
        <h3 id="checkout-review-title" className="checkout-review__title">Resumo do pedido</h3>
        <div className="checkout-coupon">
          <label htmlFor="checkout-coupon">
            Cupom de desconto <small className="field-optional">(opcional)</small>
          </label>
          <div className="checkout-coupon__row">
            <input
              id="checkout-coupon"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={couponDraft}
              placeholder="Digite o cupom"
              aria-invalid={couponRejected && couponDraft === couponCode}
              aria-describedby="checkout-coupon-status"
              onChange={(event) => setCouponDraft(normalizeCouponCode(event.target.value))}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (couponDraft) handleApplyCoupon();
                }
              }}
            />
            <button
              type="button"
              className="button button-secondary"
              disabled={!couponDraft || couponDraft === couponCode}
              onClick={handleApplyCoupon}
            >
              Aplicar
            </button>
          </div>
          <div id="checkout-coupon-status" className="checkout-coupon__status" aria-live="polite">
            {couponCode && (
              <>
                <p className={`checkout-note${couponAccepted ? " checkout-note--success" : couponRejected ? " checkout-note--warning" : ""}`}>
                  {couponAccepted
                    ? `Cupom ${couponCode} aplicado${commerce.discount.amountBrl > 0 ? `: -${formatCurrency(commerce.discount.amountBrl)}` : commerce.discount.type === "free_shipping" ? ": frete grátis" : ""}.`
                    : couponRejected
                      ? `${commerce.discount.message || "Este cupom não pode ser aplicado a este pedido."} Você pode pagar sem ele.`
                      : postalCodeDigits.length < 8
                        ? `O cupom ${couponCode} é conferido assim que você informar o CEP.`
                        : `Conferindo o cupom ${couponCode}...`}
                </p>
                {couponRejected && !couponCustomer?.document && (
                  <p className="checkout-note">Alguns cupons dependem do CPF ou CNPJ: preencha seus dados e conferimos de novo.</p>
                )}
                <button type="button" className="checkout-coupon__remove" onClick={handleRemoveCoupon}>
                  Remover cupom
                </button>
              </>
            )}
          </div>
        </div>
        <dl className="checkout-totals" aria-label="Valores do pedido">
          <div>
            <dt>Produtos</dt>
            <dd>{formatCurrency(commerce.itemsSubtotalBrl)}</dd>
          </div>
          {commerce.discount.applied && commerce.discount.amountBrl > 0 && (
            <div className="checkout-totals__discount">
              <dt>Desconto</dt>
              <dd>-{formatCurrency(commerce.discount.amountBrl)}</dd>
            </div>
          )}
          <div>
            <dt>Frete</dt>
            <dd>
              {quoteReady ? (
                <>
                  {shippingAmountLabel}
                  {shippingDays ? <small>até {formatBusinessDays(shippingDays)}</small> : null}
                </>
              ) : shippingQuoteState.status === "loading" || quotePending
                ? "Calculando..."
                : "Informe o CEP"}
            </dd>
          </div>
          {quoteReady && (
            <div className="checkout-totals__total">
              <dt>Total</dt>
              <dd>{formatCurrency(commerce.totalBrl)}</dd>
            </div>
          )}
        </dl>
        <dl className="checkout-totals checkout-totals--deadline" aria-label="Prazo estimado" aria-live="polite">
          <div>
            <dt>Produção</dt>
            <dd>até {formatBusinessDays(deliveryEstimate.productionDays)}</dd>
          </div>
          {deliveryEstimate.totalDays && (
            <div className="checkout-totals__total">
              <dt>Entrega estimada</dt>
              <dd>até {formatBusinessDays(deliveryEstimate.totalDays)}</dd>
            </div>
          )}
        </dl>
        <p className="checkout-note">
          Prazos em dias úteis, contados a partir da confirmação do pagamento.
        </p>
        <p className="checkout-payment-note">
          Pagamento seguro pelo Mercado Pago: Pix, cartão ou boleto. A produção começa assim que o
          pagamento é confirmado.
        </p>
        {createdOrder && (
          <div className="success-box" role="status">
            <strong>Pedido criado</strong>
            <span>{createdOrder.orderNumber}</span>
            <Link href={`/pedido-confirmado?orderId=${createdOrder.id}`}>Ver status do pedido</Link>
          </div>
        )}
        {error && (
          <div className="issue-box" role="alert">
            <strong>Não foi possível finalizar</strong>
            <span>{error}</span>
          </div>
        )}
        {submitHint && !submitting && (
          <p id="checkout-submit-hint" className="checkout-submit-hint" aria-live="polite">
            {submitHint}
          </p>
        )}
        <button
          className="button button-primary button-block checkout-submit"
          type="submit"
          disabled={submitting}
          aria-disabled={submitDisabled}
          aria-describedby={submitHint ? "checkout-submit-hint" : undefined}
        >
          {submitLabel}
        </button>
      </section>
    </form>
  );
}

function TextField({ name, label, required = true, error = "", className = "", inputRef, ...inputProps }) {
  const errorId = `checkout-${name}-error`;

  return (
    <label className={`field${className ? ` ${className}` : ""}`}>
      <span>
        {label} {required ? <RequiredMark /> : <small className="field-optional">(opcional)</small>}
      </span>
      <input
        id={`checkout-${name}`}
        name={name}
        ref={inputRef}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        {...inputProps}
      />
      {error && (
        <small id={errorId} className="field-validation">
          {error}
        </small>
      )}
    </label>
  );
}

function buildSubmitHint({ missingFields, regionValidationMessage, postalCodeReady, quoteReady, quoteError }) {
  if (missingFields.length) {
    const labels = missingFields.map((key) => checkoutFieldLabels[key]);
    const list = labels.length > 1
      ? `${labels.slice(0, -1).join(", ")} e ${labels.at(-1)}`
      : labels[0];
    return `Para seguir, falta preencher: ${list}.`;
  }

  if (regionValidationMessage) return "Confira o CEP e a UF do endereço de entrega.";
  if (postalCodeReady && quoteError) return "Não conseguimos calcular o frete. Toque em \"Calcular de novo\" no endereço.";
  if (postalCodeReady && !quoteReady) return "Calculando o frete...";
  return "";
}

function formatShippingService(shipping = {}) {
  const parts = [shipping.companyName, shipping.serviceName]
    .map((part) => String(part || "").trim())
    .filter(Boolean);
  const unique = parts.filter((part, index) => parts.findIndex((other) => other.toLowerCase() === part.toLowerCase()) === index);
  return unique.join(" ").replace(/^Frete( a calcular)?$/i, "");
}

// (11) 98765-4321 ou (11) 3456-7890; aceita colar com +55.
function formatBrPhone(value) {
  let digits = String(value || "").replace(/\D/g, "");
  if (digits.length > 11 && digits.startsWith("55")) digits = digits.slice(2);
  digits = digits.slice(0, 11);

  // So fecha o parentese a partir do 3o digito: apagar "(11) " nao fica preso no espaco.
  if (digits.length <= 2) return digits ? `(${digits}` : "";
  const area = digits.slice(0, 2);
  const rest = digits.slice(2);
  if (rest.length <= 4) return `(${area}) ${rest}`;
  const splitAt = rest.length === 9 ? 5 : 4;
  return `(${area}) ${rest.slice(0, splitAt)}-${rest.slice(splitAt)}`;
}

function prefersReducedMotion() {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function estimateCartProductionDays(items) {
  return calculateProductionLeadTime(items.map((item) => leadTimeLineForFormat(
    getFormat(getCategoryBySlug(item.categorySlug), item.formatSlug),
    item.quantity,
    item.priceBreakdown?.printMinutes
  ))).days;
}

function RequiredMark() {
  return <small className="required-mark" aria-hidden="true">*</small>;
}

function canSaveRecoveryLead({ items, email, contact }) {
  return items.length > 0 && isValidEmail(email) && String(contact || "").replace(/\D/g, "").length >= 8;
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

async function persistCartRecoveryLead({ status, orderId, name, email, contact, address, couponCode, items }) {
  const savedRecovery = readSavedRecoveryLead();
  const response = await fetch("/api/cart-recovery", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      recoveryId: savedRecovery?.id,
      recoveryToken: savedRecovery?.token,
      status,
      orderId,
      source: "checkout",
      customer: { name, email, contact },
      shippingAddress: address,
      couponCode: normalizeCouponCode(couponCode),
      items
    })
  });
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Não foi possível salvar o carrinho.");
  }

  if (payload.recovery?.id && payload.recovery?.token) {
    window.localStorage.setItem(
      recoveryStorageKey,
      JSON.stringify({ id: payload.recovery.id, token: payload.recovery.token })
    );
  }

  return payload.recovery;
}

async function buildCheckoutFingerprint({ items, name, email, contact, document: documentDigits, address, couponCode }) {
  const snapshot = JSON.stringify({
    items: items.map((item) => ({
      id: item.id,
      sku: item.sku,
      values: item.values,
      color: item.color,
      finish: item.finish,
      quantity: item.quantity
    })),
    name: String(name || "").trim(),
    email: String(email || "").trim().toLowerCase(),
    contact: String(contact || "").trim(),
    document: String(documentDigits || ""),
    address,
    couponCode: normalizeCouponCode(couponCode)
  });

  if (!window.crypto?.subtle || typeof TextEncoder === "undefined") {
    // Sem Web Crypto nao persistimos o pedido pendente: e preferivel recriar o
    // pedido a manter CPF, endereco e contato em armazenamento do navegador.
    return "";
  }

  try {
    const digest = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(snapshot));
    return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    return "";
  }
}

async function fetchOrderById(orderId) {
  const response = await fetch(`/api/orders/${orderId}`);
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || "Pedido não encontrado.");
  }

  return payload.order;
}

// Vive em localStorage (não sessionStorage) para sobreviver ao retorno do
// Mercado Pago em outra aba/janela. A API continua sendo a fonte de verdade
// para decidir se a preferencia e o pedido ainda podem ser reutilizados.
function readPendingCheckout() {
  try {
    const saved = window.localStorage.getItem(pendingCheckoutStorageKey);
    const pending = saved ? JSON.parse(saved) : null;

    // Remove o formato anterior, que persistia um objeto de pedido completo
    // (incluindo dados pessoais) junto ao identificador.
    if (pending?.order) {
      window.localStorage.removeItem(pendingCheckoutStorageKey);
      return null;
    }

    if (pending?.orderId && pending?.fingerprint) {
      return pending;
    }

    if (pending) {
      window.localStorage.removeItem(pendingCheckoutStorageKey);
    }

    return null;
  } catch {
    return null;
  }
}

function savePendingCheckout(pending) {
  try {
    window.localStorage.setItem(pendingCheckoutStorageKey, JSON.stringify(pending));
  } catch {
    // Storage indisponível não deve bloquear o checkout.
  }
}

function rememberLastOrderId(orderId) {
  try {
    window.sessionStorage.setItem(lastOrderStorageKey, orderId);
  } catch {
    // Storage indisponivel nao deve bloquear o checkout.
  }
}

function clearPendingCheckout() {
  try {
    window.localStorage.removeItem(pendingCheckoutStorageKey);
    // Chave usada antes da migração para localStorage.
    window.sessionStorage.removeItem(pendingCheckoutStorageKey);
  } catch {
    // Storage indisponível não deve bloquear o checkout.
  }
}

function readSavedRecoveryLead() {
  try {
    const saved = window.localStorage.getItem(recoveryStorageKey);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

// Origem da visita para o pedido: campanha sempre; cliques de anuncio e client_id do GA4
// apenas com as categorias aceitas agora (lib/campaign-attribution.js).
function readOrderAttribution() {
  try {
    const consent = readCookieConsent(window.localStorage);
    return buildOrderAttributionPayload({
      storage: window.localStorage,
      cookie: document.cookie,
      consent: { analytics: consent?.analytics === true, marketing: consent?.marketing === true }
    });
  } catch {
    return null;
  }
}
