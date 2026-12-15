import Link from "next/link";

import { getCatalogGuideHref, getFamilyLink } from "@/lib/catalog-guide";
import { buildPageMetadata } from "@/lib/page-metadata";
import { pageSeo } from "@/lib/seo-copy";

// /processo foi fundida aqui (secao #material-tpu); next.config.mjs redireciona com 301.
const steps = [
  {
    title: "Escolha o modelo",
    description:
      "Escolha pelo jeito que a peça encaixa: dentro de um tubo redondo, metalon ou oblongo; ponteira bola; sapata para pé plano (lisa ou com parafuso); ou sapata U para o tubo da base trenó.",
    links: [
      getFamilyLink("sapata-tubo-redondo", "Tubo redondo"),
      getFamilyLink("sapata-tubo-quadrado", "Metalon"),
      getFamilyLink("sapata-tubo-oblongo", "Tubo oblongo"),
      getFamilyLink("sapata-esferica", "Ponteira bola"),
      { href: getCatalogGuideHref("pe-plano"), label: "Pé plano" },
      getFamilyLink("sapata-u", "Base trenó")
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

export default function ComoFuncionaPage() {
  return (
    <>
      <section className="page-panel narrow-panel how-hero">
        <p className="eyebrow">Como comprar</p>
        <h1>Como funciona: da medida do tubo à entrega</h1>
        <p className="lead">
          Você escolhe o modelo, mede o móvel e vê o preço na hora. Depois do pagamento,
          produzimos a ponteira ou sapata em TPU na sua medida e enviamos com nota fiscal.
        </p>
        <nav className="how-hero__jump" aria-label="Nesta página">
          <a href="#passo-a-passo">Passo a passo</a>
          <a href="#material-tpu">O material (TPU)</a>
          <a href="#projeto-especial">Casos especiais</a>
        </nav>
      </section>

      <section id="passo-a-passo" className="how-section" aria-labelledby="how-steps-title">
        <h2 id="how-steps-title" className="how-section__title">
          Passo a passo
        </h2>
        <ol className="how-steps">
          {steps.map((step, index) => (
            <li key={step.title} id={step.id} className="how-step">
              <span className="how-step__number" aria-hidden="true">
                {index + 1}
              </span>
              <div className="how-step__body">
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                {step.links ? (
                  <ul className="how-step__links" aria-label="Modelos">
                    {step.links.map((link) => (
                      <li key={link.href}>
                        <Link href={link.href}>{link.label}</Link>
                      </li>
                    ))}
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

      <section id="material-tpu" className="how-section how-material" aria-labelledby="how-material-title">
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

      <section id="projeto-especial" className="how-section how-special" aria-labelledby="how-special-title">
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
