import Image from "next/image";
import Link from "next/link";

import { CatalogChooser, PhotoGuide } from "@/components/catalog-chooser";
import { Arrow, Icon } from "@/components/catalog-icons";
import { catalogGuideAnchor, catalogGuideGroups, getGuideGroupFamilies } from "@/lib/catalog-guide";
import { formatCurrency } from "@/lib/format";
import { homeHeroImages } from "@/lib/product-visuals";
import { getFamilyBySlug } from "@/lib/site-data";
import styles from "./product-catalog.module.css";

const benefits = [
  ["shield", "Proteção para o piso", "TPU flexível, tipo borracha"],
  ["box", "Sem pedido mínimo", "De uma peça a lotes"],
  ["clock", "Produção sob demanda", "Prazo ao configurar"],
  ["payment", "Mercado Pago", "Pix, cartão ou boleto"]
];

function StorefrontHero() {
  const photo = homeHeroImages[0];
  const spots = photo.spots.flatMap(spot => {
    const family = getFamilyBySlug(spot.slug);
    return family?.configuratorPath ? [{ ...spot, name: family.name, href: family.configuratorPath }] : [];
  });

  return (
    <>
      <div className={styles.hero}>
        <div className={styles.copy}>
          <p className={styles.kicker}>Componentes para móveis</p>
          <h1>Ponteiras e sapatas <span>sob medida.</span></h1>
          <p className={styles.lead}>Escolha o encaixe e informe as medidas do seu móvel. Veja o preço e o prazo na hora.</p>
          <div className={styles.actions}>
            <a className={styles.action} href="#products-heading">Escolher modelo <Arrow angle={90} /></a>
            <Link href="/como-funciona#como-medir"><Icon name="ruler" size={20} /> Como medir</Link>
          </div>
        </div>
        <PhotoGuide photo={photo} spots={spots} />
      </div>
      <ul className={styles.benefits} aria-label="Por que comprar na Baseforma">
        {benefits.map(([icon, label, text]) => (
          <li key={icon}>
            <Icon name={icon} size={30} />
            <div><strong>{label}</strong><span>{text}</span></div>
          </li>
        ))}
      </ul>
    </>
  );
}

function ProductCard({ family, showMeasures, priority }) {
  return (
    <article>
      <Link className={styles.product} href={family.configuratorPath}>
        <div className={styles.thumb}>
          <Image
            src={family.image.src}
            alt={family.image.alt}
            fill
            preload={priority}
            sizes="(max-width: 680px) 48vw, (max-width: 1040px) 31vw, (max-width: 1540px) 23vw, 340px"
          />
        </div>
        <h3>{family.name}</h3>
        {showMeasures && <p className={styles.range}>{family.compatibilitySummary}</p>}
        {family.priceFromBrl > 0 && (
          <p className={styles.price}>
            A partir de <strong>{formatCurrency(family.priceFromBrl)}</strong> / un.
            {family.priceFromLabel && <small>Para {family.priceFromLabel}</small>}
          </p>
        )}
        <span>Configurar <Arrow /></span>
      </Link>
      <Link className={styles.details} href={family.url}>
        Detalhes <span className="visually-hidden">de {family.name}</span>
      </Link>
    </article>
  );
}

function CatalogGuide({ groups }) {
  return (
    <div id={catalogGuideAnchor} className={styles.guide}>
      <div className={styles.intro}>
        <p className={styles.kicker}>Catálogo</p>
        <h1>Ponteiras e sapatas sob medida</h1>
        <p>Onde a peça vai encaixar? Escolha o tipo de apoio para ver os modelos e as medidas aceitas.</p>
        <nav className={styles.filters} aria-label="Ir para um tipo de encaixe">
          {groups.map(group => (
            <a key={group.id} href={"#" + group.id}>{group.label} <Arrow angle={90} /></a>
          ))}
          <Link href="/medidas"><Icon name="ruler" size={18} /> Medidas populares</Link>
        </nav>
      </div>
      {groups.map(group => (
        <section key={group.id} id={group.id} aria-labelledby={group.id + "-title"}>
          <div>
            <h2 id={group.id + "-title"}>{group.title}</h2>
            <p>{group.hint}</p>
          </div>
          <div className={styles.products}>{group.cards}</div>
        </section>
      ))}
    </div>
  );
}

export function ProductCatalog({ catalogOnly = false }) {
  const groups = catalogGuideGroups.map((group, index) => ({
    ...group,
    cards: getGuideGroupFamilies(group).map((family, position) => (
      <ProductCard key={family.slug} family={family} showMeasures={catalogOnly}
        priority={catalogOnly && index === 0 && position === 0} />
    ))
  }));

  return (
    <div className={styles.store}>
      {catalogOnly ? <CatalogGuide groups={groups} /> : (
        <>
          <StorefrontHero />
          <CatalogChooser groups={groups} />
        </>
      )}
      <aside className={styles.custom}>
        <div>
          <h2>Precisa de outro formato?</h2>
          <p>Envie uma foto e as medidas da peça para pedir um orçamento.</p>
        </div>
        <Link className={styles.action} href="/projeto-especial">Pedir orçamento <Arrow /></Link>
      </aside>
    </div>
  );
}
