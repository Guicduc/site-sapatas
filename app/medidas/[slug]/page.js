import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { ColorSwatches } from "@/components/family-card";
import { MeasureLinks } from "@/components/measure-links";
import { ProductImageCarousel } from "@/components/product-image-carousel";
import { StructuredData } from "@/components/structured-data";
import { formatCurrency } from "@/lib/format";
import { getMeasurePage, getMeasurePagesForFamily, measurePages } from "@/lib/measure-pages";
import { buildPageMetadata, getFamilyOgImage } from "@/lib/page-metadata";
import { brand, colorMap, siteUrl } from "@/lib/site-data";
import { buildMeasureProductJsonLd } from "@/lib/structured-data";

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

  const siblings = getMeasurePagesForFamily(page.familySlug).filter((item) => item.slug !== page.slug);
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

      <section className={`page-panel narrow-panel family-hero${gallery.length ? " family-hero--gallery" : ""}`}>
        <div className="family-hero__head">
          <p className="eyebrow">Medida pronta para configurar</p>
          <h1>{page.heading}</h1>
        </div>
        {gallery.length ? (
          <ProductImageCarousel
            className="family-hero__gallery"
            images={gallery}
            label={`Fotos de ${page.familyName}`}
            aspectRatio="4 / 3"
            sizes="(max-width: 980px) 100vw, (max-width: 1540px) 45vw, 660px"
            priority
          />
        ) : null}
        <div className="family-hero__body">
          <p className="lead">{page.lead}</p>
          <div className="family-hero__actions">
            <p className="price-from family-hero__price">
              <strong className="price-from__value">{formatCurrency(page.priceBrl)}</strong>{" "}
              <span className="price-from__unit">por unidade</span>
              <span className="price-from__reference">
                {" "}
                {page.defaultWallMm ? `com parede de ${formatMm(page.defaultWallMm)} mm, ` : ""}
                na cor {colorText}
              </span>
            </p>
            <Link className="button button-primary" href={page.configuratorHref}>
              Configurar esta medida
            </Link>
          </div>
        </div>
      </section>

      <section className="family-layout">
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
              <div>
                <dt>Prazo</dt>
                <dd>Produção em até {page.leadTimeDays} dias úteis após o pagamento</dd>
              </div>
            </dl>
          </section>

          <section className="family-facts family-facts--use" aria-labelledby="onde-se-usa">
            <h2 id="onde-se-usa">Onde se usa</h2>
            <p>{page.uses}</p>
            {page.note ? <p>{page.note}</p> : null}
          </section>
        </div>

        <aside className="family-sidebar">
          <div className="hero-panel sticky-panel family-cta">
            <strong>Confira as medidas antes de comprar</strong>
            <p>{page.asideDescription}</p>
            <div className="action-column">
              <Link className="button button-primary button-block" href={page.configuratorHref}>
                Configurar esta medida
              </Link>
              <Link className="button button-secondary button-block" href={`${page.familyUrl}#guia-como-medir`}>
                Como tirar as medidas
              </Link>
            </div>
          </div>
        </aside>
      </section>

      <section className="page-panel family-block" aria-labelledby="outras-medidas">
        <div className="family-block__heading">
          <h2 id="outras-medidas">Outras medidas de {page.familyName.toLowerCase()}</h2>
        </div>
        <MeasureLinks pages={siblings} />
        <p className="family-block__note">
          {page.compatibilitySummary} Veja a <Link href={page.familyUrl}>página da {page.familyName.toLowerCase()}</Link>{" "}
          ou <Link href="/medidas">todas as medidas populares</Link>.
        </p>
      </section>
    </>
  );
}
