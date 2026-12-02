import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { ProductImageCarousel } from "@/components/product-image-carousel";
import { StructuredData } from "@/components/structured-data";
import { formatCurrency } from "@/lib/format";
import { getMeasurePage, getMeasurePagesForFamily, measurePages } from "@/lib/measure-pages";
import { buildPageMetadata, getFamilyOgImage } from "@/lib/page-metadata";
import { brand, colorMap, siteUrl } from "@/lib/site-data";
import { buildMeasureProductJsonLd } from "@/lib/structured-data";

export const dynamicParams = false;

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

      <section className={`page-panel narrow-panel${page.images.length ? " family-hero" : ""}`}>
        <div className="family-hero__copy">
          <p className="eyebrow">Medida pronta para configurar</p>
          <h1>{page.heading}</h1>
          <p className="lead">
            Para tubo de {page.externalMeasure}. A parte que entra no tubo é feita pelo vão interno
            real, descontando a parede que você informar. Material {page.material}, sem pedido mínimo.
          </p>
          <div className="family-hero__actions">
            <p className="family-hero__price">
              <strong>{formatCurrency(page.priceBrl)}</strong> por unidade, com parede de{" "}
              {formatMm(page.defaultWallMm)} mm e cor {page.color.toLowerCase()}
            </p>
            <Link className="button button-primary" href={page.configuratorHref}>
              Configurar esta medida
            </Link>
          </div>
        </div>
        {page.images.length ? (
          <ProductImageCarousel
            className="family-hero__gallery"
            images={page.images}
            label={`Fotos de ${page.familyName}`}
            aspectRatio="1.35 / 1"
            sizes="(max-width: 980px) 100vw, (max-width: 1540px) 45vw, 660px"
            priority
          />
        ) : null}
      </section>

      <section className="family-layout">
        <div className="family-content">
          <article className="surface-card table-card">
            <div className="table-wrap">
              <table>
                <caption>Especificação da peça nesta medida</caption>
                <tbody>
                  <tr>
                    <th scope="row">Medida externa do tubo</th>
                    <td>{page.externalMeasure}</td>
                  </tr>
                  <tr>
                    <th scope="row">Parede considerada no preço</th>
                    <td>{formatMm(page.defaultWallMm)} mm (você muda no configurador)</td>
                  </tr>
                  <tr>
                    <th scope="row">Vão interno resultante</th>
                    <td>{page.innerSpan}</td>
                  </tr>
                  <tr>
                    <th scope="row">Base (fica para fora do tubo)</th>
                    <td>{formatMm(page.baseHeightMm)} mm de altura</td>
                  </tr>
                  <tr>
                    <th scope="row">Encaixe (entra no tubo)</th>
                    <td>{formatMm(page.neckHeightMm)} mm</td>
                  </tr>
                  <tr>
                    <th scope="row">Material</th>
                    <td>{page.material}, elastômero com elasticidade parecida com a da borracha</td>
                  </tr>
                  <tr>
                    <th scope="row">Prazo de produção</th>
                    <td>Até {page.leadTimeDays} dias úteis após o pagamento; lotes grandes podem levar mais.</td>
                  </tr>
                  <tr>
                    <th scope="row">SKU</th>
                    <td>{page.sku}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </article>

          <article className="surface-card panel-copy">
            <strong>Onde se usa</strong>
            <p>{page.uses}</p>
            {page.note ? <p>{page.note}</p> : null}
          </article>

          <article className="surface-card panel-copy">
            <strong>Cores</strong>
            <div className="chip-row">
              {page.colors.map((color) => (
                <span
                  key={color}
                  className="chip chip-swatch"
                  style={{ "--swatch": colorMap[color] || "#b76447" }}
                >
                  {color}
                </span>
              ))}
            </div>
          </article>

          <article className="surface-card table-card">
            <div className="table-wrap">
              <table>
                <caption>Preço por espessura da parede do tubo ({page.label})</caption>
                <thead>
                  <tr>
                    <th scope="col">Parede</th>
                    <th scope="col">Vão interno</th>
                    <th scope="col">Preço por unidade</th>
                    <th scope="col">
                      <span className="visually-hidden">Ação</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {page.wallRows.map((row) => (
                    <tr key={row.wallMm}>
                      <th scope="row">{formatMm(row.wallMm)} mm</th>
                      <td>{row.innerSpan}</td>
                      <td>{formatCurrency(row.priceBrl)}</td>
                      <td>
                        <Link href={row.href}>Configurar</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>

        <aside className="family-sidebar">
          <div className="hero-panel sticky-panel">
            <strong>Confira o seu tubo antes de comprar</strong>
            <p>
              A medida comercial é um ponto de partida. Meça o lado de fora e a parede do tubo com
              paquímetro e ajuste no configurador: o preço e o prazo mudam na hora.
            </p>
            <div className="action-column">
              <Link className="button button-primary button-block" href={page.configuratorHref}>
                Configurar esta medida
              </Link>
              <Link className="button button-secondary button-block" href={`${page.familyUrl}#guia-como-medir`}>
                Como medir o tubo
              </Link>
            </div>
          </div>
        </aside>
      </section>

      <section className="page-panel legal-section" aria-labelledby="outras-medidas">
        <div>
          <h2 id="outras-medidas">Outras medidas de {page.familyName.toLowerCase()}</h2>
        </div>
        <div className="legal-copy">
          <ul>
            {siblings.map((item) => (
              <li key={item.slug}>
                <Link href={item.url}>{item.heading}</Link>
              </li>
            ))}
          </ul>
          <p>
            Não achou a sua medida? O configurador aceita até 150 mm por lado, inclusive medidas fora do padrão comercial. Veja a{" "}
            <Link href={page.familyUrl}>página da {page.familyName.toLowerCase()}</Link> ou{" "}
            <Link href="/medidas">todas as medidas populares</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
