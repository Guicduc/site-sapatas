import Link from "next/link";

import { catalogGuideAnchor, catalogGuideGroups, getGuideGroupFamilies } from "@/lib/catalog-guide";

// Guia do /catalogo: do tipo de pé, tubo ou encaixe ate a pagina de cada familia.
// Fica fora dos cards (que escondem os links no mobile) e usa links HTML sempre visiveis.
export function CatalogChooser() {
  return (
    <section className="catalog-chooser" id={catalogGuideAnchor} aria-labelledby="catalog-chooser-heading">
      <div className="catalog-chooser__heading">
        <h2 id="catalog-chooser-heading">Qual modelo serve para o seu móvel?</h2>
        <p>Veja onde a peça vai encaixar e abra o modelo com as medidas aceitas.</p>
      </div>

      <div className="catalog-chooser__groups">
        {catalogGuideGroups.map((group) => (
          <section className="catalog-chooser__group" id={group.id} key={group.id} aria-labelledby={`${group.id}-title`}>
            <h3 id={`${group.id}-title`}>{group.title}</h3>
            <p className="catalog-chooser__hint">{group.hint}</p>
            <ul className="catalog-chooser__list">
              {getGuideGroupFamilies(group).map((family) => (
                <li key={family.slug}>
                  <Link href={family.url}>{family.name}</Link>
                  {family.compatibilitySummary ? <span>{family.compatibilitySummary}</span> : null}
                </li>
              ))}
            </ul>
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
