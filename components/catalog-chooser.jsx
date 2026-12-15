import Link from "next/link";

import { ProductImageCarousel } from "@/components/product-image-carousel";
import { catalogGuideAnchor, catalogGuideGroups, getGuideGroupFamilies } from "@/lib/catalog-guide";
import { formatCurrency } from "@/lib/format";

// Guia do /catalogo: do tipo de pé, tubo ou encaixe ate a pagina de cada familia.
// Cada familia aparece no mesmo card e na mesma grade da home (2 colunas no celular),
// para a pessoa ver todos os modelos de uma vez; o card inteiro leva a pagina da familia.
export function CatalogChooser() {
  return (
    <section className="catalog-chooser" id={catalogGuideAnchor} aria-labelledby="catalog-chooser-heading">
      <div className="catalog-chooser__heading">
        <h2 id="catalog-chooser-heading">Todos os modelos, pelo encaixe</h2>
        <p>Olhe a ponta do pé do seu móvel: onde a peça vai ficar decide o modelo.</p>
      </div>

      <div className="catalog-chooser__groups">
        {catalogGuideGroups.map((group) => (
          <section className="catalog-chooser__group" id={group.id} key={group.id} aria-labelledby={`${group.id}-title`}>
            <h3 id={`${group.id}-title`}>{group.title}</h3>
            <p className="catalog-chooser__hint">{group.hint}</p>
            <div className="category-grid catalog-chooser__grid">
              {getGuideGroupFamilies(group).map((family) => (
                <FamilyGridCard family={family} key={family.slug} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <p className="catalog-chooser__note">
        Medida fora dessas faixas ou formato que não aparece aqui?{" "}
        <Link href="/projeto-especial">Peça um projeto especial</Link>.
      </p>
    </section>
  );
}

function FamilyGridCard({ family }) {
  const images = (family.images?.length ? family.images : [family.image]).filter(Boolean).slice(0, 1);

  return (
    <article className="category-card">
      {images.length > 0 ? (
        <ProductImageCarousel
          className="category-card__carousel"
          images={images}
          label={`Foto de ${family.name}`}
          aspectRatio="1.65 / 1"
        />
      ) : null}
      <div className="category-card__body">
        <h4 className="category-card__title">{family.name}</h4>
        {family.compatibilitySummary ? <p>{family.compatibilitySummary}</p> : null}
        {family.priceFromBrl > 0 ? (
          <p className="category-card__price">
            <span className="category-card__price-label">A partir de</span>{" "}
            <strong>{formatCurrency(family.priceFromBrl)}</strong>{" "}
            <span className="category-card__price-unit">por unidade</span>
            {family.priceFromLabel ? (
              <span className="category-card__price-reference"> ({family.priceFromLabel})</span>
            ) : null}
          </p>
        ) : null}
      </div>
      {/* No mobile este link cobre o card inteiro, como nos cards da home. */}
      <Link className="button button-primary category-card__cta" href={family.url}>
        Ver modelo
        <span className="visually-hidden"> {family.name}</span>
      </Link>
    </article>
  );
}
