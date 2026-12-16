"use client";

import Image from "next/image";
import { InstallationVideo } from "./product-image-carousel";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from "react";

import { ParametricDrawing } from "@/components/parametric-drawing";
import { useCart } from "@/components/cart-provider";
import { colorMap } from "@/lib/brand-colors";
import { formatCurrency } from "@/lib/format";
import { formatBusinessDays } from "@/lib/production-lead-time";
import {
  MEASUREMENT_SYSTEMS,
  formatMeasurement,
  formatMeasurementValue,
  getCanonicalMeasurementRange,
  getDisplayRange,
  getParameterMeasurementSystem,
  measurementSystemReducer,
  parseMeasurementInput,
  snapMeasurementValue,
  stepMeasurementValue,
  toDisplayMeasurement
} from "@/lib/measurement-units";
import { getConfiguratorVisuals } from "@/lib/product-visuals";
import { clampCartQuantity, MAX_CART_ITEM_QUANTITY } from "@/lib/client-cart";
import { calculateClientPricePreview } from "@/lib/client-pricing-preview";
import { trackAddToCart, trackShareConfiguration, trackViewItem } from "@/lib/analytics";
import { copyTextToClipboard } from "@/lib/clipboard";
import { buildConfiguratorViewItem, prefillColor, withPrefill } from "@/lib/configurator-view-item";
import { buildConfigurationSharePath, buildConfigurationShareText } from "@/lib/configurator-share";
import {
  buildConfigurationSku,
  calculateLeadTime,
  getFormat,
  productCategories,
  validateConfiguration
} from "@/lib/client-configurator-data";

// Tempo sem digitar ate a medida valer (preco e desenho atualizam sem precisar de Enter, que o
// teclado numerico do iPhone nao tem). Erros esperam um pouco mais: "2" a caminho de "25" nao
// deve piscar "fora da faixa".
const COMMIT_DELAY_MS = 450;
const ERROR_DELAY_MS = 1100;

// Rotulos curtos do seletor de formato (glossario de produto). O `name` do formato segue
// sendo o nome operacional gravado no pedido.
const FORMAT_SELECTOR_LABELS = {
  "ponteira-interna-tubo": {
    redondo: "Tubo redondo",
    quadrado: "Metalon / tubo quadrado",
    oblongo: "Tubo oblongo"
  },
  "sapata-base-lisa": {
    redonda: "Redonda",
    quadrada: "Quadrada ou retangular"
  },
  "sapata-com-parafuso": {
    redonda: "Redonda",
    quadrada: "Quadrada ou retangular"
  },
  "sapata-u": {
    u: "Tubo redondo",
    quadrada: "Tubo quadrado ou retangular"
  }
};

export function ProductConfigurator({ category, initialFormatSlug, initialValues, initialColor, initialQuantity }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const firstFormat = getFormat(category, initialFormatSlug) || category.formats[0];
  const [formatSlug, setFormatSlug] = useState(firstFormat.slug);
  const format = getFormat(category, formatSlug) || category.formats[0];
  // Medidas e cor vindas da URL (validadas no servidor por parsePrefillValues e
  // parsePrefillOptions). Valem so para o formato inicial e sao descartadas quando o cliente
  // troca de formato.
  const prefillRef = useRef({
    formatSlug: firstFormat.slug,
    values: initialValues || {},
    color: initialColor || null
  });
  const [values, setValues] = useState(() => withPrefill(format, prefillRef.current));
  const [activeKey, setActiveKey] = useState(format.parameters[0]?.key || "");
  const [color, setColor] = useState(() => prefillColor(category, format, prefillRef.current));
  const [finish, setFinish] = useState(category.finishes[0] || "não se aplica");
  const [quantity, setQuantity] = useState(initialQuantity || 1);
  const [quantityDraft, setQuantityDraft] = useState(String(initialQuantity || 1));
  const [added, setAdded] = useState(false);
  // Erro visivel em cada campo de medida (texto digitado fora da faixa ou invalido).
  const [inputErrors, setInputErrors] = useState({});
  // Rascunho de cada campo ainda nao confirmado: lido de forma sincrona no clique de compra,
  // para que um valor digitado e nao confirmado nunca seja ignorado nem trocado pelo anterior.
  const draftsRef = useRef({});
  const [previewMode, setPreviewMode] = useState("drawing");
  const [activeVisualIndex, setActiveVisualIndex] = useState(0);
  // No mobile, enquanto um campo de texto esta em edicao (teclado aberto), o desenho compacto
  // some e a barra de compra se recolhe para nao cobrir o campo.
  const [isTyping, setIsTyping] = useState(false);
  const [measurementSystem, setMeasurementSystem] = useReducer(
    measurementSystemReducer,
    searchParams.get("unidade") === "pol" ? MEASUREMENT_SYSTEMS.IMPERIAL : MEASUREMENT_SYSTEMS.METRIC
  );
  const fieldsRef = useRef({});
  const previewRef = useRef(null);
  const parameterPanelRef = useRef(null);
  const showCompactDrawing = useCompactDrawingVisibility(previewRef, parameterPanelRef);
  const { addItem } = useCart();

  useEffect(() => {
    const nextFormat = getFormat(category, formatSlug) || category.formats[0];
    setValues(withPrefill(nextFormat, prefillRef.current));
    setActiveKey(nextFormat.parameters[0]?.key || "");
    setColor(prefillColor(category, nextFormat, prefillRef.current));
    setFinish(category.finishes[0] || "não se aplica");
    setAdded(false);
    setInputErrors({});
    draftsRef.current = {};
    // So o slug: o objeto da categoria pode ser recriado pelo servidor sem que nada mude, e
    // recarregar aqui apagaria o que o cliente digitou (e deixaria o campo dizendo uma coisa e
    // o carrinho recebendo outra).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category.slug, formatSlug]);

  useEffect(() => {
    const viewedFormat = getFormat(category, formatSlug) || category.formats[0];
    // Mesmas medidas que o configurador abre (o prefill da URL so vale no formato inicial;
    // ao trocar de formato prefillRef ja foi zerado): preco e SKU do evento sao os que a
    // pessoa ve, iguais aos da pagina de medida e do feed do Merchant Center.
    trackViewItem(buildConfiguratorViewItem(category, viewedFormat, prefillRef.current));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category.slug, formatSlug]);

  const issues = useMemo(() => validateConfiguration(format, values), [format, values]);
  const priceBreakdown = useMemo(
    () => calculateClientPricePreview(format, values, quantity),
    [format, values, quantity]
  );
  const pricingAvailable = priceBreakdown.pricingAvailable !== false;
  const visibleParameters = format.parameters.filter((parameter) => {
    return parameter.type !== "boolean" && (!parameter.dependsOn || values[parameter.dependsOn]);
  });
  const fieldErrors = visibleParameters
    .filter((parameter) => inputErrors[parameter.key])
    .map((parameter) => ({ key: parameter.key, label: parameter.label, message: inputErrors[parameter.key] }));
  // O que impede a compra agora, para o botao dizer o que corrigir e levar ate o campo.
  const problem = fieldErrors[0]
    ? { key: fieldErrors[0].key, detail: `Corrija: ${fieldErrors[0].label}` }
    : issues[0]
      ? { key: visibleParameters[0]?.key, detail: issues[0] }
      : null;
  const validForCart = !problem && pricingAvailable;
  const unitPrice = priceBreakdown.unitPriceBrl;
  const totalPrice = priceBreakdown.totalPriceBrl;
  const leadTime = useMemo(
    () => calculateLeadTime(format, quantity, priceBreakdown.printMinutes),
    [format, quantity, priceBreakdown.printMinutes]
  );
  const headingDescription = getConfiguratorDescription(category);
  const hasColorChoices = category.colors.length > 1;
  const hasFinishChoices = category.finishes.length > 0;
  const relatedCategories = useMemo(
    () => productCategories.filter((item) => item.slug !== category.slug).slice(0, 3),
    [category.slug]
  );
  const visualImages = useMemo(
    () => getConfiguratorVisuals(category.slug, format.slug, values),
    [category.slug, format.slug, values]
  );

  useEffect(() => {
    setActiveVisualIndex(0);
  }, [category.slug, format.slug, values.pescoco]);

  useEffect(() => {
    if (previewMode === "image" && visualImages.length === 0) {
      setPreviewMode("drawing");
    }

    setActiveVisualIndex((current) => Math.min(current, Math.max(visualImages.length - 1, 0)));
  }, [previewMode, visualImages.length]);

  function handleFormatChange(nextSlug) {
    // Tocar no formato ja escolhido nao recarrega nada (antes refazia a pagina e apagava a
    // validacao do campo em edicao).
    if (nextSlug === format.slug) {
      return;
    }

    prefillRef.current = null;
    setFormatSlug(nextSlug);
    // Atualiza a URL sem nova requisicao ao servidor. Mantem utm_* e cliques de anuncio:
    // trocar o formato nao pode apagar a origem da visita antes do aceite de cookies.
    const params = new URLSearchParams(window.location.search);
    params.set("formato", nextSlug);
    // As medidas pre-preenchidas (e a cor/quantidade de um link compartilhado) eram do
    // formato anterior.
    for (const parameter of format.parameters) {
      params.delete(parameter.key);
    }
    params.delete("cor");
    params.delete("quantidade");
    window.history.replaceState(null, "", `/configurar/${category.slug}?${params.toString()}`);
  }

  function handleValueChange(key, value) {
    setValues((current) => ({
      ...current,
      [key]: value
    }));

    if (value === false) {
      const hiddenKeys = new Set(
        format.parameters
          .filter((parameter) => parameter.dependsOn === key)
          .map((parameter) => parameter.key)
      );
      setInputErrors((current) => Object.fromEntries(
        Object.entries(current).filter(([parameterKey]) => !hiddenKeys.has(parameterKey))
      ));
      for (const hiddenKey of hiddenKeys) {
        delete draftsRef.current[hiddenKey];
      }
    }

    setActiveKey(key);
    setAdded(false);
  }

  const handleDraftChange = useCallback((key, draft) => {
    if (draft) {
      draftsRef.current[key] = draft;
    } else {
      delete draftsRef.current[key];
    }
  }, []);

  const handleInputErrorChange = useCallback((key, message) => {
    setInputErrors((current) => {
      if ((current[key] || "") === (message || "")) {
        return current;
      }

      const next = { ...current };
      if (message) {
        next[key] = message;
      } else {
        delete next[key];
      }

      return next;
    });
  }, []);

  function handleSelectParameter(key) {
    setActiveKey(key);
    fieldsRef.current[key]?.focus();
  }

  function focusField(key) {
    const field = fieldsRef.current[key];

    if (!field) {
      return;
    }

    setActiveKey(key);
    field.focus({ preventScroll: true });
    field.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  function handleQuantityDraft(rawValue) {
    const digits = String(rawValue).replace(/\D/g, "").slice(0, 4);
    setQuantityDraft(digits);

    if (digits) {
      setQuantity(clampCartQuantity(digits));
    }
  }

  function commitQuantityDraft() {
    const nextQuantity = quantityDraft ? clampCartQuantity(quantityDraft) : quantity;
    setQuantity(nextQuantity);
    setQuantityDraft(String(nextQuantity));
    return nextQuantity;
  }

  function stepQuantity(offset) {
    const nextQuantity = clampCartQuantity(Number(quantity) + offset);
    setQuantity(nextQuantity);
    setQuantityDraft(String(nextQuantity));
  }

  // Medidas que valem agora, incluindo o que esta digitado e ainda nao confirmado. Devolve
  // null (e leva ate o campo) quando alguma medida precisa de correcao.
  function collectFinalValues() {
    // Campo ainda em edicao (comum no iPhone, sem Enter): sair dele confirma ou mostra o erro
    // antes de qualquer decisao. O resultado chega pelo draftsRef de forma sincrona.
    const activeElement = typeof document === "undefined" ? null : document.activeElement;
    if (isTextEntry(activeElement) && activeElement.closest(".configurator-shell")) {
      activeElement.blur();
    }

    const finalValues = { ...values };
    let firstInvalidKey = "";

    for (const parameter of format.parameters) {
      if (parameter.type === "boolean" || (parameter.dependsOn && !finalValues[parameter.dependsOn])) {
        continue;
      }

      const draft = draftsRef.current[parameter.key];
      if (draft?.error || (!draft && inputErrors[parameter.key])) {
        firstInvalidKey ||= parameter.key;
      } else if (draft?.value) {
        finalValues[parameter.key] = draft.value;
      }
    }

    if (firstInvalidKey) {
      focusField(firstInvalidKey);
      return null;
    }

    const finalIssues = validateConfiguration(format, finalValues);
    if (finalIssues.length > 0) {
      focusField(visibleParameters[0]?.key);
      return null;
    }

    return finalValues;
  }

  function handleAddToCart() {
    const finalValues = collectFinalValues();
    if (!finalValues) {
      return;
    }

    const finalQuantity = commitQuantityDraft();
    const finalPrice = calculateClientPricePreview(format, finalValues, finalQuantity);
    if (finalPrice.pricingAvailable === false) {
      return;
    }

    const finalSku = buildConfigurationSku(format, finalValues, { color });
    addItem({
      categorySlug: category.slug,
      categoryName: category.name,
      formatSlug: format.slug,
      formatName: format.name,
      sku: finalSku,
      values: finalValues,
      // Contrato com o carrinho: as medidas seguem em mm; a unidade so muda a apresentacao.
      measurementUnit: measurementSystem === MEASUREMENT_SYSTEMS.IMPERIAL ? "in" : "mm",
      color,
      finish,
      quantity: finalQuantity,
      unitPriceBrl: finalPrice.unitPriceBrl,
      priceBrl: finalPrice.totalPriceBrl,
      priceBreakdown: finalPrice,
      leadTimeDays: calculateLeadTime(format, finalQuantity, finalPrice.printMinutes),
      status: "valid"
    });
    trackAddToCart({
      categorySlug: category.slug,
      categoryName: category.name,
      formatSlug: format.slug,
      formatName: format.name,
      sku: finalSku,
      quantity: finalQuantity,
      unitPriceBrl: finalPrice.unitPriceBrl
    });
    setAdded(true);
    router.push("/carrinho");
  }

  // "Copiar configuracao": texto curto com as medidas e um link que reabre tudo igual.
  async function handleCopyConfiguration() {
    const finalValues = collectFinalValues();
    if (!finalValues) {
      return "invalid";
    }

    const finalQuantity = commitQuantityDraft();
    const path = buildConfigurationSharePath({
      categorySlug: category.slug,
      format,
      values: finalValues,
      color,
      defaultColor: category.colors[0],
      quantity: finalQuantity
    });
    const text = buildConfigurationShareText({
      productName: getSummaryProductName(format),
      categorySlug: category.slug,
      format,
      values: finalValues,
      measurementUnit: measurementSystem === MEASUREMENT_SYSTEMS.IMPERIAL ? "in" : "mm",
      color,
      quantity: finalQuantity,
      url: `${window.location.origin}${path}`
    });

    const copied = await copyTextToClipboard(text);
    if (copied) {
      trackShareConfiguration({ categorySlug: category.slug, formatSlug: format.slug });
    }
    return copied ? "copied" : "failed";
  }

  function handlePrimaryAction() {
    if (problem) {
      focusField(problem.key);
      return;
    }

    handleAddToCart();
  }

  function handleFocusCapture(event) {
    if (isTextEntry(event.target)) {
      setIsTyping(true);
    }
  }

  function handleBlurCapture(event) {
    if (isTextEntry(event.target) && !isTextEntry(event.relatedTarget)) {
      setIsTyping(false);
    }
  }

  return (
    <section
      className={`configurator-shell${isTyping ? " is-typing" : ""}`}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
    >
      <div className="configurator-heading">
        <div>
          <h1>{category.heading || category.publicName || category.name}</h1>
          <p className="lead">{headingDescription}</p>
          {/* Mobile: preco logo abaixo do titulo, atualizado a cada medida (padrao de pagina de produto). */}
          <p className="configurator-price-line">
            {pricingAvailable ? (
              <>
                <strong>{formatCurrency(unitPrice)}</strong>
                <span className="configurator-price-line__unit"> por unidade</span>
                <span className="configurator-price-line__note">
                  Produção em até {formatBusinessDays(leadTime)} · frete calculado no carrinho
                </span>
              </>
            ) : (
              <span className="configurator-price-line__note">Preço sob consulta para estas medidas</span>
            )}
          </p>
          {format.familySlug && format.status !== "draft" && (
            <Link className="configurator-family-link" href={`/familias/${format.familySlug}`}>
              Como medir e dúvidas frequentes
              <span className="visually-hidden"> sobre {getSummaryProductName(format)}</span>
            </Link>
          )}
        </div>
        <Link className="button button-secondary configurator-back-link" href="/catalogo">
          Voltar ao catálogo
        </Link>
      </div>

      <div className="configurator-grid">
        <div className="configurator-main">
          {category.formats.length > 1 && (
            <FormatSelector
              category={category}
              selectedSlug={format.slug}
              onChange={handleFormatChange}
            />
          )}
          <div className="configurator-workbench">
            <ConfiguratorFields
              format={format}
              values={values}
              issues={issues}
              fieldErrors={fieldErrors}
              activeKey={activeKey}
              fieldsRef={fieldsRef}
              panelRef={parameterPanelRef}
              measurementSystem={measurementSystem}
              onMeasurementSystemChange={setMeasurementSystem}
              onChange={handleValueChange}
              onDraftChange={handleDraftChange}
              onInputErrorChange={handleInputErrorChange}
              onFocus={setActiveKey}
            />
            <ParametricPreview
              panelRef={previewRef}
              format={format}
              values={values}
              activeKey={activeKey}
              visualImages={visualImages}
              previewMode={previewMode}
              activeVisualIndex={activeVisualIndex}
              measurementSystem={measurementSystem}
              onPreviewModeChange={setPreviewMode}
              onActiveVisualChange={setActiveVisualIndex}
              onSelectParameter={handleSelectParameter}
            />
          </div>
          {/* Mobile: desenho reduzido fixo no topo enquanto a pessoa percorre as medidas. Fica
              depois do desenho principal no DOM para que os marcadores do SVG venham dele. */}
          <div
            className={`compact-drawing${showCompactDrawing && !isTyping ? " is-visible" : ""}`}
            aria-hidden="true"
          >
            <ParametricDrawing
              format={format}
              values={values}
              activeKey={activeKey}
              measurementSystem={measurementSystem}
              onSelectParameter={handleSelectParameter}
              variant="compact"
            />
          </div>
        </div>

        <div className="configurator-order-slot">
          <aside className="configurator-side">
            <div className={`option-panel${!hasColorChoices && !hasFinishChoices ? " option-panel--compact" : ""}`}>
            <h2 className="eyebrow configurator-section-title">
              {hasColorChoices ? "Cor e quantidade" : hasFinishChoices ? "Acabamento e quantidade" : "Quantidade"}
            </h2>
            {hasColorChoices ? (
              <ColorSelector colors={category.colors} value={color} onChange={setColor} />
            ) : (
              <div className="field option-static">
                <span>Cor</span>
                <strong>{color}</strong>
              </div>
            )}
            {hasFinishChoices && (
              <label className="field">
                <span>Acabamento</span>
                <select value={finish} onChange={(event) => setFinish(event.target.value)}>
                  {category.finishes.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <QuantityField
              quantity={quantity}
              draft={quantityDraft}
              onDraftChange={handleQuantityDraft}
              onCommit={commitQuantityDraft}
              onStep={stepQuantity}
            />
            <ShareConfigurationButton onCopy={handleCopyConfiguration} />
            </div>

            <ConfigurationSummary
              format={{ ...format, name: getSummaryProductName(format) }}
              unitPrice={unitPrice}
              totalPrice={totalPrice}
              priceBreakdown={priceBreakdown}
              leadTime={leadTime}
              problem={problem}
              hasIssues={issues.length > 0}
              added={added}
              onPrimaryAction={handlePrimaryAction}
            />
          </aside>
        </div>
      </div>

      <MobileBuyBar
        quantity={quantity}
        unitPrice={unitPrice}
        totalPrice={totalPrice}
        pricingAvailable={pricingAvailable}
        hasIssues={issues.length > 0}
        problem={problem}
        onPrimaryAction={handlePrimaryAction}
      />

      {relatedCategories.length > 0 && (
        <RelatedProducts categories={relatedCategories} />
      )}
    </section>
  );
}

function isTextEntry(element) {
  return Boolean(element?.matches?.("input:not([type='checkbox']):not([type='radio']), select, textarea"));
}

function prefersReducedMotion() {
  return typeof window !== "undefined"
    && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

// O desenho compacto aparece quando o desenho principal ja saiu da tela e ainda ha campos de
// medida visiveis abaixo dele. Fica position: fixed (fora do fluxo), entao mostrar ou esconder
// nao desloca a pagina embaixo do dedo da pessoa.
function useCompactDrawingVisibility(previewRef, parameterPanelRef) {
  const [previewHidden, setPreviewHidden] = useState(false);
  const [fieldsInView, setFieldsInView] = useState(false);

  useEffect(() => {
    const preview = previewRef.current;
    const panel = parameterPanelRef.current;

    if (!preview || !panel || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const previewObserver = new IntersectionObserver(
      ([entry]) => setPreviewHidden(entry.intersectionRatio < 0.3),
      { rootMargin: "-60px 0px 0px 0px", threshold: [0, 0.3, 0.6, 1] }
    );
    // Topo descontado: cabecalho + o proprio desenho compacto; base: barra de compra.
    const panelObserver = new IntersectionObserver(
      ([entry]) => setFieldsInView(entry.isIntersecting),
      { rootMargin: "-220px 0px -90px 0px", threshold: 0 }
    );

    previewObserver.observe(preview);
    panelObserver.observe(panel);

    return () => {
      previewObserver.disconnect();
      panelObserver.disconnect();
    };
  }, [previewRef, parameterPanelRef]);

  return previewHidden && fieldsInView;
}

function QuantityField({ quantity, draft, onDraftChange, onCommit, onStep }) {
  const inputId = useId();
  const atMax = quantity >= MAX_CART_ITEM_QUANTITY;

  return (
    <div className="field quantity-field">
      <label htmlFor={inputId}>Quantidade</label>
      <div className="quantity-stepper" role="group" aria-label="Quantidade">
        <button
          type="button"
          className="quantity-stepper__button"
          aria-label="Diminuir quantidade"
          disabled={quantity <= 1}
          onClick={() => onStep(-1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12" /></svg>
        </button>
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          enterKeyHint="done"
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onBlur={onCommit}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }
          }}
          aria-describedby={atMax ? `${inputId}-max` : undefined}
        />
        <button
          type="button"
          className="quantity-stepper__button"
          aria-label="Aumentar quantidade"
          disabled={atMax}
          onClick={() => onStep(1)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12M12 6v12" /></svg>
        </button>
      </div>
      {atMax && (
        <small className="quantity-field__note" id={`${inputId}-max`}>
          Até {MAX_CART_ITEM_QUANTITY} unidades por item. Para mais, adicione outro item ou fale com a gente.
        </small>
      )}
    </div>
  );
}

// Barra fixa de compra no mobile: total, quantidade e CTA sempre ao alcance enquanto a pessoa
// edita medidas. Fica oculta acima de 760px, onde o resumo ja aparece junto da configuracao.
function MobileBuyBar({
  quantity,
  unitPrice,
  totalPrice,
  pricingAvailable,
  hasIssues,
  problem,
  onPrimaryAction
}) {
  let detail = `${quantity} un. × ${formatCurrency(unitPrice)}`;

  if (problem) {
    detail = problem.detail;
  } else if (!pricingAvailable) {
    detail = "Estas medidas precisam de orçamento";
  }

  return (
    <div className="mobile-buy-bar" role="region" aria-label="Resumo da compra">
      <div className="mobile-buy-bar__price">
        <strong>{pricingAvailable ? formatCurrency(totalPrice) : "Sob consulta"}</strong>
        <span className={problem ? "has-issues" : undefined} aria-live="polite">{detail}</span>
      </div>
      <PrimaryAction
        problem={problem}
        pricingAvailable={pricingAvailable}
        onPrimaryAction={onPrimaryAction}
      />
    </div>
  );
}

// Botao principal compartilhado pela barra mobile e pelo resumo do desktop. Com medida a
// corrigir ele diz isso e leva ate o campo; sem preco automatico vira pedido de orcamento.
function ShareConfigurationButton({ onCopy }) {
  const [state, setState] = useState("idle");
  const timer = useRef(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    const result = await onCopy();
    window.clearTimeout(timer.current);

    if (result === "invalid") {
      setState("idle");
      return;
    }

    setState(result);
    timer.current = window.setTimeout(() => setState("idle"), result === "copied" ? 2400 : 4000);
  }

  return (
    <div className="configurator-share">
      <button className={`configurator-share__button is-${state}`} type="button" onClick={copy}>
        {state === "copied" ? <ShareCheckIcon /> : <ShareCopyIcon />}
        <span>{state === "copied" ? "Configuração copiada" : "Copiar configuração para enviar"}</span>
      </button>
      <p className="configurator-share__status" role="status">
        {state === "copied"
          ? "Cole no WhatsApp ou e-mail. O link abre estas medidas, cor e quantidade."
          : state === "failed"
            ? "Não foi possível copiar. Copie o endereço desta página."
            : ""}
      </p>
    </div>
  );
}

function ShareCopyIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 3.5v-.5A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5" />
    </svg>
  );
}

function ShareCheckIcon() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function PrimaryAction({ problem, pricingAvailable, onPrimaryAction, block = false }) {
  const editingId = useSearchParams().get("editar");
  const { items } = useCart();
  const isEditing = editingId && items.some((item) => item.id === editingId);
  const blockClass = block ? " button-block summary-panel__cta" : "";

  if (problem) {
    return (
      <button className={`button button-primary is-fix${blockClass}`} type="button" onClick={onPrimaryAction}>
        Corrigir medida
      </button>
    );
  }

  if (!pricingAvailable) {
    return (
      <Link className={`button button-primary${blockClass}`} href="/projeto-especial">
        Pedir orçamento
      </Link>
    );
  }

  return (
    <button className={`button button-primary${blockClass}`} type="button" onClick={onPrimaryAction}>
      {isEditing ? "Salvar alterações" : "Adicionar ao carrinho"}
    </button>
  );
}

function RelatedProducts({ categories }) {
  return (
    <section className="configurator-related" aria-labelledby="configurator-related-title">
      <div className="configurator-related__heading">
        <h2 id="configurator-related-title" className="eyebrow configurator-section-title">Produtos semelhantes</h2>
      </div>
      <div className="configurator-related__grid">
        {categories.map((item) => (
          <article className="category-card configurator-related-card" key={item.slug}>
            {item.image && (
              <Image
                className="category-card__image"
                src={item.image.src}
                alt={item.image.alt}
                width={84}
                height={84}
                loading="lazy"
              />
            )}
            <div className="category-card__body">
              <p className="eyebrow">{item.eyebrow}</p>
              <h3>{item.publicName || item.name}</h3>
              <p>{item.description}</p>
              <div className="meta-list">
                <span>{item.primaryFixation}</span>
                {item.formats.length > 1 && (
                  <span>{item.formats.map((format) => format.name).join(" / ")}</span>
                )}
              </div>
            </div>
            <Link className="button button-primary" href={`/configurar/${item.slug}`}>
              Configurar
            </Link>
          </article>
        ))}
      </div>
    </section>
  );
}

function getConfiguratorDescription(category) {
  return category?.lead || "Configure as medidas conforme a necessidade do seu projeto.";
}

function getSummaryProductName(format) {
  return format.summaryName || format.name;
}

function ColorSelector({ colors, value, onChange }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="field color-field">
      <span>Cor</span>
      {/* Mobile: amostras sempre visiveis (um toque). Desktop mantem o seletor recolhido. */}
      <div className="color-swatch-list color-field__inline" role="group" aria-label="Cores disponíveis">
        {colors.map((item) => (
          <button
            key={item}
            type="button"
            className={`color-swatch${item === value ? " is-selected" : ""}`}
            style={{ "--swatch": colorMap[item] || "#808784" }}
            aria-label={item}
            aria-pressed={item === value}
            title={item}
            onClick={() => onChange(item)}
          >
            <span className="visually-hidden">{item}</span>
          </button>
        ))}
      </div>
      <div className={`color-picker${open ? " is-open" : ""}`}>
        {open && (
          <div className="color-picker__options" role="group" aria-label="Cores disponíveis">
            {colors.map((item) => (
              <button
                key={item}
                type="button"
                className={`color-swatch${item === value ? " is-selected" : ""}`}
                style={{ "--swatch": colorMap[item] || "#808784" }}
                aria-label={item}
                aria-pressed={item === value}
                title={item}
                onClick={() => {
                  onChange(item);
                  setOpen(false);
                }}
              >
                <span className="visually-hidden">{item}</span>
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className="color-picker__trigger"
          aria-label={`Cor ${value}. ${open ? "Fechar" : "Abrir"} opções de cor`}
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <span
            className="color-picker__current"
            style={{ "--swatch": colorMap[value] || "#808784" }}
            aria-hidden="true"
          />
        </button>
      </div>
      <span className="color-field__value">{value}</span>
    </div>
  );
}

function ParametricPreview({
  panelRef,
  format,
  values,
  activeKey,
  visualImages,
  previewMode,
  activeVisualIndex,
  measurementSystem,
  onPreviewModeChange,
  onActiveVisualChange,
  onSelectParameter
}) {
  const hasVisualImages = visualImages.length > 0;
  const activeVisual = visualImages[activeVisualIndex] || visualImages[0];
  const shouldShowImage = previewMode === "image" && hasVisualImages;

  return (
    <div className="preview-panel" ref={panelRef}>
      <div className="preview-panel__toolbar">
        <div>
          <h2 className="eyebrow configurator-section-title">{shouldShowImage ? "Fotos do produto" : "Desenho da sua peça"}</h2>
          <strong>{format.name}</strong>
        </div>
        <div className="preview-toggle" role="group" aria-label="Visualização do produto">
          <button
            type="button"
            className={previewMode === "drawing" ? "is-selected" : ""}
            aria-pressed={previewMode === "drawing"}
            onClick={() => onPreviewModeChange("drawing")}
          >
            Desenho
          </button>
          <button
            type="button"
            className={previewMode === "image" ? "is-selected" : ""}
            aria-pressed={previewMode === "image"}
            disabled={!hasVisualImages}
            onClick={() => onPreviewModeChange("image")}
          >
            Fotos
          </button>
        </div>
      </div>

      {shouldShowImage ? (
        <ProductVisualPreview
          images={visualImages}
          activeImage={activeVisual}
          activeIndex={activeVisualIndex}
          onChange={onActiveVisualChange}
        />
      ) : (
        <ParametricDrawing
          format={format}
          values={values}
          activeKey={activeKey}
          measurementSystem={measurementSystem}
          onSelectParameter={onSelectParameter}
        />
      )}
    </div>
  );
}

// Painel de preview: ~64% do conteudo (max 1500px) no desktop, largura total ate 980px.
const PRODUCT_VISUAL_SIZES = "(max-width: 980px) 100vw, (max-width: 1540px) 64vw, 960px";

function ProductVisualPreview({ images, activeImage, activeIndex, onChange }) {
  const isCarousel = images.length > 1;

  function selectImage(nextIndex) {
    onChange((nextIndex + images.length) % images.length);
  }

  return (
    <figure className="product-visual">
      <div className="product-visual__stage">
        {activeImage.videoSrc ? (
          <InstallationVideo key={activeImage.src} image={activeImage} sizes={PRODUCT_VISUAL_SIZES} />
        ) : (
          <Image
            className="product-visual__image"
            src={activeImage.src}
            alt={activeImage.alt}
            fill
            sizes={PRODUCT_VISUAL_SIZES}
            loading="eager"
            fetchPriority="high"
          />
        )}
        {isCarousel && (
          <div className="product-visual__controls">
            <button
              className="product-image-carousel__control"
              type="button"
              aria-label="Imagem anterior"
              onClick={() => selectImage(activeIndex - 1)}
            >
              <span aria-hidden="true">←</span>
            </button>
            <button
              className="product-image-carousel__control"
              type="button"
              aria-label="Próxima imagem"
              onClick={() => selectImage(activeIndex + 1)}
            >
              <span aria-hidden="true">→</span>
            </button>
          </div>
        )}
      </div>
      <figcaption className="visually-hidden" aria-live="polite">
        {activeImage.label}
      </figcaption>
    </figure>
  );
}

function FormatSelector({ category, selectedSlug, onChange }) {
  const labels = FORMAT_SELECTOR_LABELS[category.slug] || {};
  // A forma de fixacao so ajuda a escolher quando muda entre os formatos.
  const showFixation = new Set(category.formats.map((format) => format.fixation)).size > 1;

  return (
    <div className="format-selector" role="group" aria-label="Formatos disponíveis">
      {category.formats.map((format) => (
        <button
          key={format.slug}
          type="button"
          className={format.slug === selectedSlug ? "is-selected" : ""}
          aria-pressed={format.slug === selectedSlug}
          onClick={() => onChange(format.slug)}
        >
          <span className="format-selector__copy">
            <strong>{labels[format.slug] || format.name}</strong>
            {showFixation && <span>{format.fixation}</span>}
          </span>
          <FormatIcon type={format.drawingType} />
        </button>
      ))}
    </div>
  );
}

function FormatIcon({ type }) {
  return (
    <svg className={`format-icon format-icon--${type}`} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      {type === "tube-round" && (
        <>
          <circle cx="24" cy="24" r="16" />
          <circle cx="24" cy="24" r="9" />
          <path d="M24 5 V43 M5 24 H43" />
        </>
      )}
      {type === "tube-round-spherical" && (
        <>
          <path d="M10 26 A14 14 0 0 0 38 26 Z" />
          <path d="M15 26 V12 H33 V26 M13 18 H35 M13 22 H35" />
          <path d="M24 7 V41 M6 26 H42" />
        </>
      )}
      {type === "tube-rect" && (
        <>
          <rect x="10" y="10" width="28" height="28" rx="6" />
          <rect x="17" y="17" width="14" height="14" rx="3" />
          <path d="M24 5 V43 M5 24 H43" />
        </>
      )}
      {type === "tube-oblong" && (
        <>
          <rect x="7" y="14" width="34" height="20" rx="10" />
          <rect x="15" y="19" width="18" height="10" rx="5" />
          <path d="M24 6 V42 M5 24 H43" />
        </>
      )}
      {type === "base-round" && (
        <>
          <circle cx="24" cy="24" r="15" />
          <path d="M24 7 V41 M7 24 H41" />
        </>
      )}
      {(type === "base-round-screw" || type === "screw-round") && (
        <>
          <circle cx="24" cy="24" r="15" />
          <circle cx="24" cy="24" r="4" />
          <path d="M24 7 V18 M24 30 V41 M7 24 H18 M30 24 H41" />
        </>
      )}
      {type === "base-rect" && (
        <>
          <rect x="9" y="13" width="30" height="22" rx="5" />
          <path d="M24 7 V41 M6 24 H42" />
        </>
      )}
      {(type === "base-rect-screw" || type === "screw-square") && (
        <>
          <rect x="9" y="13" width="30" height="22" rx="5" />
          <circle cx="24" cy="24" r="4" />
          <path d="M24 7 V18 M24 30 V41 M6 24 H18 M30 24 H42" />
        </>
      )}
      {type === "base-oblong" && (
        <>
          <rect x="7" y="15" width="34" height="18" rx="9" />
          <path d="M24 7 V41 M5 24 H43" />
        </>
      )}
      {type === "base-u" && (
        <path d="M12 13 C5 21 6 34 14 41 C20 46 29 46 36 40 C44 32 43 20 36 13 Q33.5 11 31 18 C35 23 36 30 31 35 C27 39 22 38 19 35 C14 31 14 23 18 18 Q15 11 12 13 Z" />
      )}
      {type === "base-u-rect" && (
        <>
          <path d="M8 12 V40 H40 V12 H35 V35 H13 V12 Z" />
          <rect x="15" y="15" width="18" height="18" rx="2" />
          <path d="M24 35 V30" />
        </>
      )}
      {LINE_2026_12_ICONS[type]}
    </svg>
  );
}

// Icones simplificados dos formatos da linha 2026-12 (components/drawings/line-2026-12-*.jsx).
const LINE_2026_12_ICONS = {
  "cap-round": (<><circle cx="24" cy="24" r="16" /><circle cx="24" cy="24" r="11" /></>),
  "cap-rect": (<><rect x="8" y="12" width="32" height="24" rx="4" /><rect x="13" y="17" width="22" height="14" rx="2" /></>),
  "cap-oblong": (<><rect x="6" y="14" width="36" height="20" rx="10" /><rect x="11" y="19" width="26" height="10" rx="5" /></>),
  "cap-triangle": (<><path d="M24 8 L42 38 H6 Z" /><path d="M24 17 L34 33 H14 Z" /></>),
  "cap-angle": (<path d="M9 9 H39 V17 H17 V39 H9 Z M12 12 V36 H14 V14 H36 V12 Z" />),
  "cap-inclined": (<><path d="M14 38 L20 10 H34 L30 38 Z" /><path d="M6 40 H42" /></>),
  "sled-round-clip": (<><circle cx="24" cy="22" r="11" /><path d="M10 22 C10 34 16 38 24 38 C32 38 38 34 38 22 M8 41 H40" /></>),
  "grommet-round": (<><circle cx="24" cy="24" r="17" /><circle cx="24" cy="24" r="12" /><circle cx="24" cy="24" r="9" /></>),
  "grommet-oblong": (<><rect x="4" y="13" width="40" height="22" rx="11" /><rect x="10" y="18" width="28" height="12" rx="6" /></>),
  "panel-bumper": (<><rect x="12" y="10" width="24" height="8" rx="3" /><path d="M20 18 V26 L16 34 H32 L28 26 V18" /></>),
  "panel-plug": (<><rect x="10" y="12" width="28" height="6" rx="2" /><path d="M15 18 V34 H33 V18" /></>),
  "glide-cap": (<><path d="M10 14 V38 H38 V14" /><path d="M10 14 H14 M34 14 H38 M16 22 H32 V30 H16 Z" /></>),
  "leveler-sole": (<><path d="M6 28 V36 H42 V28" /><path d="M14 28 H34 M24 12 V28 M18 24 H30" /></>),
  "felt-base": (<><rect x="8" y="16" width="32" height="14" rx="3" /><path d="M12 30 V34 H36 V30 M24 16 V24" /></>),
  "flange-bushing": (<><path d="M8 32 H40 V38 H8 Z" /><path d="M16 32 V10 H32 V32 M21 10 V32 M27 10 V32" /></>),
  "nut-foot": (<><path d="M12 12 H36 L40 38 H8 Z" /><path d="M19 30 L21 26 H27 L29 30 L27 34 H21 Z" /></>),
  "vise-jaw": (<path d="M10 10 H38 V16 H16 V38 H10 Z" />),
  "door-wedge": (<><path d="M5 38 L36 20 H43 V38 Z" /><circle cx="36" cy="30" r="3" /></>),
  "corner-guard": (<><path d="M10 10 H38 V16 H16 V38 H10 Z" /><path d="M16 16 H38 V38 H16 Z" /></>),
  "cable-organizer": (<><rect x="5" y="20" width="38" height="16" rx="3" /><circle cx="14" cy="22" r="4" /><circle cx="24" cy="22" r="4" /><circle cx="34" cy="22" r="4" /></>),
  "pot-riser": (<><circle cx="24" cy="24" r="17" /><path d="M24 7 V41 M7 24 H41" /></>)
};

function ConfiguratorFields({
  format,
  values,
  issues,
  fieldErrors,
  activeKey,
  fieldsRef,
  panelRef,
  measurementSystem,
  onMeasurementSystemChange,
  onChange,
  onDraftChange,
  onInputErrorChange,
  onFocus
}) {
  const measurementUnitLabelId = useId();
  const hasProblems = fieldErrors.length > 0 || issues.length > 0;

  function handleRangePointer(event, parameter) {
    if (event.type === "pointermove" && event.buttons !== 1) {
      return;
    }

    event.preventDefault();

    if (event.type === "pointerdown") {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }

    const nextValue = getPointerValue(event, parameter, measurementSystem);
    onFocus(parameter.key);

    if (String(values[parameter.key] ?? "") !== nextValue) {
      onChange(parameter.key, nextValue);
    }
  }

  function handleRangeKeyDown(event, parameter) {
    const currentValue = Number(values[parameter.key] ?? parameter.defaultValue ?? parameter.min);
    const range = getCanonicalMeasurementRange(parameter, measurementSystem);
    const keyHandlers = {
      ArrowLeft: () => stepMeasurementValue(currentValue, parameter, measurementSystem, -1),
      ArrowDown: () => stepMeasurementValue(currentValue, parameter, measurementSystem, -1),
      ArrowRight: () => stepMeasurementValue(currentValue, parameter, measurementSystem, 1),
      ArrowUp: () => stepMeasurementValue(currentValue, parameter, measurementSystem, 1),
      PageDown: () => stepMeasurementValue(currentValue, parameter, measurementSystem, -10),
      PageUp: () => stepMeasurementValue(currentValue, parameter, measurementSystem, 10),
      Home: () => String(range.min),
      End: () => String(range.max)
    };

    if (!(event.key in keyHandlers)) {
      return;
    }

    event.preventDefault();
    const nextValue = keyHandlers[event.key]();

    if (String(values[parameter.key] ?? "") !== nextValue) {
      onChange(parameter.key, nextValue);
    }
  }

  return (
    <div className="parameter-panel" ref={panelRef}>
      <div className="parameter-panel__heading">
        <div>
          <h2 className="eyebrow configurator-section-title">Medidas</h2>
          <p className="parameter-panel__format">{format.name}</p>
        </div>
        <div className="measurement-unit-control">
          <span id={measurementUnitLabelId}>Unidade</span>
          <div role="group" aria-labelledby={measurementUnitLabelId}>
            <button
              type="button"
              className={measurementSystem === MEASUREMENT_SYSTEMS.METRIC ? "is-selected" : ""}
              aria-pressed={measurementSystem === MEASUREMENT_SYSTEMS.METRIC}
              onClick={() => onMeasurementSystemChange(MEASUREMENT_SYSTEMS.METRIC)}
            >
              mm
            </button>
            <button
              type="button"
              className={measurementSystem === MEASUREMENT_SYSTEMS.IMPERIAL ? "is-selected" : ""}
              aria-pressed={measurementSystem === MEASUREMENT_SYSTEMS.IMPERIAL}
              onClick={() => onMeasurementSystemChange(MEASUREMENT_SYSTEMS.IMPERIAL)}
            >
              pol
            </button>
          </div>
        </div>
      </div>
      {format.parameters.map((parameter) => {
        if (parameter.dependsOn && !values[parameter.dependsOn]) {
          return null;
        }

        const isBoolean = parameter.type === "boolean";
        const parameterSystem = getParameterMeasurementSystem(parameter, measurementSystem);
        const displayRange = isBoolean ? null : getDisplayRange(parameter, measurementSystem);
        const canonicalDisplayRange = isBoolean
          ? null
          : getCanonicalMeasurementRange(parameter, measurementSystem);

        return (
        <label className={`field parameter-field${isBoolean ? " parameter-field--toggle" : ""}${activeKey === parameter.key ? " is-active" : ""}`} key={`${format.slug}:${parameter.key}`}>
          <div className="parameter-field__copy">
            <span>
              <span className="parameter-label">{parameter.label}</span>
              {parameter.type === "number" && (
                <small>
                  Mín. {displayRange.min} · máx. {displayRange.max} {displayRange.unit}
                </small>
              )}
            </span>
          </div>
          {isBoolean ? (
            <span className="parameter-toggle">
              <input
                type="checkbox"
                checked={Boolean(values[parameter.key])}
                onChange={(event) => onChange(parameter.key, event.target.checked)}
                onFocus={() => onFocus(parameter.key)}
                aria-label={parameter.label}
              />
              <span aria-hidden="true" />
            </span>
          ) : (
          <div
            className="parameter-slider"
            style={{
              "--value-position": `${getValuePosition(values[parameter.key], canonicalDisplayRange)}%`
            }}
          >
            <div
              className="parameter-range"
              role="slider"
              tabIndex={parameter.dependsOn && !values[parameter.dependsOn] ? -1 : 0}
              aria-label={parameter.label}
              aria-valuemin={toDisplayMeasurement(Math.min(canonicalDisplayRange.min, Number(values[parameter.key] ?? parameter.min)), parameter.unit, parameterSystem)}
              aria-valuemax={toDisplayMeasurement(Math.max(canonicalDisplayRange.max, Number(values[parameter.key] ?? parameter.min)), parameter.unit, parameterSystem)}
              aria-valuenow={toDisplayMeasurement(values[parameter.key] ?? parameter.min, parameter.unit, parameterSystem)}
              aria-valuetext={formatMeasurement(values[parameter.key] ?? parameter.min, parameter.unit, parameterSystem)}
              aria-disabled={parameter.dependsOn && !values[parameter.dependsOn] ? "true" : undefined}
              onFocus={() => onFocus(parameter.key)}
              onKeyDown={(event) => handleRangeKeyDown(event, parameter)}
              onPointerDown={(event) => handleRangePointer(event, parameter)}
              onPointerMove={(event) => handleRangePointer(event, parameter)}
            >
              <span className="parameter-range__track" aria-hidden="true">
                <span className="parameter-range__fill" />
                <span className="parameter-range__thumb" />
              </span>
            </div>
            <MeasurementInput
              parameter={parameter}
              value={values[parameter.key]}
              measurementSystem={parameterSystem}
              disabled={parameter.dependsOn && !values[parameter.dependsOn]}
              inputRef={(element) => {
                fieldsRef.current[parameter.key] = element;
              }}
              onChange={(nextValue) => onChange(parameter.key, nextValue)}
              onDraftChange={(draft) => onDraftChange(parameter.key, draft)}
              onErrorChange={(message) => onInputErrorChange(parameter.key, message)}
              onFocus={() => onFocus(parameter.key)}
            />
          </div>
          )}
        </label>
      );
      })}
      <div className={`validation-note${hasProblems ? " has-issues" : ""}`} role="status">
        {fieldErrors.length > 0
          ? fieldErrors.map((error) => (
            <span key={error.key}>{error.label}: {lowerFirst(error.message)}</span>
          ))
          : issues.length > 0
            ? issues.map((issue) => <span key={issue}>{issue}</span>)
            : <span>Tudo certo com as medidas.</span>}
      </div>
    </div>
  );
}

function lowerFirst(text) {
  const value = String(text || "");
  return value.charAt(0).toLowerCase() + value.slice(1);
}

function MeasurementInput({
  parameter,
  value,
  measurementSystem,
  disabled,
  inputRef,
  onChange,
  onDraftChange,
  onErrorChange,
  onFocus
}) {
  const validationMessageId = useId();
  const [draftValue, setDraftValue] = useState(() => formatMeasurementValue(
    value ?? parameter.defaultValue ?? parameter.min,
    parameter.unit,
    measurementSystem
  ));
  const [inputError, setInputError] = useState("");
  const lastCommittedValueRef = useRef(null);
  const lastValidValueRef = useRef(String(value ?? parameter.defaultValue ?? parameter.min));
  const previousMeasurementSystemRef = useRef(measurementSystem);
  const skipNextBlurRef = useRef(false);
  const timerRef = useRef(null);
  const displayRange = getDisplayRange(parameter, measurementSystem);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  useEffect(() => {
    const measurementSystemChanged = previousMeasurementSystemRef.current !== measurementSystem;
    const valueCameFromThisInput = !measurementSystemChanged
      && lastCommittedValueRef.current === String(value ?? "");

    if (!valueCameFromThisInput) {
      clearTimeout(timerRef.current);
      setDraftValue(formatMeasurementValue(
        value ?? parameter.defaultValue ?? parameter.min,
        parameter.unit,
        measurementSystem
      ));
      showError("");
      onDraftChange(null);

      if (String(value ?? "") !== "") {
        lastValidValueRef.current = String(value);
      }
    }

    lastCommittedValueRef.current = null;
    previousMeasurementSystemRef.current = measurementSystem;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [measurementSystem, value]);

  function showError(message) {
    setInputError(message);
    onErrorChange(message);
  }

  function evaluate(rawValue) {
    if (String(rawValue).trim() === "") {
      return { value: "", error: "Informe a medida." };
    }

    return parseMeasurementInput(rawValue, parameter, measurementSystem);
  }

  function applyValue(nextValue, rawValue = nextValue) {
    lastValidValueRef.current = nextValue;
    // Continua registrado ate o estado do configurador receber o valor: um clique de compra
    // no mesmo instante usa esta medida, e nao a anterior.
    onDraftChange({ raw: rawValue, value: nextValue, error: "" });

    if (nextValue && String(value ?? "") !== nextValue) {
      lastCommittedValueRef.current = nextValue;
      onChange(nextValue);
    }
  }

  function updateDraftValue(rawValue) {
    setDraftValue(rawValue);
    clearTimeout(timerRef.current);
    const result = evaluate(rawValue);
    onDraftChange({ raw: rawValue, value: result.value, error: result.error });

    if (!result.error) {
      // Valor valido: some o erro na hora e a medida vale assim que a pessoa para de digitar.
      showError("");
      timerRef.current = setTimeout(() => applyValue(result.value, rawValue), COMMIT_DELAY_MS);
      return;
    }

    if (String(rawValue).trim() !== "") {
      timerRef.current = setTimeout(() => showError(result.error), ERROR_DELAY_MS);
    }
  }

  function commitValue(rawValue) {
    clearTimeout(timerRef.current);
    const result = evaluate(rawValue);

    if (result.error) {
      onDraftChange({ raw: rawValue, value: "", error: result.error });
      showError(result.error);
      return;
    }

    showError("");
    setDraftValue(formatMeasurementValue(result.value, parameter.unit, measurementSystem));
    applyValue(result.value);
  }

  return (
    <div className="measurement-input">
      <div className={`measurement-input__control${inputError ? " has-error" : ""}`}>
        <input
          className="parameter-value"
          ref={inputRef}
          type="text"
          inputMode={measurementSystem === MEASUREMENT_SYSTEMS.IMPERIAL ? "text" : "decimal"}
          enterKeyHint="done"
          autoComplete="off"
          value={draftValue}
          disabled={disabled}
          onChange={(event) => updateDraftValue(event.target.value)}
          onBlur={(event) => {
            if (skipNextBlurRef.current) {
              skipNextBlurRef.current = false;
              return;
            }

            commitValue(event.target.value);
          }}
          onFocus={(event) => {
            onFocus();
            event.target.select();
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.blur();
            }

            if (event.key === "Escape") {
              const restoredValue = lastValidValueRef.current;
              clearTimeout(timerRef.current);
              skipNextBlurRef.current = true;
              setDraftValue(formatMeasurementValue(
                restoredValue,
                parameter.unit,
                measurementSystem
              ));
              showError("");
              applyValue(restoredValue);
              event.currentTarget.blur();
            }
          }}
          aria-label={`${parameter.label} em ${displayRange.unit}`}
          aria-invalid={inputError ? "true" : undefined}
          aria-describedby={inputError ? validationMessageId : undefined}
        />
        <span aria-hidden="true">{displayRange.unit}</span>
      </div>
      {inputError && (
        <small className="measurement-input__error" id={validationMessageId} role="alert">
          {inputError}
        </small>
      )}
    </div>
  );
}

function getValuePosition(value, parameter) {
  const numericValue = Number(value ?? parameter.min);
  const range = parameter.max - parameter.min;

  if (!Number.isFinite(numericValue) || range <= 0) {
    return 0;
  }

  return Math.min(100, Math.max(0, ((numericValue - parameter.min) / range) * 100));
}

function getPointerValue(event, parameter, measurementSystem) {
  const rect = event.currentTarget.getBoundingClientRect();
  const ratio = rect.width > 0
    ? Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    : 0;
  const range = getCanonicalMeasurementRange(parameter, measurementSystem);
  const rawValue = range.min + ratio * (range.max - range.min);

  return snapMeasurementValue(rawValue, parameter, measurementSystem);
}

function ConfigurationSummary({
  format,
  unitPrice,
  totalPrice,
  priceBreakdown,
  leadTime,
  problem,
  hasIssues,
  added,
  onPrimaryAction
}) {
  const pricingAvailable = priceBreakdown.pricingAvailable !== false;
  // Sem preco por causa de uma medida a corrigir, o aviso ja aparece junto das medidas.
  const needsQuote = !pricingAvailable && !hasIssues;

  return (
    <div className="summary-panel">
      <div className="summary-heading">
        <p className="eyebrow">Resumo</p>
        <h2>{format.name}</h2>
      </div>
      <div className="summary-stats">
        <article>
          <strong>Preço unitário</strong>
          <span>{pricingAvailable ? formatCurrency(unitPrice) : "Sob consulta"}</span>
        </article>
        <article className="summary-total">
          <strong>Total</strong>
          <span>{pricingAvailable ? formatCurrency(totalPrice) : "Sob consulta"}</span>
        </article>
      </div>
      {pricingAvailable && (
        <p className="summary-lead-time">
          Produção em até <strong>{formatBusinessDays(leadTime)}</strong> após o pagamento.
          O prazo do frete é somado no carrinho.
        </p>
      )}
      {needsQuote && (
        <div className="validation-note has-issues">
          <span>{priceBreakdown.pricingUnavailableReason}</span>
          <span>
            Envie as medidas como <Link href="/projeto-especial">projeto especial</Link> para receber um orçamento.
          </span>
        </div>
      )}
      {problem && (
        <p className="summary-problem" aria-live="polite">{problem.detail}</p>
      )}
      <PrimaryAction
        problem={problem}
        pricingAvailable={pricingAvailable}
        onPrimaryAction={onPrimaryAction}
        block
      />
      {added && (
        <Link className="button button-secondary button-block" href="/carrinho">
          Ver carrinho
        </Link>
      )}
    </div>
  );
}
