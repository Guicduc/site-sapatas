"use client";

import { useEffect, useRef } from "react";

const MOBILE_QUERY = "(max-width: 760px)";

// Grupo de links do rodape. No celular vira acordeao (fechado por padrao, para o rodape
// nao virar uma lista de 20 links); no desktop fica sempre aberto. O HTML do servidor
// sai aberto, entao sem JavaScript todos os links continuam visiveis.
export function SiteFooterGroup({ title, children }) {
  const detailsRef = useRef(null);

  useEffect(() => {
    const query = window.matchMedia(MOBILE_QUERY);

    function apply() {
      if (detailsRef.current) detailsRef.current.open = !query.matches;
    }

    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  function handleSummaryClick(event) {
    // No desktop o titulo e so um titulo: nao recolhe a lista.
    if (!window.matchMedia(MOBILE_QUERY).matches) event.preventDefault();
  }

  return (
    <details ref={detailsRef} className="site-footer__group" open>
      <summary onClick={handleSummaryClick}>
        <span>{title}</span>
        <svg className="site-footer__chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </summary>
      {children}
    </details>
  );
}
