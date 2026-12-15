import Image from "next/image";

import { SpecialRequestBuilder } from "@/components/special-request-builder";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";
import styles from "./project.module.css";

export const metadata = buildPageMetadata(pageSeo.projetoEspecial);

export default function ProjetoEspecialPage() {
  return (
    <div className={styles.layout}>
      <header className="special-request-hero__title">
        <p className="eyebrow">Projeto especial</p>
        <h1 id="special-request-form-title">Orçamento de ponteiras e sapatas personalizadas</h1>
        <p className="lead">
          Para medidas fora do catálogo, reposições e lotes especiais. O formulário prepara a
          mensagem. Você anexa as fotos, se quiser, e envia pelo seu e-mail.
        </p>
        <div className={styles.examples}>
          <figure>
            <Image
              src="/products/final/uso-sapata-u-v2.png"
              width={360}
              height={270}
              sizes="(max-width: 900px) 42vw, 240px"
              alt="Sapata U encaixada no tubo horizontal de uma cadeira"
            />
            <figcaption>Onde a peça fica</figcaption>
          </figure>
          <figure>
            <Image
              src="/products/final/sapata-u-sem-haste-v2.png"
              width={360}
              height={270}
              sizes="(max-width: 900px) 42vw, 240px"
              alt="Detalhe da abertura em U que abraça o tubo"
            />
            <figcaption>Como ela encaixa</figcaption>
          </figure>
        </div>
      </header>
      <SpecialRequestBuilder />
    </div>
  );
}
