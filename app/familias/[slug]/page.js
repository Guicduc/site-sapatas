import Link from "next/link";
import { notFound } from "next/navigation";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { Arrow } from "@/components/catalog-icons";
import { FamilyGuide } from "@/components/family-guide";
import { ColorSwatches, FamilyCard, PriceFrom } from "@/components/family-card";
import { MeasureLinks } from "@/components/measure-links";
import { StructuredData } from "@/components/structured-data";
import { buildCatalogTrail } from "@/lib/breadcrumbs";
import { buildMailtoUrl } from "@/lib/format";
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

import { ProductHero, ProductionTime } from "../product-details";
import styles from "../product.module.css";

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
      Configurar e ver o preço <Arrow />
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

      <ProductHero
        name={family.name}
        eyebrow="Produção sob medida"
        title={family.heroTitle}
        description={family.heroDescription}
        images={family.images}
        guideHref={guide?.sections.some((section) => section.id === "como-medir") ? "#guia-como-medir" : null}
        price={
          <PriceFrom
            className="family-hero__price"
            priceBrl={family.priceFromBrl}
            reference={family.priceFromLabel}
            unit={family.salesUnit}
          />
        }
      >
        {primaryAction}
      </ProductHero>

      <div className={`family-layout ${styles.details}`}>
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
              <ProductionTime days={family.leadTimeDays} />
              <div>
                <dt>Quantidade</dt>
                <dd>A partir de 1 unidade</dd>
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

        <section className={styles.compare} aria-labelledby="medidas-populares">
          <h2 id="medidas-populares">{measurePages.length > 1 ? "Medidas populares" : "Medida de referência"}</h2>
          <MeasureLinks pages={measurePages} />
          <Link className={styles.link} href={`/projeto-especial?family=${family.slug}`}>
            Pedir medida fora da faixa <Arrow />
          </Link>
        </section>
      </div>

      <div className={styles.guide}>
        <FamilyGuide family={family} />
      </div>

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
