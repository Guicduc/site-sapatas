import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { ColorSwatches } from "@/components/family-card";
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
          <p className="lead">
            Para tubo de {page.externalMeasure}. A parte que entra no tubo é feita descontando a parede
            que você informar, para encaixar firme. Em {page.material} flexível, sem pedido mínimo.
          </p>
          <div className="family-hero__actions">
            <p className="price-from family-hero__price">
              <strong className="price-from__value">{formatCurrency(page.priceBrl)}</strong>{" "}
              <span className="price-from__unit">por unidade</span>
              <span className="price-from__reference">
                {" "}
                com parede de {formatMm(page.defaultWallMm)} mm, na cor {colorText}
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
              <div>
                <dt>Medida externa do tubo</dt>
                <dd>{page.externalMeasure}</dd>
              </div>
              <div>
                <dt>Parede considerada no preço</dt>
                <dd>{formatMm(page.defaultWallMm)} mm (você muda no configurador)</dd>
              </div>
              <div>
                <dt>Espaço dentro do tubo</dt>
                <dd>{page.innerSpan}</dd>
              </div>
              <div>
                <dt>Base (fica para fora do tubo)</dt>
                <dd>{formatMm(page.baseHeightMm)} mm de altura</dd>
              </div>
              <div>
                <dt>Encaixe (entra no tubo)</dt>
                <dd>{formatMm(page.neckHeightMm)} mm</dd>
              </div>
              <div>
                <dt>Material</dt>
                <dd>{page.material}, flexível tipo borracha: firma no tubo e protege o piso</dd>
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

          <section className="family-facts wall-prices" aria-labelledby="preco-por-parede">
            <h2 id="preco-por-parede">Preço pela parede do tubo</h2>
            <p className="wall-prices__hint">
              A mesma medida externa com paredes diferentes. Toque em Configurar para abrir já
              preenchido.
            </p>
            <table className="wall-prices__table">
              <caption className="visually-hidden">Preço por espessura da parede do tubo ({page.label})</caption>
              <thead>
                <tr>
                  <th scope="col">Parede</th>
                  <th scope="col">Espaço interno</th>
                  <th scope="col">Preço por unidade</th>
                  <th scope="col">
                    <span className="visually-hidden">Ação</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {page.wallRows.map((row) => {
                  const isDefault = row.wallMm === page.defaultWallMm;

                  return (
                    <tr key={row.wallMm} className={isDefault ? "is-default" : undefined}>
                      <th scope="row">
                        <span className="wall-prices__label" aria-hidden="true">
                          Parede{" "}
                        </span>
                        {formatMm(row.wallMm)} mm
                        {isDefault ? <span className="wall-prices__tag">padrão</span> : null}
                      </th>
                      <td className="wall-prices__span">
                        <span className="wall-prices__label">Espaço interno: </span>
                        {row.innerSpan}
                      </td>
                      <td className="wall-prices__price">{formatCurrency(row.priceBrl)}</td>
                      <td className="wall-prices__action">
                        <Link className="button button-secondary" href={row.href}>
                          Configurar
                          <span className="visually-hidden"> com parede de {formatMm(row.wallMm)} mm</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        </div>

        <aside className="family-sidebar">
          <div className="hero-panel sticky-panel family-cta">
            <strong>Confira o seu tubo antes de comprar</strong>
            <p>
              A medida comercial é um ponto de partida. Meça o lado de fora e a parede do seu tubo
              (régua, trena ou paquímetro) e ajuste no configurador: o preço e o prazo mudam na hora.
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

      <section className="page-panel family-block" aria-labelledby="outras-medidas">
        <div className="family-block__heading">
          <h2 id="outras-medidas">Outras medidas de {page.familyName.toLowerCase()}</h2>
        </div>
        <ul className="measure-links">
          {siblings.map((item) => (
            <li key={item.slug}>
              <Link className="measure-links__item" href={item.url}>
                <span className="measure-links__name">
                  <span className="visually-hidden">Ponteira para </span>
                  {item.label}
                </span>
                <span className="measure-links__price">{formatCurrency(item.priceBrl)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="family-block__note">
          Não achou a sua medida? O configurador aceita {page.sizeLimitText}, inclusive medidas fora do
          padrão comercial. Veja a <Link href={page.familyUrl}>página da {page.familyName.toLowerCase()}</Link>{" "}
          ou <Link href="/medidas">todas as medidas populares</Link>.
        </p>
      </section>
    </>
  );
}
