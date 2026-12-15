import Link from "next/link";
import { formatCurrency } from "@/lib/format";

export function MeasureLinks({ pages }) {
  if (!pages.length) return null;

  return (
    <ul className="measure-links">
      {pages.map((page) => (
        <li key={page.slug}>
          <Link className="measure-links__item" href={page.url}>
            <span className="measure-links__name">
              <span className="visually-hidden">{page.familyName}, </span>
              {page.label}
            </span>
            <span className="measure-links__price">
              {formatCurrency(page.priceBrl)}
              <small> /un.</small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
