import Link from "next/link";
import { notFound } from "next/navigation";
import { FamilyGuide } from "@/components/family-guide";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { ColorSwatches, FamilyCard, PriceFrom } from "@/components/family-card";
import { ProductImageCarousel } from "@/components/product-image-carousel";
import { StructuredData } from "@/components/structured-data";
import { buildCatalogTrail } from "@/lib/breadcrumbs";
import { buildMailtoUrl, formatCurrency } from "@/lib/format";
import { getFamilyGuide } from "@/lib/family-content";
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
  const guide = getFamilyGuide(family.slug);
  // "Onde usar" aparece uma vez so: no guia, quando ele tem essa secao; senao, no resumo.
  const guideCoversUse = Boolean(
    guide?.sections.some((section) => ["onde-usar", "quando-usar"].includes(section.id))
  );
  const contactSubject = `${family.name}: confirmar o modelo`;
  const contactBody = `Olá, quero comprar ${family.name.toLowerCase()} e confirmar o melhor modelo para o meu móvel.`;
  const primaryAction = family.configuratorPath ? (
    <Link className="button button-primary" href={family.configuratorPath}>
      Configurar e ver o preço
    </Link>
  ) : (
    <a className="button button-primary" href={buildMailtoUrl(brand.email, contactSubject, contactBody)}>
      Confirmar o modelo por e-mail
    </a>
  );

  return (
    <>
      <StructuredData data={buildFamilyProductJsonLd(family, { siteUrl, brand })} />

      <Breadcrumbs items={buildCatalogTrail(family.name, family.url)} />

      {/* No celular a ordem e: titulo, foto, texto curto, preco e botao. No desktop o texto
          fica numa coluna e a galeria na outra. */}
      <section className={`page-panel narrow-panel family-hero${family.images?.length ? " family-hero--gallery" : ""}`}>
        <div className="family-hero__head">
          <p className="eyebrow">{family.eyebrow || "Sapata para pé de móvel"}</p>
          <h1>{family.heroTitle}</h1>
        </div>
        {family.images?.length ? (
          <ProductImageCarousel
            className="family-hero__gallery"
            images={family.images}
            label={`Fotos de ${family.name}`}
            aspectRatio="4 / 3"
            sizes="(max-width: 980px) 100vw, (max-width: 1540px) 45vw, 660px"
            priority
          />
        ) : null}
        <div className="family-hero__body">
          <p className="lead">{family.heroDescription}</p>
          <div className="family-hero__actions">
            <PriceFrom
              className="family-hero__price"
              priceBrl={family.priceFromBrl}
              reference={family.priceFromLabel}
              unit={family.salesUnit}
            />
            {primaryAction}
          </div>
          <ul className="family-hero__chips" aria-label="Medidas aceitas">
            {family.parameterSummary.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="family-layout">
        <div className="family-content">
          <section className="family-facts" aria-labelledby="resumo-da-peca">
            <h2 id="resumo-da-peca">Resumo da peça</h2>
            <dl className="family-facts__list">
              <div>
                <dt>Encaixe</dt>
                <dd>{family.fixation}</dd>
              </div>
              <div>
                <dt>Medidas aceitas</dt>
                <dd>{family.compatibilitySummary}</dd>
              </div>
              <div>
                <dt>Material</dt>
                <dd>{family.defaultMaterial || "TPU"} flexível, tipo borracha, que protege o piso</dd>
              </div>
              <div>
                <dt>Cores</dt>
                <dd>
                  <ColorSwatches colors={family.availableColors} colorMap={colorMap} />
                </dd>
              </div>
              <div>
                <dt>Prazo</dt>
                <dd>Produção em até {family.leadTimeDays} dias úteis após o pagamento</dd>
              </div>
              <div>
                <dt>Quantidade</dt>
                <dd>A partir de 1 unidade, sem pedido mínimo</dd>
              </div>
            </dl>
          </section>

          {guideCoversUse ? null : (
            <section className="family-facts family-facts--use" aria-labelledby="onde-usar">
              <h2 id="onde-usar">{family.fitTitle || "Onde usar"}</h2>
              <p>{family.fitDescription}</p>
            </section>
          )}
        </div>

        <aside className="family-sidebar">
          <div className="hero-panel sticky-panel family-cta">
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
                  Confirmar o modelo por e-mail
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
        <section className="page-panel family-block" aria-labelledby="medidas-populares">
          <div className="family-block__heading">
            <h2 id="medidas-populares">Medidas mais procuradas</h2>
            <p>
              Preço por unidade com parede de{" "}
              {Number(measurePages[0].defaultWallMm).toLocaleString("pt-BR")} mm. Abra a medida para ver
              outras paredes e configurar.
            </p>
          </div>
          <ul className="measure-links">
            {measurePages.map((page) => (
              <li key={page.slug}>
                <Link className="measure-links__item" href={page.url}>
                  <span className="measure-links__name">
                    <span className="visually-hidden">Ponteira para </span>
                    {page.label}
                  </span>
                  <span className="measure-links__price">{formatCurrency(page.priceBrl)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <FamilyGuide family={family} />

      <section className="faq-section family-faq" aria-labelledby="perguntas-frequentes">
        <div className="faq-section__heading">
          <h2 id="perguntas-frequentes">Perguntas frequentes</h2>
        </div>
        <div className="faq-stack">
          {family.faqs.map((item) => (
            <details key={item.question}>
              <summary>{item.question}</summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </section>

      {relatedFamilies.length > 0 ? (
        <section className="page-panel family-block family-related" aria-labelledby="familias-relacionadas">
          <div className="family-block__heading">
            <h2 id="familias-relacionadas">Veja também</h2>
          </div>
          <ul className="family-related__list">
            {relatedFamilies.map((item) => (
              <li key={item.slug}>
                <FamilyCard family={item} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
