import Image from "next/image";
import Link from "next/link";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { formatCurrency } from "@/lib/format";
import { getMeasurePageGroups } from "@/lib/measure-pages";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";

export const metadata = buildPageMetadata(pageSeo.medidas);

// Nome curto do tipo de tubo para os atalhos do topo.
const groupShortNames = {
  "sapata-tubo-quadrado": "Metalon",
  "sapata-tubo-redondo": "Tubo redondo",
  "sapata-tubo-oblongo": "Tubo oblongo"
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
        <h1>Ponteira interna por medida de tubo</h1>
        <p className="lead">
          As medidas de metalon, tubo redondo e tubo oblongo mais procuradas, com o preço por unidade
          e o configurador já preenchido. Confira a medida e a parede do seu tubo e ajuste o que for
          diferente antes de comprar.
        </p>
        <nav className="measures-jump" aria-label="Tipos de tubo">
          {groups.map((group) => (
            <a key={group.familySlug} href={`#medidas-${group.familySlug}`}>
              {groupShortNames[group.familySlug] || group.familyName}
            </a>
          ))}
        </nav>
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
            <ul className="measure-links">
              {group.pages.map((page) => (
                <li key={page.slug}>
                  <Link className="measure-links__item" href={page.url}>
                    <span className="measure-links__name">
                      <span className="visually-hidden">Ponteira para </span>
                      {page.label}
                    </span>
                    <span className="measure-links__price">
                      {formatCurrency(page.priceBrl)}
                      <small> /un.</small>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="family-block__note">
              Outra medida? Configure qualquer tamanho {group.pages[0]?.sizeLimitText || "até 150 mm"} na{" "}
              <Link href={group.familyUrl}>página da {group.familyName.toLowerCase()}</Link>.
            </p>
          </section>
        );
      })}
    </>
  );
}
