"use client";

import { useState } from "react";

// Mantém os campos preenchidos se o operador recolher e reabrir a ficha.
export function AdminOrderDisclosure({ orderId, activeFilter, queuePosition, tone, summary, initialDetail, loadDetail }) {
  const [detail, setDetail] = useState(null);
  const [status, setStatus] = useState("idle");

  async function load() {
    if (initialDetail || detail || status === "loading") return;
    setStatus("loading");
    try {
      setDetail(await loadDetail(orderId, activeFilter, queuePosition));
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <details
      className={`aw-order aw-order--${tone}`}
      id={`order-${orderId}`}
      open={Boolean(initialDetail)}
      onToggle={(event) => {
        if (event.target === event.currentTarget && event.currentTarget.open) load();
      }}
    >
      {summary}
      {initialDetail || detail || (
        status === "error" ? (
          <p className="aw-alert aw-alert--danger" role="alert">
            Não foi possível carregar a ficha.{" "}
            <button className="aw-button aw-button--quiet" type="button" onClick={load}>Tentar novamente</button>
          </p>
        ) : status === "loading" ? (
          <p className="aw-note aw-note--box" role="status">Carregando pedido…</p>
        ) : (
          <a href={`?fila=${activeFilter}&pedido=${encodeURIComponent(orderId)}#order-${encodeURIComponent(orderId)}`}>Abrir pedido</a>
        )
      )}
    </details>
  );
}
