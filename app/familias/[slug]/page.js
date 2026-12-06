import Link from "next/link";
import { notFound } from "next/navigation";
import { FamilyGuide } from "@/components/family-guide";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { FamilyCard } from "@/components/family-card";
import { ProductImageCarousel } from "@/components/product-image-carousel";
import { StructuredData } from "@/components/structured-data";
import { buildCatalogTrail } from "@/lib/breadcrumbs";
import { buildMailtoUrl, formatCurrency } from "@/lib/format";
import { getMeasurePagesForFamily } from "@/lib/measure-pages";
import { buildPageMetadata, getFamilyOgImage } from "@/lib/page-metadata";
import {
  brand,
  colorMap,
  families,
  getFamilyBySlug,
  getRelatedFamilies,
  siteUrl
} from "@/lib/site-data";
import { buildFamilyProductJsonLd } from "@/lib/structured-data";

export function generateStaticParams() {
  return families.map((family) => ({ slug: family.slug }));
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const family = getFamilyBySlug(resolvedParams.slug);

  if (!family) {
    return {};
  }

  return buildPageMetadata({
    title: family.seoTitle,
    description: family.seoDescription,
    path: family.url,
    image: getFamilyOgImage(family.slug)
  });
}

export default async function FamilyPage({ params }) {
  const resolvedParams = await params;
  const family = getFamilyBySlug(resolvedParams.slug);

  if (!family) {
    notFound();
  }

  const relatedFamilies = getRelatedFamilies(family.slug);
  const measurePages = getMeasurePagesForFamily(family.slug);
  const contactSubject = `Família ${family.name}: confirmar variante`;
  const contactBody = `Olá, quero comprar a família ${family.name} e confirmar a melhor variante para o meu projeto.`;

  return (
    <>
      <StructuredData data={buildFamilyProductJsonLd(family, { siteUrl, brand })} />

      <Breadcrumbs items={buildCatalogTrail(family.name, family.url)} />

      <section className={`page-panel narrow-panel${family.images?.length ? " family-hero" : ""}`}>
        <div className="family-hero__copy">
          <p className="eyebrow">{family.eyebrow || "Família de sapatas"}</p>
          <h1>{family.heroTitle}</h1>
          <p className="lead">{family.heroDescription}</p>
          <div className="chip-row">
            {family.parameterSummary.map((item) => (
              <span key={item} className="chip">
                {item}
              </span>
            ))}
          </div>
          {/* CTA no topo: no celular a coluna lateral fica abaixo das especificacoes, e quem
              chega por anuncio precisa ver preco e o proximo passo sem rolar. */}
          <div className="family-hero__actions">
            {family.priceFromBrl > 0 && (
              <p className="family-hero__price">
                A partir de <strong>{formatCurrency(family.priceFromBrl)}</strong> por {family.salesUnit},
                sem pedido mínimo
              </p>
            )}
            {family.configuratorPath ? (
              <Link className="button button-primary" href={family.configuratorPath}>
                Configurar e ver o preço
              </Link>
            ) : (
              <a
                className="button button-primary"
                href={buildMailtoUrl(brand.email, contactSubject, contactBody)}
              >
                Confirmar a variante por e-mail
              </a>
            )}
          </div>
        </div>
        {family.images?.length ? (
          <ProductImageCarousel
            className="family-hero__gallery"
            images={family.images}
            label={`Fotos de ${family.name}`}
            aspectRatio="1.35 / 1"
            sizes="(max-width: 980px) 100vw, (max-width: 1540px) 45vw, 660px"
            priority
          />
        ) : null}
      </section>

      <section className="family-layout">
        <div className="family-content">
          <div className="grid-two">
            <article className="surface-card spec-card">
              <strong>Fixação</strong>
              <p>{family.fixation}</p>
            </article>
            <article className="surface-card spec-card">
              <strong>Material base</strong>
              <p>{family.defaultMaterial}</p>
            </article>
            <article className="surface-card spec-card">
              <strong>Prazo de produção</strong>
              <p>Até {family.leadTimeDays} dias úteis após o pagamento; lotes grandes podem levar mais.</p>
            </article>
            <article className="surface-card spec-card">
              <strong>Venda</strong>
              <p>
                A partir de {formatCurrency(family.priceFromBrl)} por {family.salesUnit}
              </p>
            </article>
          </div>

          <article className="surface-card panel-copy">
            <strong>{family.fitTitle}</strong>
            <p>{family.fitDescription}</p>
          </article>

          <article className="surface-card panel-copy">
            <strong>Cores padrão</strong>
            <div className="chip-row">
              {family.availableColors.map((color) => (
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
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Compatibilidade</th>
                    <th>Altura</th>
                    <th>Cor</th>
                    <th>Preço</th>
                    <th>Prazo</th>
                  </tr>
                </thead>
                <tbody>
                  {family.variants.map((variant) => (
                    <tr key={variant.sku}>
                      <td>
                        <strong>{variant.sku}</strong>
                        <br />
                        {variant.label}
                      </td>
                      <td>{variant.dimensions.compatibleRangeMm}</td>
                      <td>{variant.dimensions.heightMm} mm</td>
                      <td>{variant.color}</td>
                      <td>
                        <strong>{formatCurrency(variant.priceBrl)}</strong>
                        <br />
                        {variant.salesUnit}
                      </td>
                      <td>até {variant.leadTimeDays} dias úteis</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        </div>

        <aside className="family-sidebar">
          <div className="hero-panel sticky-panel">
            <strong>{family.asideTitle}</strong>
            <p>{family.asideDescription}</p>
            <div className="action-column">
              {family.configuratorPath ? (
                <Link className="button button-primary button-block" href={family.configuratorPath}>
                  Configurar produto
                </Link>
              ) : (
                <a
                  className="button button-primary button-block"
                  href={buildMailtoUrl(brand.email, contactSubject, contactBody)}
                >
                  Confirmar a variante por e-mail
                </a>
              )}
              <Link
                className="button button-secondary button-block"
                href={`/projeto-especial?family=${family.slug}`}
              >
                Pedir medida fora da faixa
              </Link>
            </div>
          </div>
        </aside>
      </section>

      {measurePages.length > 0 ? (
        <section className="page-panel legal-section" aria-labelledby="medidas-populares">
          <div>
            <h2 id="medidas-populares">Medidas mais procuradas</h2>
          </div>
          <div className="legal-copy">
            <p>Preço por unidade e configurador já preenchido com a medida comercial:</p>
            <ul>
              {measurePages.map((page) => (
                <li key={page.slug}>
                  <Link href={page.url}>{page.heading}</Link>{" "}
                  <span>{formatCurrency(page.priceBrl)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      <FamilyGuide family={family} />

      <section className="grid-two">
        <article className="surface-card faq-column">
          <h3>Perguntas frequentes</h3>
          <div className="faq-stack">
            {family.faqs.map((item, index) => (
              <details key={item.question} open={index === 0}>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </article>

        <article className="surface-card faq-column">
          <h3>Famílias relacionadas</h3>
          <div className="related-grid">
            {relatedFamilies.map((item) => (
              <FamilyCard key={item.slug} family={item} />
            ))}
          </div>
        </article>
      </section>
    </>
  );
}
