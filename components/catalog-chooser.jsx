"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { Arrow } from "./catalog-icons";
import styles from "./product-catalog.module.css";

export function PhotoGuide({ photo, spots }) {
  const [selected, setSelected] = useState(null);

  return (
    <div className={styles.photo}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setSelected(null);
      }}
      onKeyDown={event => {
        if (event.key === "Escape") {
          event.currentTarget.querySelector('[aria-expanded="true"]')?.focus();
          setSelected(null);
        }
      }}>
      <Image src={photo.src} alt={photo.alt} fill preload sizes="(max-width: 850px) 100vw, (max-width: 1540px) 54vw, 790px" />
      {spots.map(({ slug, name, href, x, y }) => {
        const open = selected === slug;
        return (
          <div className={styles.spot} key={slug} style={{ left: `${x}%`, top: `${y}%` }}>
            <button type="button" aria-label={name} aria-expanded={open}
              onClick={() => setSelected(open ? null : slug)}>
              <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M1 8h14" />
                {!open && <path d="M8 1v14" />}
              </svg>
            </button>
            {open && (
              <Link className={styles.bubble} href={href}
                style={{ "--offset": `-${x}%` }}>
                <span>{name}<small>Configurar medidas</small></span>
                <Arrow />
              </Link>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Os cartões e links são renderizados no servidor. Só a seleção muda no navegador.
export function CatalogChooser({ groups }) {
  const [fit, setFit] = useState(null);

  return (
    <section id="products-heading" className={styles.catalog} aria-labelledby="catalog-title">
      <div className={styles.head}>
        <h2 id="catalog-title">Escolha pelo encaixe</h2>
        <div className={styles.filters} role="group" aria-label="Filtrar por encaixe">
          {[{ id: null, label: "Todos" }, ...groups].map(group => (
            <button key={group.id ?? "all"} type="button" aria-pressed={group.id === fit}
              onClick={() => setFit(group.id)}>{group.label}</button>
          ))}
        </div>
      </div>
      <div className={styles.products} aria-live="polite">
        {groups.filter(group => !fit || group.id === fit).flatMap(group => group.cards)}
      </div>
    </section>
  );
}
