"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { getConfiguredAdsTags, hasAdsTags } from "@/lib/ads-config";
import { isAnalyticsConfigured } from "@/lib/analytics-config";
import {
  COOKIE_CONSENT_CHANGED_EVENT,
  COOKIE_PREFERENCES_OPEN_EVENT,
  createCookieConsent,
  readCookieConsent,
  writeCookieConsent
} from "@/lib/cookie-consent";

export function CookiePreferences() {
  const analyticsConfigured = isAnalyticsConfigured();
  const adsTags = getConfiguredAdsTags();
  const adsConfigured = hasAdsTags(adsTags);
  const adsVendors = [adsTags.googleAdsId && "Google Ads", adsTags.metaPixelId && "Meta (Facebook e Instagram)"]
    .filter(Boolean)
    .join(" e ");
  const [consent, setConsent] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [draft, setDraft] = useState({ analytics: false, marketing: false });
  const consentRef = useRef(null);
  const openerRef = useRef(null);
  const acceptButtonRef = useRef(null);
  const firstChoiceRef = useRef(null);

  useEffect(() => {
    const savedConsent = readCookieConsent(window.localStorage);
    consentRef.current = savedConsent;
    setConsent(savedConsent);
    setOpen(!savedConsent);
    setLoaded(true);

    function openPreferences() {
      openerRef.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
      const current = consentRef.current;
      setDraft({ analytics: current?.analytics === true, marketing: current?.marketing === true });
      setCustomizing(false);
      setOpen(true);
      window.requestAnimationFrame(() => acceptButtonRef.current?.focus());
    }

    window.addEventListener(COOKIE_PREFERENCES_OPEN_EVENT, openPreferences);
    return () => window.removeEventListener(COOKIE_PREFERENCES_OPEN_EVENT, openPreferences);
  }, []);

  // `choice`: true/false para todos os opcionais ou { analytics, marketing }. Publicidade sem
  // tag configurada nunca e gravada como aceita.
  function saveChoice(choice) {
    const accepted = typeof choice === "object" && choice
      ? choice
      : { analytics: Boolean(choice), marketing: Boolean(choice) };
    const nextConsent = createCookieConsent({
      analytics: accepted.analytics === true,
      marketing: accepted.marketing === true && adsConfigured
    });
    writeCookieConsent(window.localStorage, nextConsent);
    consentRef.current = nextConsent;
    setConsent(nextConsent);
    setOpen(false);
    setCustomizing(false);
    window.dispatchEvent(
      new CustomEvent(COOKIE_CONSENT_CHANGED_EVENT, { detail: nextConsent })
    );
    restoreFocus();
  }

  function closePreferences() {
    if (!consentRef.current) return;
    setOpen(false);
    restoreFocus();
  }

  function restoreFocus() {
    window.requestAnimationFrame(() => {
      openerRef.current?.focus();
      openerRef.current = null;
    });
  }

  function handleKeyDown(event) {
    if (event.key === "Escape" && consentRef.current) {
      event.preventDefault();
      closePreferences();
    }
  }

  if (!loaded || !open) return null;

  const canCustomize = adsConfigured;

  return (
    <div className={`cookie-preferences-layer${consent ? " is-revisiting" : ""}`}>
      <section
        className="cookie-preferences"
        role={consent ? "dialog" : "region"}
        aria-labelledby="cookie-preferences-title"
        aria-describedby="cookie-preferences-description"
        onKeyDown={handleKeyDown}
      >
        <div className="cookie-preferences__heading">
          <h2 id="cookie-preferences-title">Sua privacidade</h2>
          {consent && (
            <button
              className="cookie-preferences__close"
              type="button"
              onClick={closePreferences}
              aria-label="Fechar preferências de cookies"
            >
              ×
            </button>
          )}
        </div>

        <p id="cookie-preferences-description">
          {describeOptionalTools({ analyticsConfigured, adsConfigured })}{" "}
          <Link href="/privacidade">Ver detalhes</Link>
        </p>

        {consent && (
          <p className="cookie-preferences__status" role="status">
            Escolha atual: {describeChoice(consent, { analyticsConfigured, adsConfigured })}.
          </p>
        )}

        {canCustomize && customizing && (
          <fieldset className="cookie-preferences__choices">
            <legend>Escolha o que permitir</legend>
            <div className="cookie-preferences__choice cookie-preferences__choice--fixed">
              <span className="cookie-preferences__choice-mark" aria-hidden="true">✓</span>
              <span>
                <strong>Essenciais (sempre ativos)</strong>
                Carrinho, login e pedido. Sem eles o site não funciona.
              </span>
            </div>
            {analyticsConfigured && (
              <label className="cookie-preferences__choice">
                <input
                  ref={firstChoiceRef}
                  type="checkbox"
                  checked={draft.analytics}
                  onChange={(event) => setDraft((current) => ({ ...current, analytics: event.target.checked }))}
                />
                <span>
                  <strong>Medição</strong>
                  Google Analytics: contar visitas e compras de forma agregada para melhorar o site.
                </span>
              </label>
            )}
            <label className="cookie-preferences__choice">
              <input
                ref={analyticsConfigured ? undefined : firstChoiceRef}
                type="checkbox"
                checked={draft.marketing}
                onChange={(event) => setDraft((current) => ({ ...current, marketing: event.target.checked }))}
              />
              <span>
                <strong>Anúncios</strong>
                {adsVendors}: saber quais anúncios trouxeram visitas e compras e mostrar anúncios
                a quem já visitou o site.
              </span>
            </label>
            <p className="cookie-preferences__fine-print">
              Nenhum cookie opcional carrega antes da sua escolha. Recusar depois interrompe a
              coleta e apaga os cookies opcionais deste site.
            </p>
          </fieldset>
        )}

        <div className="cookie-preferences__actions">
          {canCustomize && customizing ? (
            <button
              className="button button-primary"
              type="button"
              onClick={() => saveChoice(draft)}
            >
              Salvar escolha
            </button>
          ) : (
            <button
              ref={acceptButtonRef}
              className="button button-primary"
              type="button"
              onClick={() => saveChoice(true)}
            >
              {canCustomize ? "Aceitar todos" : "Aceitar"}
            </button>
          )}
          <button
            className="button button-secondary"
            type="button"
            onClick={() => saveChoice(false)}
          >
            Recusar
          </button>
          {canCustomize && !customizing && (
            <button
              className="cookie-preferences__customize"
              type="button"
              onClick={() => {
                // O botao some ao abrir as opcoes: o foco vai para a primeira caixa.
                setCustomizing(true);
                window.requestAnimationFrame(() => firstChoiceRef.current?.focus());
              }}
            >
              Personalizar
            </button>
          )}
        </div>

        <small className="cookie-preferences__note">
          Dá para mudar depois em “Preferências de cookies”, no rodapé.
        </small>
      </section>
    </div>
  );
}

// Texto curto do aviso. Os detalhes (ferramentas, prazos e cookies) ficam em /privacidade.
function describeOptionalTools({ analyticsConfigured, adsConfigured }) {
  const base = "Usamos cookies essenciais para o carrinho e o pedido funcionarem.";
  const noPersonalData = "Seu nome, e-mail, documento e endereço não são enviados a essas ferramentas.";

  if (adsConfigured && analyticsConfigured) {
    return `${base} Se você permitir, usamos também cookies de medição e de anúncios para melhorar o site. ${noPersonalData}`;
  }

  if (adsConfigured) {
    return `${base} Se você permitir, usamos também cookies de anúncios para saber quais campanhas trouxeram visitas. ${noPersonalData}`;
  }

  if (analyticsConfigured) {
    return `${base} Se você permitir, usamos também o Google Analytics para medir visitas de forma agregada. ${noPersonalData}`;
  }

  return `${base} Hoje não usamos cookies de medição nem de anúncios; aceitar apenas registra sua escolha.`;
}

function describeChoice(consent, { analyticsConfigured, adsConfigured }) {
  if (!adsConfigured) {
    return consent.analytics ? "opcionais permitidos" : "somente essenciais";
  }

  const allowed = [
    analyticsConfigured && consent.analytics && "medição",
    consent.marketing && "anúncios"
  ].filter(Boolean);

  if (allowed.length === 2) return "medição e anúncios permitidos";
  if (allowed[0] === "medição") return "medição permitida";
  if (allowed[0] === "anúncios") return "anúncios permitidos";
  return "somente essenciais";
}
