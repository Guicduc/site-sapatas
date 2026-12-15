import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { Arrow } from "@/components/catalog-icons";
import { ColorSwatches } from "@/components/family-card";
import { MeasureLinks } from "@/components/measure-links";
import { StructuredData } from "@/components/structured-data";
import { formatCurrency } from "@/lib/format";
import { getMeasurePage, getMeasurePagesForFamily, measurePages } from "@/lib/measure-pages";
import { buildPageMetadata, getFamilyOgImage } from "@/lib/page-metadata";
import { brand, colorMap, siteUrl } from "@/lib/site-data";
import { buildMeasureProductJsonLd } from "@/lib/structured-data";

import { ProductHero, ProductionTime } from "@/app/familias/product-details";
import styles from "@/app/familias/product.module.css";

export const dynamicParams = false;

// Cor no feminino para concordar com "na cor ..." (as cores do catalogo sao nomes masculinos).
const colorInPhrase = {
  Preto: "preta",
  Branco: "branca",
  Cinza: "cinza",
  Marrom: "marrom"
};

export function generateStaticParams() {
  return measurePages.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = getMeasurePage(slug);

  if (!page) {
    return {};
  }

  return buildPageMetadata({
    title: page.title,
    description: page.description,
    path: page.url,
    image: getFamilyOgImage(page.familySlug)
  });
}

function formatMm(value) {
  return Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
}

export default async function MeasurePage({ params }) {
  const { slug } = await params;
  const page = getMeasurePage(slug);

  if (!page) {
    notFound();
  }

  const options = getMeasurePagesForFamily(page.familySlug);
  const gallery = page.galleryImages || page.images;
  const colorText = colorInPhrase[page.color] || page.color.toLowerCase();

  return (
    <>
      <StructuredData data={buildMeasureProductJsonLd(page, { siteUrl, brand })} />

      <Breadcrumbs
        items={[
          { name: "Início", path: "/" },
          { name: "Catálogo", path: "/catalogo" },
          { name: page.familyName, path: page.familyUrl },
          { name: page.label, path: page.url }
        ]}
      />

      <ProductHero
        name={page.familyName}
        eyebrow="Medida de referência"
        title={page.heading}
        description={page.lead}
        images={gallery}
        guideHref={`${page.familyUrl}#guia-como-medir`}
        price={
          <p className="price-from family-hero__price">
            <strong className="price-from__value">{formatCurrency(page.priceBrl)}</strong>{" "}
            <span className="price-from__unit">por unidade</span>{" "}
            <span className="price-from__reference">
              {page.defaultWallMm ? `com parede de ${formatMm(page.defaultWallMm)} mm, ` : ""}
              na cor {colorText}
            </span>
          </p>
        }
      >
        <Link className="button button-primary" href={page.configuratorHref}>
          Configurar esta medida <Arrow />
        </Link>
      </ProductHero>

      <div className={`family-layout ${styles.details}`}>
        <div className="family-content">
          <section className="family-facts" aria-labelledby="especificacao">
            <h2 id="especificacao">A peça nesta medida</h2>
            <dl className="family-facts__list">
              {page.measurements.map(({ key, label, value }) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              {page.innerSpan ? (
                <div>
                  <dt>Espaço dentro do tubo</dt>
                  <dd>{page.innerSpan}</dd>
                </div>
              ) : null}
              <div>
                <dt>Material</dt>
                <dd>{page.material} flexível para proteger o piso</dd>
              </div>
              <div>
                <dt>Cores</dt>
                <dd>
                  <ColorSwatches colors={page.colors} colorMap={colorMap} />
                </dd>
              </div>
              <ProductionTime days={page.leadTimeDays} />
            </dl>
          </section>

          <section className="family-facts family-facts--use" aria-labelledby="onde-se-usa">
            <h2 id="onde-se-usa">Onde se usa</h2>
            <p>{page.uses}</p>
            {page.note ? <p>{page.note}</p> : null}
          </section>
        </div>

        <section className={styles.compare} aria-labelledby="outras-medidas">
          <h2 id="outras-medidas">{options.length > 1 ? "Compare as medidas" : "Ajuste a medida"}</h2>
          {options.length > 1 ? <MeasureLinks pages={options} currentSlug={page.slug} /> : null}
          <p>{page.compatibilitySummary}</p>
          <div className={styles.more}>
            <Link className={styles.link} href={page.familyUrl}>{page.familyName} <Arrow /></Link>
            <Link className={styles.link} href="/medidas">Todas as medidas populares <Arrow /></Link>
          </div>
        </section>
      </div>
    </>
  );
}
