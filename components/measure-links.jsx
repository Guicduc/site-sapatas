import Link from "next/link";
import styles from "@/app/medidas/measurements.module.css";
import { formatCurrency } from "@/lib/format";

export function MeasureLinks({ pages, currentSlug }) {
  if (!pages.length) return null;

  const wall = pages[0].defaultWallMm;

  return (
    <div className={styles.options}>
      {wall ? <p>Preço com parede de {wall.toLocaleString("pt-BR")} mm</p> : null}
      <ul className={styles.prices}>
        {pages.map((page) => {
          const current = page.slug === currentSlug;
          const content = (
            <>
              <span>
                <span className="visually-hidden">{page.familyName}, </span>
                {page.label}
              </span>
              <strong>{formatCurrency(page.priceBrl)} <small>/un.</small></strong>
            </>
          );
          return (
            <li key={page.slug}>
              {current ? (
                <span aria-current="page">{content}</span>
              ) : (
                <Link href={page.url}>{content}</Link>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
