import { Suspense } from "react";

import { SpecialRequestBuilder } from "@/components/special-request-builder";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";

export const metadata = buildPageMetadata(pageSeo.projetoEspecial);

export default function ProjetoEspecialPage() {
  return (
    <>
      <section className="special-request-hero">
        <div className="special-request-hero__title">
          <p className="eyebrow">Projeto especial</p>
          <h1>Ponteiras e sapatas personalizadas para móveis</h1>
        </div>
        <div className="special-request-hero__intro">
          <p className="lead">
            Procura um fornecedor de ponteiras para cadeiras e mesas tubulares? Fabricamos peças em TPU
            sob medida para fábricas de móveis, serralherias e marcenarias. Também avaliamos
            pedidos de reposição de peças que saíram de linha.
          </p>
          <p className="special-request-hero__note">
            Para orçar um lote de ponteiras internas, informe as medidas externas do tubo, a
            espessura da parede e a quantidade por modelo. Se o encaixe for diferente, anexe uma
            foto ao e-mail.
          </p>
        </div>
      </section>

      <Suspense fallback={<div className="special-request-loading">Carregando formulário...</div>}>
        <SpecialRequestBuilder />
      </Suspense>
    </>
  );
}
