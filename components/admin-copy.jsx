"use client";

import { useEffect, useId, useRef, useState } from "react";

import { copyTextToClipboard } from "@/lib/clipboard";

function hasValue(value) {
  return value != null && String(value).trim() !== "" && value !== "N/A" && value !== "-";
}

export function CopyValue({ label, value, children, fallback = "N/A" }) {
  if (!hasValue(value)) return children ?? fallback;

  return (
    <span className="aw-copy-value">
      <span>{children ?? value}</span>
      <CopyButton label={label} value={value} />
    </span>
  );
}

export function CopyField({ label, wide, rows, defaultValue, ...props }) {
  const id = useId();
  const field = useRef(null);
  const [filled, setFilled] = useState(hasValue(defaultValue));
  const Control = rows ? "textarea" : "input";

  return (
    <div className={wide ? "field field-wide" : "field"}>
      <label htmlFor={id}>{label}</label>
      <div className="aw-copy-field">
        <Control
          {...props}
          id={id}
          ref={field}
          rows={rows}
          defaultValue={defaultValue}
          onInput={(event) => setFilled(hasValue(event.currentTarget.value))}
        />
        {filled && <CopyButton label={label} field={field} />}
      </div>
    </div>
  );
}

export function CopyButton({ label, value, field, showLabel = false }) {
  const [state, setState] = useState("idle");
  const timer = useRef(null);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy(event) {
    // Os botões da lista ficam dentro de um summary. Copiar não deve alternar a ficha.
    event.preventDefault();
    event.stopPropagation();
    const text = field ? field.current.value : value;
    const ok = hasValue(text) && await copyTextToClipboard(String(text));
    setState(ok ? "copied" : "failed");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2000);
  }

  const action = `Copiar ${label}`;
  const feedback = state === "copied" ? "Copiado" : state === "failed" ? "Não foi possível copiar" : "";

  return (
    <button
      className={showLabel ? "button button-secondary" : `aw-copy aw-copy--${state}`}
      type="button"
      onClick={copy}
      aria-label={action}
      title={feedback || action}
    >
      {showLabel ? feedback || action : state === "copied" ? <CheckIcon /> : state === "failed" ? "!" : <CopyIcon />}
      <span className="aw-visually-hidden" aria-live="polite">{feedback}</span>
    </button>
  );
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
