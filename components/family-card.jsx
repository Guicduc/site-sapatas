import Image from "next/image";
import Link from "next/link";

import { formatCurrency } from "@/lib/format";

// Preco "a partir de" num unico formato em todo o catalogo: valor em destaque, unidade e a
// medida de referencia que gera esse preco (o mesmo valor do JSON-LD da familia).
export function PriceFrom({ priceBrl, reference, unit = "unidade", className = "" }) {
  if (!(Number(priceBrl) > 0)) {
    return null;
  }

  return (
    <p className={`price-from${className ? ` ${className}` : ""}`}>
      <span className="price-from__label">A partir de</span>{" "}
      <strong className="price-from__value">{formatCurrency(priceBrl)}</strong>{" "}
      <span className="price-from__unit">por {unit}</span>
      {reference ? <span className="price-from__reference"> ({reference})</span> : null}
    </p>
  );
}

// Card compacto de familia relacionada: foto, nome e preco; o card inteiro e o link.
export function FamilyCard({ family }) {
  const image = family.images?.[0] || family.image;

  return (
    <article className="family-card family-card--compact">
      <Link className="family-card__link" href={family.url}>
        {image ? (
          <span className="family-card__thumb">
            <Image src={image.src} alt="" fill sizes="(max-width: 760px) 96px, 160px" />
          </span>
        ) : null}
        <span className="family-card__text">
          <span className="family-card__name">{family.name}</span>
          <span className="family-card__tagline">{family.fixation}</span>
          {family.priceFromBrl > 0 ? (
            <span className="family-card__price">
              A partir de <strong>{formatCurrency(family.priceFromBrl)}</strong>
            </span>
          ) : null}
        </span>
        <span className="family-card__chevron" aria-hidden="true">
          →
        </span>
      </Link>
    </article>
  );
}

// Cores disponiveis com amostra visual (o nome continua escrito: a cor nao e o unico sinal).
export function ColorSwatches({ colors = [], colorMap = {} }) {
  return (
    <ul className="color-swatches">
      {colors.map((color) => (
        <li key={color}>
          <span className="color-swatches__dot" style={{ "--swatch": colorMap[color] || "#808784" }} aria-hidden="true" />
          {color}
        </li>
      ))}
    </ul>
  );
}
