"use client";

import { useEffect, useRef, useState } from "react";

// Botao compacto para copiar o numero do pedido. Fica dentro do <summary> da
// linha do pedido, entao o clique nao pode abrir/fechar o <details>.
export function CopyOrderNumberButton({ orderNumber }) {
  const [state, setState] = useState("idle");
  const timer = useRef(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(event) {
    event.preventDefault();
    event.stopPropagation();
    let ok = false;
    try {
      await navigator.clipboard.writeText(orderNumber);
      ok = true;
    } catch {
      ok = copyWithTextarea(orderNumber);
    }
    setState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 1800);
  }

  const label = state === "copied" ? "Número copiado" : state === "failed" ? "Não foi possível copiar" : `Copiar número do pedido ${orderNumber}`;

  return (
    <button
      className={`aw-copy-number aw-copy-number--${state}`}
      type="button"
      onClick={copy}
      onKeyDown={(event) => {
        // Espaco/Enter no botao nao devem alternar o <details> pai.
        if (event.key === " " || event.key === "Enter") event.stopPropagation();
      }}
      aria-label={label}
      title={label}
    >
      {state === "copied" ? <CheckIcon /> : <CopyIcon />}
      <span className="aw-visually-hidden" aria-live="polite">{state === "copied" ? "Copiado" : state === "failed" ? "Falhou" : ""}</span>
    </button>
  );
}

function copyWithTextarea(text) {
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    textarea.remove();
    return ok;
  } catch {
    return false;
  }
}

function CopyIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="5.5" y="5.5" width="8" height="8" rx="1.5" />
      <path d="M10.5 3.5v-.5A1.5 1.5 0 0 0 9 1.5H3A1.5 1.5 0 0 0 1.5 3v6A1.5 1.5 0 0 0 3 10.5h.5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75">
      <path d="M3 8.5l3 3 7-7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
