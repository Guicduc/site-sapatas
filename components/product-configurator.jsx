"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useReducer, useRef, useState } from "react";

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
  measurementSystemReducer,
  parseMeasurementInput,
  snapMeasurementValue,
  stepMeasurementValue,
  toDisplayMeasurement
} from "@/lib/measurement-units";
import { getConfiguratorVisuals } from "@/lib/product-visuals";
import { clampCartQuantity, MAX_CART_ITEM_QUANTITY } from "@/lib/client-cart";
import { calculateClientPricePreview } from "@/lib/client-pricing-preview";
import { trackAddToCart, trackViewItem } from "@/lib/analytics";
import {
  buildConfigurationSku,
  calculateLeadTime,
  getFormat,
  getInitialValues,
  productCategories,
  validateConfiguration
} from "@/lib/client-configurator-data";

export function ProductConfigurator({ category, initialFormatSlug, initialValues }) {
  const router = useRouter();
  const firstFormat = getFormat(category, initialFormatSlug) || category.formats[0];
  const [formatSlug, setFormatSlug] = useState(firstFormat.slug);
  const format = getFormat(category, formatSlug) || category.formats[0];
  // Medidas vindas da URL (validadas no servidor por parsePrefillValues). Valem so para o
  // formato inicial e sao descartadas quando o cliente troca de formato.
  const prefillRef = useRef({ formatSlug: firstFormat.slug, values: initialValues || {} });
  const [values, setValues] = useState(() => withPrefill(format, prefillRef.current));
  const [activeKey, setActiveKey] = useState(format.parameters[0]?.key || "");
  const [color, setColor] = useState(category.colors[0]);
  const [finish, setFinish] = useState(category.finishes[0] || "não se aplica");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [invalidMeasurementKeys, setInvalidMeasurementKeys] = useState({});
  const [previewMode, setPreviewMode] = useState("drawing");
  const [activeVisualIndex, setActiveVisualIndex] = useState(0);
  // No mobile, enquanto um campo de texto esta em edicao (teclado aberto), o desenho deixa de
  // ficar fixo e a barra de compra se recolhe para nao cobrir o campo.
  const [isTyping, setIsTyping] = useState(false);
  const [measurementSystem, setMeasurementSystem] = useReducer(
    measurementSystemReducer,
    MEASUREMENT_SYSTEMS.METRIC
  );
  const fieldsRef = useRef({});
  const { addItem } = useCart();

  useEffect(() => {
    const nextFormat = getFormat(category, formatSlug) || category.formats[0];
    setValues(withPrefill(nextFormat, prefillRef.current));
    setActiveKey(nextFormat.parameters[0]?.key || "");
    setColor(category.colors[0]);
    setFinish(category.finishes[0] || "não se aplica");
    setAdded(false);
    setInvalidMeasurementKeys({});
  }, [category, formatSlug]);

  useEffect(() => {
    const viewedFormat = getFormat(category, formatSlug) || category.formats[0];
    const preview = calculateClientPricePreview(viewedFormat, getInitialValues(viewedFormat), 1);
    trackViewItem({
      category,
      format: viewedFormat,
      unitPriceBrl: preview.pricingAvailable === false ? null : preview.unitPriceBrl
    });
    // category.slug (e nao o objeto): o refresh do RSC apos router.replace recria o objeto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category.slug, formatSlug]);

  const issues = useMemo(() => validateConfiguration(format, values), [format, values]);
  const priceBreakdown = useMemo(
    () => calculateClientPricePreview(format, values, quantity),
    [format, values, quantity]
  );
  const pricingAvailable = priceBreakdown.pricingAvailable !== false;
  const hasInvalidMeasurementInput = Object.keys(invalidMeasurementKeys).length > 0;
  const validForCart = issues.length === 0
    && !hasInvalidMeasurementInput
    && pricingAvailable;
  const unitPrice = priceBreakdown.unitPriceBrl;
  const totalPrice = priceBreakdown.totalPriceBrl;
  const leadTime = useMemo(
    () => calculateLeadTime(format, quantity, priceBreakdown.printMinutes),
    [format, quantity, priceBreakdown.printMinutes]
  );
  const sku = useMemo(() => buildConfigurationSku(format, values, { color }), [format, values, color]);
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
    prefillRef.current = null;
    setFormatSlug(nextSlug);
    // Mantem utm_* e cliques de anuncio na URL: trocar o formato nao pode apagar a origem
    // da visita antes do aceite de cookies.
    const params = new URLSearchParams(window.location.search);
    params.set("formato", nextSlug);
    // As medidas pre-preenchidas eram do formato anterior.
    for (const parameter of format.parameters) {
      params.delete(parameter.key);
    }
    router.replace(`/configurar/${category.slug}?${params.toString()}`, { scroll: false });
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
      setInvalidMeasurementKeys((current) => Object.fromEntries(
        Object.entries(current).filter(([parameterKey]) => !hiddenKeys.has(parameterKey))
      ));
    }

    setActiveKey(key);
    setAdded(false);
  }

  function handleMeasurementValidityChange(key, isValid) {
    setInvalidMeasurementKeys((current) => {
      const isCurrentlyInvalid = Boolean(current[key]);

      if (isCurrentlyInvalid === !isValid) {
        return current;
      }

      const next = { ...current };
      if (isValid) {
        delete next[key];
      } else {
        next[key] = true;
      }

      return next;
    });
  }

  function handleSelectParameter(key) {
    setActiveKey(key);
    fieldsRef.current[key]?.focus();
  }

  function handleAddToCart() {
    if (!validForCart) {
      return;
    }

    addItem({
      categorySlug: category.slug,
      categoryName: category.name,
      formatSlug: format.slug,
      formatName: format.name,
      sku,
      values,
      color,
      finish,
      quantity,
      unitPriceBrl: unitPrice,
      priceBrl: totalPrice,
      priceBreakdown,
      leadTimeDays: leadTime,
      status: "valid"
    });
    trackAddToCart({
      categorySlug: category.slug,
      categoryName: category.name,
      formatSlug: format.slug,
      formatName: format.name,
      sku,
      quantity,
      unitPriceBrl: unitPrice
    });
    setAdded(true);
    router.push("/carrinho");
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
              <span className="configurator-price-line__note">Preço sob avaliação para esta configuração</span>
            )}
          </p>
          {format.familySlug && (
            <Link className="configurator-family-link" href={`/familias/${format.familySlug}`}>
              Ver detalhes, medidas e perguntas frequentes
              <span className="visually-hidden"> de {getSummaryProductName(format)}</span>
            </Link>
          )}
        </div>
        <Link className="button button-secondary configurator-back-link" href="/catalogo">
          Voltar ao catálogo
        </Link>
      </div>

      <div className="configurator-grid">
        <div className="configurator-main">
          <FormatSelector
            category={category}
            selectedSlug={format.slug}
            onChange={handleFormatChange}
          />
          <div className="configurator-workbench">
            <ConfiguratorFields
              format={format}
              values={values}
              issues={issues}
              hasInvalidInput={hasInvalidMeasurementInput}
              activeKey={activeKey}
              fieldsRef={fieldsRef}
              measurementSystem={measurementSystem}
              onMeasurementSystemChange={setMeasurementSystem}
              onChange={handleValueChange}
              onInputValidityChange={handleMeasurementValidityChange}
              onFocus={setActiveKey}
            />
            <ParametricPreview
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
        </div>

        <div className="configurator-order-slot">
          <aside className="configurator-side">
            <div className={`option-panel${!hasColorChoices && !hasFinishChoices ? " option-panel--compact" : ""}`}>
            <p className="eyebrow">{hasColorChoices || hasFinishChoices ? "Escolhas" : "Pedido"}</p>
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
            <div className="field quantity-field">
              <span>Quantidade</span>
              <div className="quantity-stepper" role="group" aria-label="Quantidade">
                <button
                  type="button"
                  aria-label="Diminuir quantidade"
                  onClick={() => setQuantity((current) => clampCartQuantity(Number(current) - 1))}
                >
                  −
                </button>
                <input
                  type="number"
                  min="1"
                  max={MAX_CART_ITEM_QUANTITY}
                  step="1"
                  inputMode="numeric"
                  value={quantity}
                  onChange={(event) => setQuantity(clampCartQuantity(event.target.value))}
                  aria-label="Quantidade"
                />
                <button
                  type="button"
                  aria-label="Aumentar quantidade"
                  onClick={() => setQuantity((current) => clampCartQuantity(Number(current) + 1))}
                >
                  +
                </button>
              </div>
            </div>
            </div>

            <ConfigurationSummary
              format={{ ...format, name: getSummaryProductName(format) }}
              unitPrice={unitPrice}
              totalPrice={totalPrice}
              priceBreakdown={priceBreakdown}
              leadTime={leadTime}
              validForCart={validForCart}
              added={added}
              onAddToCart={handleAddToCart}
            />
          </aside>
        </div>
      </div>

      <MobileBuyBar
        quantity={quantity}
        unitPrice={unitPrice}
        totalPrice={totalPrice}
        pricingAvailable={pricingAvailable}
        validForCart={validForCart}
        hasIssues={issues.length > 0 || hasInvalidMeasurementInput}
        onAddToCart={handleAddToCart}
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

// Barra fixa de compra no mobile: total, quantidade e CTA sempre ao alcance enquanto a pessoa
// edita medidas. Fica oculta acima de 760px, onde o resumo ja aparece junto da configuracao.
function MobileBuyBar({
  quantity,
  unitPrice,
  totalPrice,
  pricingAvailable,
  validForCart,
  hasIssues,
  onAddToCart
}) {
  let detail = `${quantity} un. × ${formatCurrency(unitPrice)}`;

  if (!pricingAvailable) {
    detail = "Configuração sob avaliação";
  } else if (hasIssues) {
    detail = "Revise as medidas";
  }

  return (
    <div className="mobile-buy-bar" role="region" aria-label="Resumo da compra">
      <div className="mobile-buy-bar__price">
        <strong>{pricingAvailable ? formatCurrency(totalPrice) : "Sob avaliação"}</strong>
        <span className={hasIssues ? "has-issues" : undefined}>{detail}</span>
      </div>
      <button
        className="button button-primary"
        type="button"
        disabled={!validForCart}
        onClick={onAddToCart}
      >
        Adicionar ao carrinho
      </button>
    </div>
  );
}

function RelatedProducts({ categories }) {
  return (
    <section className="configurator-related" aria-labelledby="configurator-related-title">
      <div className="configurator-related__heading">
        <h2 id="configurator-related-title" className="eyebrow">Produtos semelhantes</h2>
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
    <div className="preview-panel">
      <div className="preview-panel__toolbar">
        <div>
          <p className="eyebrow">{shouldShowImage ? "Produto final" : "Desenho técnico"}</p>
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
            Imagens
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
        {/* Imagem principal quando o modo "Imagens" esta ativo: entra no clique, entao vai com prioridade alta. */}
        <Image
          className="product-visual__image"
          src={activeImage.src}
          alt={activeImage.alt}
          fill
          sizes={PRODUCT_VISUAL_SIZES}
          loading="eager"
          fetchPriority="high"
        />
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
            <strong>{format.name}</strong>
            <span>{format.fixation}</span>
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
    </svg>
  );
}

function ConfiguratorFields({
  format,
  values,
  issues,
  hasInvalidInput,
  activeKey,
  fieldsRef,
  measurementSystem,
  onMeasurementSystemChange,
  onChange,
  onInputValidityChange,
  onFocus
}) {
  const measurementUnitLabelId = useId();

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
    <div className="parameter-panel">
      <div className="parameter-panel__heading">
        <div>
          <p className="eyebrow">Medidas</p>
          <h2>{format.name}</h2>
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
                  Min {displayRange.min} / max {displayRange.max} {displayRange.unit}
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
              aria-valuemin={toDisplayMeasurement(Math.min(canonicalDisplayRange.min, Number(values[parameter.key] ?? parameter.min)), parameter.unit, measurementSystem)}
              aria-valuemax={toDisplayMeasurement(Math.max(canonicalDisplayRange.max, Number(values[parameter.key] ?? parameter.min)), parameter.unit, measurementSystem)}
              aria-valuenow={toDisplayMeasurement(values[parameter.key] ?? parameter.min, parameter.unit, measurementSystem)}
              aria-valuetext={formatMeasurement(values[parameter.key] ?? parameter.min, parameter.unit, measurementSystem)}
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
              measurementSystem={measurementSystem}
              disabled={parameter.dependsOn && !values[parameter.dependsOn]}
              inputRef={(element) => {
                fieldsRef.current[parameter.key] = element;
              }}
              onChange={(nextValue) => onChange(parameter.key, nextValue)}
              onValidityChange={(isValid) => onInputValidityChange(parameter.key, isValid)}
              onFocus={() => onFocus(parameter.key)}
            />
          </div>
          )}
        </label>
      );
      })}
      <div className={`validation-note${issues.length > 0 || hasInvalidInput ? " has-issues" : ""}`}>
        {issues.length > 0
          ? issues.map((issue) => <span key={issue}>{issue}</span>)
          : hasInvalidInput
            ? <span>Confirme ou revise a medida em edição.</span>
            : <span>Medidas dentro dos limites.</span>}
      </div>
    </div>
  );
}

function MeasurementInput({
  parameter,
  value,
  measurementSystem,
  disabled,
  inputRef,
  onChange,
  onValidityChange,
  onFocus
}) {
  const validationMessageId = useId();
  const [draftValue, setDraftValue] = useState(() => formatMeasurementValue(
    value ?? parameter.defaultValue ?? parameter.min,
    parameter.unit,
    measurementSystem
  ));
  const [inputError, setInputError] = useState("");
  const [inputPending, setInputPending] = useState(false);
  const lastCommittedValueRef = useRef(null);
  const lastValidValueRef = useRef(String(value ?? parameter.defaultValue ?? parameter.min));
  const previousMeasurementSystemRef = useRef(measurementSystem);
  const skipNextBlurRef = useRef(false);
  const displayRange = getDisplayRange(parameter, measurementSystem);

  useEffect(() => {
    const measurementSystemChanged = previousMeasurementSystemRef.current !== measurementSystem;
    const valueCameFromThisInput = !measurementSystemChanged
      && lastCommittedValueRef.current === String(value ?? "");

    if (!valueCameFromThisInput) {
      setDraftValue(formatMeasurementValue(
        value ?? parameter.defaultValue ?? parameter.min,
        parameter.unit,
        measurementSystem
      ));
      setInputError("");
      setInputPending(false);
      onValidityChange(true);

      if (String(value ?? "") !== "") {
        lastValidValueRef.current = String(value);
      }
    }

    lastCommittedValueRef.current = null;
    previousMeasurementSystemRef.current = measurementSystem;
  }, [measurementSystem, value]);

  function invalidateValue(message) {
    setInputError(message);
    setInputPending(false);
    onValidityChange(false);
  }

  function updateDraftValue(rawValue) {
    setDraftValue(rawValue);
    const result = parseMeasurementInput(rawValue, parameter, measurementSystem);

    if (result.error) {
      invalidateValue(String(rawValue).trim() === "" ? "Informe a medida." : result.error);
      return;
    }

    setInputError("");
    setInputPending(true);
    onValidityChange(false);
  }

  function commitValue(rawValue) {
    if (!inputPending) {
      return;
    }

    if (String(rawValue).trim() === "") {
      invalidateValue("Informe a medida.");
      return;
    }

    const result = parseMeasurementInput(rawValue, parameter, measurementSystem);

    if (result.error) {
      invalidateValue(result.error);
      return;
    }

    setInputError("");
    setInputPending(false);
    setDraftValue(formatMeasurementValue(result.value, parameter.unit, measurementSystem));
    onValidityChange(true);
    lastValidValueRef.current = result.value;

    if (result.value && String(value ?? "") !== result.value) {
      lastCommittedValueRef.current = result.value;
      onChange(result.value);
    }
  }

  return (
    <div className="measurement-input">
      <div className={`measurement-input__control${inputError ? " has-error" : ""}${inputPending ? " is-pending" : ""}`}>
        <input
          className="parameter-value"
          ref={inputRef}
          type="text"
          inputMode={measurementSystem === MEASUREMENT_SYSTEMS.IMPERIAL ? "text" : "decimal"}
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
              event.currentTarget.blur();
            }

            if (event.key === "Escape") {
              const restoredValue = lastValidValueRef.current;
              skipNextBlurRef.current = true;
              setDraftValue(formatMeasurementValue(
                restoredValue,
                parameter.unit,
                measurementSystem
              ));
              setInputError("");
              setInputPending(false);
              onValidityChange(true);

              if (String(value ?? "") !== restoredValue) {
                lastCommittedValueRef.current = restoredValue;
                onChange(restoredValue);
              }

              event.currentTarget.blur();
            }
          }}
          aria-label={`${parameter.label} em ${displayRange.unit}`}
          aria-invalid={inputError ? "true" : undefined}
          aria-describedby={inputError || inputPending ? validationMessageId : undefined}
        />
        <span aria-hidden="true">{displayRange.unit}</span>
      </div>
      {inputError && (
        <small className="measurement-input__error" id={validationMessageId} role="alert">
          {inputError}
        </small>
      )}
      {inputPending && (
        <small className="measurement-input__hint" id={validationMessageId}>
          Confirme com Enter ou saindo do campo.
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
  validForCart,
  added,
  onAddToCart
}) {
  const pricingAvailable = priceBreakdown.pricingAvailable !== false;

  return (
    <div className="summary-panel">
      <div className="summary-heading">
        <p className="eyebrow">Resumo</p>
        <h2>{format.status === "review" ? "Sob avaliação" : format.name}</h2>
      </div>
      <div className="summary-stats">
        <article>
          <strong>Preço unitário</strong>
          <span>{pricingAvailable ? formatCurrency(unitPrice) : "Sob avaliação"}</span>
        </article>
        <article className="summary-total">
          <strong>Total</strong>
          <span>{pricingAvailable ? formatCurrency(totalPrice) : "Sob avaliação"}</span>
        </article>
      </div>
      {pricingAvailable && (
        <p className="summary-lead-time">
          Produção em até <strong>{formatBusinessDays(leadTime)}</strong> após o pagamento.
          O prazo do frete é somado no carrinho.
        </p>
      )}
      {!pricingAvailable && (
        <div className="validation-note has-issues">
          <span>{priceBreakdown.pricingUnavailableReason}</span>
          <span>
            Envie a configuração como <Link href="/projeto-especial">projeto especial</Link> para avaliação técnica.
          </span>
        </div>
      )}
      <button className="button button-primary button-block summary-panel__cta" type="button" disabled={!validForCart} onClick={onAddToCart}>
        Adicionar ao carrinho
      </button>
      {added && (
        <Link className="button button-secondary button-block" href="/carrinho">
          Ver carrinho
        </Link>
      )}
    </div>
  );
}

function withPrefill(format, prefill) {
  const defaults = getInitialValues(format);

  return prefill?.formatSlug === format.slug ? { ...defaults, ...prefill.values } : defaults;
}
