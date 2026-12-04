"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { useCart } from "@/components/cart-provider";
import { brand, navigation } from "@/lib/site-data";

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

  return (
    <header className="site-header">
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
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="primary-navigation"
        onClick={() => setOpen((value) => !value)}
      >
        Menu
      </button>

      <nav
        id="primary-navigation"
        className={`site-nav${open ? " is-open" : ""}`}
        aria-label="Principal"
      >
        {navigation.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`${isActive(pathname, item.href) ? "is-active" : ""}${
              item.href === "/carrinho" ? " cart-link" : ""
            }`}
            onClick={() => setOpen(false)}
          >
            <span>{item.label}</span>
            {item.href === "/carrinho" && <span className="cart-count">{count}</span>}
          </Link>
        ))}
        <Link
          href="/conta"
          className={isActive(pathname, "/conta") ? "is-active" : ""}
          onClick={() => setOpen(false)}
        >
          Minha conta
        </Link>
      </nav>
    </header>
  );
}
