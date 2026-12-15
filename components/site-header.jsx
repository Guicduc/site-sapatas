"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useCart } from "@/components/cart-provider";
import { brand } from "@/lib/site-data";

// Itens do menu. No celular o carrinho fica so no icone do cabecalho; no desktop ele
// aparece na navegacao (o icone e escondido acima de 760px).
const menuItems = [
  { href: "/catalogo", label: "Catálogo" },
  { href: "/medidas", label: "Medidas" },
  { href: "/como-funciona", label: "Como funciona" },
  { href: "/projeto-especial", label: "Projeto especial" },
  { href: "/faq", label: "Dúvidas" },
  { href: "/conta", label: "Minha conta" }
];

// Rolagem minima (px) depois de abrir o menu para fecha-lo: evita fechar com o
// pequeno ajuste de rolagem que o proprio toque no botao pode causar.
const SCROLL_CLOSE_THRESHOLD = 24;

function isActive(pathname, href) {
  if (href === "/") {
    return pathname === "/";
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { count } = useCart();
  const headerRef = useRef(null);
  const toggleRef = useRef(null);

  // Fecha ao trocar de pagina.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Com o menu aberto: Esc, toque fora do cabecalho e rolagem da pagina fecham o painel.
  useEffect(() => {
    if (!open) return undefined;

    const startY = window.scrollY;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    }

    function handlePointerDown(event) {
      if (headerRef.current && !headerRef.current.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleScroll() {
      if (Math.abs(window.scrollY - startY) > SCROLL_CLOSE_THRESHOLD) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("scroll", handleScroll);
    };
  }, [open]);

  return (
    <header ref={headerRef} className={`site-header${open ? " is-menu-open" : ""}`}>
      <Link className="brand-mark" href="/" onClick={() => setOpen(false)}>
        <img
          className="brand-mark__icon"
          src="/brand/logo-traco-base-icone-novo.svg"
          alt=""
          aria-hidden="true"
        />
        <img className="brand-mark__logo" src="/brand/baseforma-logo-horizontal.svg" alt={brand.name} />
        <span className="visually-hidden">
          <strong>{brand.name}</strong>
          <small>{brand.tagline}</small>
        </span>
      </Link>

      {/* Mobile: carrinho sempre visivel ao lado do Menu (no desktop ele ja esta na navegacao). */}
      <Link
        className={`header-cart${isActive(pathname, "/carrinho") ? " is-active" : ""}`}
        href="/carrinho"
        aria-label={`Carrinho, ${count} ${count === 1 ? "item" : "itens"}`}
        onClick={() => setOpen(false)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M3 4h2.2l2.1 10.2a1.6 1.6 0 0 0 1.6 1.3h7.7a1.6 1.6 0 0 0 1.6-1.2L20 8H6.2" />
          <circle cx="9.5" cy="19.5" r="1.4" />
          <circle cx="16.5" cy="19.5" r="1.4" />
        </svg>
        {count > 0 && <span className="header-cart__count" aria-hidden="true">{count}</span>}
      </Link>

      <button
        ref={toggleRef}
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="primary-navigation"
        onClick={() => setOpen((value) => !value)}
      >
        <svg className="nav-toggle__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          {open ? (
            <path d="M6 6l12 12M18 6L6 18" />
          ) : (
            <path d="M4 7h16M4 12h16M4 17h16" />
          )}
        </svg>
        <span>{open ? "Fechar" : "Menu"}</span>
      </button>

      {open && (
        <div className="site-nav-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />
      )}

      <nav
        id="primary-navigation"
        className={`site-nav${open ? " is-open" : ""}`}
        aria-label="Principal"
      >
        {menuItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={isActive(pathname, item.href) ? "is-active" : undefined}
            aria-current={isActive(pathname, item.href) ? "page" : undefined}
            onClick={() => setOpen(false)}
          >
            {item.href === "/conta" && (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 7 0 0 1 16 0" />
              </svg>
            )}
            <span>{item.label}</span>
          </Link>
        ))}
        <Link
          href="/carrinho"
          className={`cart-link${isActive(pathname, "/carrinho") ? " is-active" : ""}`}
          aria-current={isActive(pathname, "/carrinho") ? "page" : undefined}
          onClick={() => setOpen(false)}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 0 1 8 0v3" />
          </svg>
          <span>Carrinho</span>
          <span className="cart-count">{count}</span>
        </Link>
      </nav>
    </header>
  );
}
