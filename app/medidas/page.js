import Link from "next/link";

import { Breadcrumbs } from "@/components/breadcrumbs";
import { formatCurrency } from "@/lib/format";
import { getMeasurePageGroups } from "@/lib/measure-pages";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";

export const metadata = buildPageMetadata(pageSeo.medidas);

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

      <section className="page-panel narrow-panel">
        <p className="eyebrow">Medidas populares</p>
        <h1>Ponteira interna por medida de tubo</h1>
        <p className="lead">
          As medidas de metalon, tubo redondo e tubo oblongo mais procuradas, com o preço por unidade
          e o configurador já preenchido. Toda ponteira é feita pela medida externa e pela parede
          reais do seu tubo, então ajuste o que for diferente antes de comprar.
        </p>
      </section>

      {groups.map((group) => (
        <section
          key={group.familySlug}
          className="page-panel legal-section"
          aria-labelledby={`medidas-${group.familySlug}`}
        >
          <div>
            <h2 id={`medidas-${group.familySlug}`}>{group.familyName}</h2>
          </div>
          <div className="legal-copy">
            <ul>
              {group.pages.map((page) => (
                <li key={page.slug}>
                  <Link href={page.url}>{page.heading}</Link>{" "}
                  <span>{formatCurrency(page.priceBrl)} por unidade</span>
                </li>
              ))}
            </ul>
            <p>
              Outra medida? Veja a <Link href={group.familyUrl}>página da família</Link> e configure
              qualquer tamanho até 150 mm por lado.
            </p>
          </div>
        </section>
      ))}
    </>
  );
}
