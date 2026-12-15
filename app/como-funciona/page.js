import Image from "next/image";
import Link from "next/link";

import { getCatalogGuideHref } from "@/lib/catalog-guide";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";
import { getFamilyBySlug } from "@/lib/site-data";
import styles from "./help.module.css";

// /processo foi fundida aqui (secao #material-tpu); next.config.mjs redireciona com 301.
const steps = [
  {
    title: "Escolha pelo encaixe",
    description:
      "A ponteira entra no tubo. A sapata fica sob o pé plano ou abraça a base trenó por fora.",
    links: [
      { slug: "sapata-tubo-redondo", label: "Tubo redondo" },
      { slug: "sapata-tubo-quadrado", label: "Metalon" },
      { slug: "sapata-tubo-oblongo", label: "Tubo oblongo" },
      { slug: "sapata-esferica", label: "Ponteira bola" },
      { slug: "sapata-lisa-redonda", href: getCatalogGuideHref("pe-plano"), label: "Pé plano" },
      { slug: "sapata-u", label: "Base trenó" }
    ]
  },
  {
    id: "como-medir",
    title: "Meça o móvel",
    description:
      "Use uma régua milimetrada ou um paquímetro. Para ponteiras, anote a medida externa do tubo e a espessura da parede. Para pés planos, meça a face que toca o chão. Na base trenó, meça o diâmetro do tubo redondo ou a largura e a altura do tubo quadrado."
  },
  {
    title: "Configure e veja o preço",
    description:
      "Informe as medidas, a cor (preto, branco, cinza ou marrom) e a quantidade. O configurador confere se a peça pode ser fabricada e mostra o preço e o prazo de produção na hora, a partir de 1 unidade."
  },
  {
    title: "Pague com segurança",
    description:
      "No carrinho, calcule o frete pelo CEP, informe CPF ou CNPJ para a nota fiscal e pague pelo Mercado Pago, com Pix, cartão ou boleto."
  },
  {
    title: "Produzimos sob encomenda",
    description:
      "Assim que o pagamento é aprovado, cada peça é impressa em 3D, em TPU, na medida do seu pedido. Depois enviamos com nota fiscal eletrônica."
  },
  {
    title: "Compre de novo sem medir",
    description:
      "Seus pedidos ficam guardados na sua conta, com medidas, cor e quantidade. Para repor, é só repetir a compra."
  }
];

const materialCards = [
  {
    title: "Encaixe firme",
    description:
      "A peça é feita com a medida do seu pé ou tubo, considerando a espessura da parede. Por isso entra justa e não solta quando você arrasta a cadeira."
  },
  {
    title: "A partir de 1 unidade",
    description:
      "Peças de fábrica dependem de molde e de pacotes fechados. Com a impressão 3D, você compra só o que precisa: 1 peça para repor um pé ou um lote para a marcenaria."
  },
  {
    title: "Só medidas testadas",
    description:
      "O catálogo só oferece formatos e faixas de medida que testamos no móvel: encaixe, desgaste com o uso e carga. O que fica fora disso a gente avalia no projeto especial."
  }
];

export const metadata = buildPageMetadata(pageSeo.comoFunciona);

function TubeMeasurement() {
  return (
    <svg
      className={styles.diagram}
      viewBox="0 0 238 139"
      role="img"
      aria-label="No tubo redondo, meça o diâmetro de uma borda externa à outra e a espessura de uma só parede."
    >
      <circle cx="64" cy="51" r="45" fill="var(--surface-soft)" stroke="var(--ink)" />
      <circle cx="64" cy="51" r="33" fill="white" stroke="var(--ink)" />
      <g stroke="currentColor" fill="none">
        <path d="M19 55v63 M109 68v50 M19 112h90 M25 109l-6 3 6 3 M103 109l6 3-6 3" />
        <path d="M97 44v14 M109 44v14 M73 51h59 M91 48l6 3-6 3 M115 48l-6 3 6 3" />
      </g>
      <text x="64" y="134" textAnchor="middle">Ø externo</text>
      <text x="140" y="47">Espessura</text>
      <text x="140" y="65">da parede</text>
    </svg>
  );
}

export default function ComoFuncionaPage() {
  return (
    <>
      <header className={`how-hero ${styles.intro}`}>
        <p className="eyebrow">Como funciona</p>
        <h1>Da medida do móvel à entrega</h1>
        <nav className="how-hero__jump" aria-label="Nesta página">
          <a href="#passo-a-passo">Passo a passo</a>
          <a href="#como-medir">Como medir</a>
          <a href="#material-tpu">Material (TPU)</a>
          <a href="#projeto-especial">Projeto especial</a>
        </nav>
      </header>

      <section id="passo-a-passo" className={`how-section ${styles.section}`} aria-labelledby="how-steps-title">
        <h2 id="how-steps-title" className="how-section__title">
          Passo a passo
        </h2>
        <ol className={styles.steps}>
          {steps.map((step, index) => (
            <li key={step.title} id={step.id} className="how-step">
              <span className="how-step__number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="how-step__body">
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                {step.id === "como-medir" ? <TubeMeasurement /> : null}
                {step.links ? (
                  <ul className={styles.models} aria-label="Modelos">
                    {step.links.map(({ slug, label, href }) => {
                      const family = getFamilyBySlug(slug);
                      return (
                        <li key={slug}>
                          <Link href={href || family.url}>
                            <Image
                              src={family.image.src}
                              width={240}
                              height={180}
                              sizes="(max-width: 760px) 30vw, 15vw"
                              alt=""
                            />
                            {label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </li>
          ))}
        </ol>

        <div className="how-checklist">
          <h3>O que conferir antes de configurar</h3>
          <ul className="feature-list">
            <li>Para ponteira interna, meça o tubo sem a peça antiga. Meça uma só parede na borda aberta.</li>
            <li>Se o tubo mede 20 mm por fora e a parede tem 1,5 mm, sobram 17 mm por dentro. <Link href="/medidas#vao-interno">Calcule o vão do seu tubo</Link>.</li>
            <li>Para repor uma sapata, confira a altura das outras e se há pino ou parafuso.</li>
            <li>Escolha a quantidade e a cor. Para a compra, tenha o CEP e o CPF ou CNPJ em mãos.</li>
          </ul>
        </div>
      </section>

      <section id="material-tpu" className={`how-section how-material ${styles.section}`} aria-labelledby="how-material-title">
        <p className="eyebrow">Material</p>
        <h2 id="how-material-title" className="how-section__title">
          Ponteiras e sapatas em TPU impressas em 3D
        </h2>
        <p className="how-section__lead">
          Ponteira pronta de loja costuma dar problema: ou fica folgada e cai, ou não entra porque
          a parede do tubo é mais grossa. Por isso fazemos cada peça por impressão 3D, em TPU, na
          medida que você informar.
        </p>

        <div className="how-cards">
          {materialCards.map((card) => (
            <article key={card.title} className="how-card">
              <h3>{card.title}</h3>
              <p>{card.description}</p>
            </article>
          ))}
        </div>

        <div className="how-tpu">
          <h3>TPU é plástico ou borracha?</h3>
          <p>
            Fica entre os dois. O TPU é flexível como borracha, mas é moldado com calor como um
            plástico. É isso que permite imprimir cada ponteira e sapata em 3D na medida exata do
            pedido.
          </p>
          <ul className="feature-list">
            <li>flexível na medida certa para o encaixe por pressão segurar no tubo</li>
            <li>mantém o metal do pé longe do piso</li>
            <li>disponível em preto, branco, cinza e marrom</li>
            <li>não precisa de molde, então dá para fazer a partir de 1 unidade</li>
          </ul>
        </div>
      </section>

      <section id="projeto-especial" className={`how-section how-special ${styles.section}`} aria-labelledby="how-special-title">
        <h2 id="how-special-title" className="how-section__title">
          Quando pedir um projeto especial
        </h2>
        <ul className="feature-list">
          <li>a medida fica fora da faixa do configurador</li>
          <li>o formato não está no catálogo</li>
          <li>a peça vai aguentar muito peso, ficar exposta ao tempo ou precisa de encaixe muito preciso</li>
          <li>lote para fábrica, serralheria ou marcenaria com necessidade própria</li>
        </ul>
        <p>
          Conte o caso no <Link href="/projeto-especial">projeto especial</Link> e respondemos por
          e-mail.
        </p>
      </section>

      <section className="cta-banner how-cta">
        <div>
          <p className="eyebrow">Pronto para começar?</p>
          <h2>Informe a medida e veja o preço na hora</h2>
          <p>
            Ponteira para tubo redondo, metalon ou oblongo, sapata para pé plano ou para base
            trenó. Sem pedido mínimo.
          </p>
        </div>
        <div className="action-row">
          <Link className="button button-primary" href="/catalogo">
            Ver catálogo
          </Link>
          <Link className="button button-secondary" href="/projeto-especial">
            Pedir projeto especial
          </Link>
        </div>
      </section>
    </>
  );
}
