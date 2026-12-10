"use client";

import Image from "next/image";
import Link from "next/link";

import { ProductImageCarousel } from "@/components/product-image-carousel";
import { formatCurrency } from "@/lib/format";
import { getCategoryCardGallery, homeHeroImages } from "@/lib/product-visuals";

// Selos de beneficio (informativos, nao clicaveis). So promessas que o site ja sustenta:
// medida em mm no configurador, sem pedido minimo, producao em ate 7 dias uteis e Mercado Pago.
const moodTerms = [
  {
    icon: "shield",
    emphasis: "Protege o piso",
    text: "TPU flexível, tipo borracha"
  },
  {
    icon: "single",
    emphasis: "A partir de 1 peça",
    text: "Ou lotes para oficinas"
  },
  {
    icon: "clock",
    emphasis: "Produção em até 7 dias úteis",
    text: "Mais o frete, pelo CEP"
  },
  {
    icon: "card",
    emphasis: "Mercado Pago",
    text: "Pix, cartão ou boleto"
  }
];


const moodIcons = {
  shield: (
    <>
      <path d="M12 3l7 3v5c0 4.2-2.7 7.3-7 9-4.3-1.7-7-4.8-7-9V6l7-3z" />
      <path d="M9 12l2 2 4-5" />
    </>
  ),
  single: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
      <path d="M4 7.5l8 4.5 8-4.5" />
      <path d="M12 12v9" />
    </>
  ),
  card: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <path d="M3 10h18" />
      <path d="M7 15h4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4l3 2" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3l1.7 5.1L19 10l-5.3 1.9L12 17l-1.7-5.1L5 10l5.3-1.9L12 3z" />
      <path d="M18 15l.8 2.2L21 18l-2.2.8L18 21l-.8-2.2L15 18l2.2-.8L18 15z" />
    </>
  )
};

// Coluna de midia do hero: metade do conteudo (max 1500px) no desktop, largura total ate 980px.
const HERO_IMAGE_SIZES = "(max-width: 980px) 100vw, (max-width: 1540px) 50vw, 740px";

export function ProductCatalog({ categories, catalogOnly = false, priceFromByCategory = {} }) {
  // No /catalogo o 1o card fica acima da dobra e costuma ser o LCP.
  const priorityCardSlug = catalogOnly ? categories[0]?.slug : null;
  const heroImage = homeHeroImages[0];
  const lowestPrice = getLowestPrice(categories, priceFromByCategory);

  return (
    <section className={`shop-shell${catalogOnly ? " shop-shell--catalog" : ""}`}>
      {!catalogOnly && (
        <>
          <div className="shop-hero">
            <div className="shop-hero__copy">
              <h1>Ponteiras e sapatas sob medida para móveis e tubos</h1>
              <p className="lead">
                Fabricadas sob encomenda em TPU flexível, tipo borracha, que protege o piso. Informe a
                medida em milímetros e veja na hora o preço e o prazo de produção.
              </p>
              {lowestPrice && (
                <p className="shop-hero__price">
                  A partir de <strong>{formatCurrency(lowestPrice.priceBrl)}</strong> por unidade
                  <span className="shop-hero__price-reference">
                    Ex.: {lowestPrice.name.toLowerCase()}
                    {lowestPrice.label ? ` para ${lowestPrice.label}` : ""}
                  </span>
                </p>
              )}
              <div className="shop-hero__actions">
                <a className="button button-primary" href="#products-heading">
                  Escolher modelo
                </a>
                <Link className="shop-hero__link" href="/como-funciona#como-medir">
                  Como medir o pé ou o tubo
                </Link>
              </div>
            </div>
            {heroImage && (
              <div className="shop-hero__media">
                <Image
                  className="shop-hero__image is-active"
                  src={heroImage.src}
                  style={{ "--hero-image-position": heroImage.objectPosition }}
                  alt={heroImage.alt}
                  fill
                  sizes={HERO_IMAGE_SIZES}
                  preload
                  fetchPriority="high"
                />
              </div>
            )}
          </div>

          <ul className="brand-mood brand-mood--seals" aria-label="Por que comprar na Baseforma">
            {moodTerms.map((term) => (
              <li key={term.emphasis}>
                <span className="brand-mood__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    {moodIcons[term.icon]}
                  </svg>
                </span>
                <p>
                  <strong>{term.emphasis}</strong> <span className="brand-mood__detail">{term.text}</span>
                </p>
              </li>
            ))}
          </ul>
        </>
      )}

      <section className="category-section" aria-labelledby="products-heading">
        <div className="category-section__heading">
          {catalogOnly ? (
            <>
              <p className="eyebrow">Produtos Baseforma</p>
              <h1 id="products-heading">Catálogo de ponteiras e sapatas sob medida</h1>
              <p>
                Escolha pelo tipo de encaixe: dentro do tubo, sob um pé plano, com parafuso ou abraçando
                o tubo da base trenó. Depois informe as medidas e veja preço e prazo na hora.
              </p>
            </>
          ) : (
            <>
              <p className="eyebrow">Catálogo</p>
              <h2 id="products-heading">Escolha pelo tipo de encaixe</h2>
            </>
          )}
        </div>

        <div className="category-grid">
          {categories.map((category) => {
            const cardImages = getCategoryCardGallery(category.slug, category.image);

            return (
              <article className="category-card" key={category.slug}>
                {cardImages.length > 0 && (
                  <ProductImageCarousel
                    className="category-card__carousel"
                    images={cardImages}
                    label={`Fotos de ${category.name}`}
                    aspectRatio="1.65 / 1"
                    priority={category.slug === priorityCardSlug}
                  />
                )}
                <div className="category-card__body">
                  <h2>{category.publicName || category.name}</h2>
                  <p>{category.description}</p>
                  <div className="meta-list">
                    <span>{category.primaryFixation}</span>
                  </div>
                  {priceFromByCategory?.[category.slug]?.priceBrl > 0 && (
                    <p className="category-card__price">
                      <span className="category-card__price-label">A partir de</span>{" "}
                      <strong>{formatCurrency(priceFromByCategory[category.slug].priceBrl)}</strong>{" "}
                      <span className="category-card__price-unit">por unidade</span>
                      {priceFromByCategory[category.slug].label ? (
                        <span className="category-card__price-reference">
                          {" "}
                          ({priceFromByCategory[category.slug].label})
                        </span>
                      ) : null}
                    </p>
                  )}
                  <CategoryFamilyLinks category={category} />
                </div>
                {/* No mobile este link cobre o card inteiro (card clicavel, padrao de vitrine). */}
                <Link className="button button-primary category-card__cta" href={`/configurar/${category.slug}`}>
                  Configurar
                  <span className="visually-hidden"> {category.publicName || category.name}</span>
                </Link>
              </article>
            );
          })}
          <SpecialProjectCard />
        </div>
      </section>
    </section>
  );
}

// Menor preco "a partir de" entre as categorias, com o produto e a medida que o sustentam,
// para a ancora de preco da capa bater com o card correspondente do catalogo.
function getLowestPrice(categories, priceFromByCategory) {
  let lowest = null;

  for (const category of categories) {
    const entry = priceFromByCategory?.[category.slug];
    const price = Number(entry?.priceBrl);
    if (!(price > 0) || (lowest && lowest.priceBrl <= price)) continue;
    lowest = { priceBrl: price, label: entry.label, name: category.publicName || category.name };
  }

  return lowest;
}

// Links rastreaveis para as paginas de familia de cada formato da categoria.
function CategoryFamilyLinks({ category }) {
  const formats = category.formats.filter((format) => format.familySlug);

  if (formats.length === 0) {
    return null;
  }

  return (
    <nav className="category-card__families" aria-label={`Detalhes de ${category.name}`}>
      {formats.length > 1 ? (
        <>
          <span>Detalhes e medidas:</span>
          {formats.map((format) => (
            <Link key={format.slug} href={`/familias/${format.familySlug}`}>
              {format.name}
            </Link>
          ))}
        </>
      ) : (
        <Link href={`/familias/${formats[0].familySlug}`}>Ver detalhes e medidas</Link>
      )}
    </nav>
  );
}

function SpecialProjectCard() {
  return (
    <article className="category-card category-card--special">
      <div className="category-card__special-visual" aria-hidden="true">
        <svg viewBox="0 0 24 24" focusable="false">
          {moodIcons.spark}
        </svg>
      </div>
      <div className="category-card__body">
        <h2>Não achou o formato ou a medida?</h2>
        <p>
          Fazemos peças fora do catálogo, reposições que saíram de linha e lotes para marcenarias e
          serralherias.
        </p>
        <div className="meta-list">
          <span>peça sob consulta</span>
          <span>lotes para fábricas e oficinas</span>
        </div>
      </div>
      <Link className="button button-secondary category-card__special-cta" href="/projeto-especial">
        Pedir orçamento
      </Link>
    </article>
  );
}
