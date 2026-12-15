import Image from "next/image";
import Link from "next/link";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { Arrow } from "@/components/catalog-icons";
import { MeasureLinks } from "@/components/measure-links";
import { TubeCalculator } from "@/components/tube-calculator";
import { getMeasurePageGroups, getTubeCalculatorFormats } from "@/lib/measure-pages";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";
import { getFamilyBySlug } from "@/lib/site-data";
import styles from "./measurements.module.css";

export const metadata = buildPageMetadata(pageSeo.medidas);

// Nomes curtos para os atalhos do topo.
const groupShortNames = {
  "sapata-tubo-quadrado": "Metalon",
  "sapata-tubo-redondo": "Tubo redondo",
  "sapata-tubo-oblongo": "Tubo oblongo",
  "sapata-lisa-redonda": "Lisa redonda",
  "sapata-lisa-quadrada": "Lisa quadrada",
  "sapata-com-parafuso-redonda": "Redonda com parafuso",
  "sapata-com-parafuso-quadrada": "Quadrada com parafuso",
  "sapata-esferica": "Ponteira bola",
  "sapata-u": "Trenó redondo",
  "sapata-treno-quadrada": "Trenó quadrado"
};

export default function MeasuresIndexPage() {
  const groups = getMeasurePageGroups();

  return (
    <>
      <Breadcrumbs
        items={[
          { name: "Início", path: "/" },
          { name: "Catálogo", path: "/catalogo" },
          { name: "Medidas populares", path: "/medidas" }
        ]}
      />

      <section className={`measures-hero ${styles.intro}`}>
        <p className="eyebrow">Medidas populares</p>
        <h1>Ponteiras e sapatas por medida</h1>
        <p className="lead">
          Escolha o modelo e compare os preços por unidade. Você pode ajustar a medida antes de comprar.
        </p>
        <nav className={styles.models} aria-label="Tipos de ponteira e sapata">
          {groups.map(({ familySlug, familyName }) => {
            const photo = getFamilyBySlug(familySlug)?.image;
            return (
              <a key={familySlug} href={`#medidas-${familySlug}`}>
                {photo ? <Image src={photo.src} alt="" width={72} height={60} /> : null}
                {groupShortNames[familySlug] || familyName}
              </a>
            );
          })}
        </nav>
        <TubeCalculator formats={getTubeCalculatorFormats()} />
      </section>

      <div className={styles.groups}>
        {groups.map(({ familySlug, familyName, familyUrl, pages }) => (
          <section key={familySlug} className={styles.group} aria-labelledby={`medidas-${familySlug}`}>
            <h2 id={`medidas-${familySlug}`}>
              <Link href={familyUrl}>{familyName} <Arrow /></Link>
            </h2>
            <MeasureLinks pages={pages} />
          </section>
        ))}
      </div>
    </>
  );
}
