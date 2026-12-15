import Link from "next/link";
import { Icon } from "@/components/catalog-icons";
import { ProductImageCarousel } from "@/components/product-image-carousel";
import styles from "./product.module.css";

export function ProductHero({ name, title, description, images, guideHref, eyebrow, price, children }) {
  return (
    <section className={`page-panel narrow-panel family-hero ${styles.hero}${images?.length ? " family-hero--gallery" : ""}`}>
      <div className="family-hero__head">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
      </div>
      {images?.length ? (
        <ProductImageCarousel
          className="family-hero__gallery"
          images={images}
          label={`Fotos de ${name}`}
          aspectRatio="4 / 3"
          sizes="(max-width: 680px) 100vw, (max-width: 980px) 640px, (max-width: 1540px) 45vw, 680px"
          priority
        />
      ) : null}
      <div className="family-hero__body">
        <p className="lead">{description}</p>
        {price}
        <div className={styles.actions}>
          {children}
          {guideHref ? (
            <Link className={styles.link} href={guideHref}>
              <Icon name="ruler" size={20} /> Como medir
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function ProductionTime({ days }) {
  return (
    <div>
      <dt>Produção</dt>
      <dd>A partir de {days} dias úteis após a aprovação do pagamento. Lotes maiores podem levar mais tempo.</dd>
    </div>
  );
}
