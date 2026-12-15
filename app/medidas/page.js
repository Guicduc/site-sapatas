import Image from "next/image";
import Link from "next/link";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { MeasureLinks } from "@/components/measure-links";
import { TubeCalculator } from "@/components/tube-calculator";
import { getMeasurePageGroups, getTubeCalculatorFormats } from "@/lib/measure-pages";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";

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

      <section className="page-panel narrow-panel measures-hero">
        <p className="eyebrow">Medidas populares</p>
        <h1>Ponteiras e sapatas por medida</h1>
        <p className="lead">
          Escolha a medida do tubo ou do pé do móvel para ver o preço por unidade.
          O configurador já abre com essa medida e você pode ajustá-la antes de comprar.
        </p>
        <nav className="measures-jump" aria-label="Tipos de ponteira e sapata">
          {groups.map((group) => (
            <a key={group.familySlug} href={`#medidas-${group.familySlug}`}>
              {groupShortNames[group.familySlug] || group.familyName}
            </a>
          ))}
        </nav>
        <TubeCalculator formats={getTubeCalculatorFormats()} />
      </section>

      {groups.map((group) => {
        const thumbnail = group.pages[0]?.images?.[0];

        return (
          <section
            key={group.familySlug}
            className="page-panel family-block measures-group"
            aria-labelledby={`medidas-${group.familySlug}`}
          >
            <div className="family-block__heading measures-group__heading">
              {thumbnail ? (
                <span className="measures-group__thumb" aria-hidden="true">
                  <Image src={thumbnail.src} alt="" fill sizes="64px" />
                </span>
              ) : null}
              <h2 id={`medidas-${group.familySlug}`}>{group.familyName}</h2>
            </div>
            <MeasureLinks pages={group.pages} />
            <p className="family-block__note">
              Outra medida? Confira os tamanhos disponíveis na{" "}
              <Link href={group.familyUrl}>página da {group.familyName.toLowerCase()}</Link>.
            </p>
          </section>
        );
      })}
    </>
  );
}
